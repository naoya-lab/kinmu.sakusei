async function buildWorkbook(){
 if(!window.JSZip)throw new Error('Excel編集ライブラリを読み込めません。');
 const zip=await JSZip.loadAsync(await state.template.arrayBuffer());
 const wb=zip.file('xl/workbook.xml'), rel=zip.file('xl/_rels/workbook.xml.rels');
 if(!wb||!rel)throw new Error('Excelの内部構造を読み取れません。');
 const parse=s=>new DOMParser().parseFromString(s,'application/xml');
 const wx=parse(await wb.async('string')),rx=parse(await rel.async('string'));
 const sheets=[...wx.getElementsByTagNameNS('*','sheet')];
 const target=sheets.find(s=>s.getAttribute('name')==='様式');
 if(!target)throw new Error('「様式」シートが見つかりません。');
 const rid=target.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id') || target.getAttribute('r:id');
 // Excel relationship XML: read attribute strings without depending on Safari DOM namespaces.
 const relXml=(await rel.async('string')).replace(/^\uFEFF/,'');
 const relTags=[...relXml.matchAll(/<Relationship\b[^>]*\/?\s*>/g)].map(m=>m[0]);
 const getAttr=(tag,key)=>{
  const attrs=[...tag.matchAll(/([A-Za-z][A-Za-z0-9:_-]*)\s*=\s*["']([^"']*)["']/g)];
  const value=attrs.find(a=>a[1]===key);return value?value[2]:null;
 };
 const links=relTags.map(t=>({id:getAttr(t,'Id'),type:getAttr(t,'Type'),path:getAttr(t,'Target')}));
 let link=links.find(x=>x.id===rid);
 if(!link){
  const worksheetLinks=links.filter(x=>x.type && x.type.endsWith('/worksheet'));
  if(worksheetLinks.length===1)link=worksheetLinks[0];
 }
 if(!link || !link.path)throw new Error('様式シートの参照先を取得できません（r:id='+String(rid)+'）。');
 const raw=link.path.replace(/\\/g,'/');
 const sheetPath=raw.startsWith('/')?raw.slice(1):raw.startsWith('xl/')?raw:'xl/'+raw.replace(/^\.\.\//,'');
 const entry=zip.file(sheetPath);
 if(!entry)throw new Error('様式シートのデータが見つかりません: '+sheetPath);
 // Preserve worksheet XML verbatim outside the cells to avoid Excel recovery warnings.
 let xml=await entry.async('string');
 function writeCell(address,contentFn){
  const exp=new RegExp('(<(?:[A-Za-z_][\\w.-]*:)?c\\b[^>]*?\\br="'+address+'"[^>]*?)(?:\\s*/>|>([\\s\\S]*?)<\\/(?:[A-Za-z_][\\w.-]*:)?c>)','g');
  let count=0;
  xml=xml.replace(exp,(original,opening)=>{
   count++;
   const prefix=(opening.match(/^<([A-Za-z_][\\w.-]*:)/)||[])[1]||'';
   const content=contentFn(prefix);
   const head=opening.replace(/\s+t="[^"]*"/g,'');
   return content===null?head+'/>':head+'>'+content+'</'+prefix+'c>';
  });
  if(count!==1)throw new Error('様式の '+address+' セルを正確に更新できません（'+count+'件）。');
 }
 for(let day=1;day<=31;day++){
  const mark=day<=state.rows.length && state.rows[day-1].mark;
  writeCell('H'+(day+4),p=>mark?'<'+p+'is><'+p+'t>〇</'+p+'t></'+p+'is>':null);
  if(mark){
   // Inline strings require t="inlineStr" on the cell.
   const id='H'+(day+4);
   xml=xml.replace(new RegExp('(<(?:[A-Za-z_][\\w.-]*:)?c\\b[^>]*\\br="'+id+'"[^>]*)(>)'),(all,open,close)=>open+' t="inlineStr"'+close);
  }
 }
 // Fill the template's original merged title and name fields.
 const xmlText=v=>String(v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
 function writeText(address,value){
  writeCell(address,p=>'<'+p+'is><'+p+'t>'+xmlText(value)+'</'+p+'t></'+p+'is>');
  const regex=new RegExp('(<(?:[A-Za-z_][\\w.-]*:)?c\\b[^>]*\\br="'+address+'"[^>]*)(>)');
  xml=xml.replace(regex,(full,head,close)=>head+' t="inlineStr"'+close);
 }
 const monthText='　　　　　　　'+state.month+' 月　放　射　線　取　扱　作　業　等　手　当';
 writeText('A1',monthText);
 writeText('M2',state.name);
 const count=state.rows.filter(r=>r.mark).length;
 writeCell('H36',p=>'<'+p+'v>'+count+'</'+p+'v>');
 // A4 portrait, one sheet, minimum margins and centered on page.
 const pfx=(xml.match(/<(?:([A-Za-z_][\w.-]*):)?worksheet\b/)||[])[1];
 const tag=n=>(pfx?pfx+':':'')+n;
 const rootOpen=xml.match(/<(?:[A-Za-z_][\w.-]*:)?worksheet\b[^>]*>/);
 if(!rootOpen)throw new Error('印刷設定: worksheetが見つかりません。');
 const makeTag=(name,attrs)=>'<'+tag(name)+' '+attrs+'/>';
 // Excel requires sheetPr before dimension/sheetViews/sheetData.
 const sheetPrRegex=new RegExp('<'+tag('sheetPr')+'\\b[^>]*>([\\s\\S]*?)<\\/'+tag('sheetPr')+'>');
 if(sheetPrRegex.test(xml)){
  xml=xml.replace(sheetPrRegex,(whole,body)=>{
   const setup=makeTag('pageSetUpPr','fitToPage="1"');
   return '<'+tag('sheetPr')+'>'+(/<(?:\w+:)?pageSetUpPr\b/.test(body)?body.replace(/<(?:\w+:)?pageSetUpPr\b[^>]*\/>/,setup):body+setup)+'</'+tag('sheetPr')+'>';
  });
 }else{
  xml=xml.replace(rootOpen[0],rootOpen[0]+'<'+tag('sheetPr')+'>'+makeTag('pageSetUpPr','fitToPage="1"')+'</'+tag('sheetPr')+'>');
 }
 const center=makeTag('printOptions','horizontalCentered="1" verticalCentered="1"');
 const margins=makeTag('pageMargins','left="0" right="0" top="0" bottom="0" header="0" footer="0"');
 const page=makeTag('pageSetup','paperSize="9" orientation="portrait" fitToWidth="1" fitToHeight="1"');
 // Remove existing print elements, then insert together before closing worksheet.
 // This also works when the template has no headerFooter or pageSetup elements.
 for(const name of ['printOptions','pageMargins','pageSetup']){
  const rx=new RegExp('<'+tag(name)+'\\b[^>]*(?:\\/\\s*>|>[\\s\\S]*?<\\/'+tag(name)+'\\s*>)','g');
  xml=xml.replace(rx,'');
 }
 const printBlock=center+margins+page;
 const footer=xml.match(new RegExp('<'+tag('headerFooter')+'\\b'));
 if(footer){xml=xml.replace(footer[0],printBlock+footer[0]);}
 else{
  const breaks=xml.match(new RegExp('<'+tag('rowBreaks')+'\\b|<'+tag('colBreaks')+'\\b|<'+tag('customProperties')+'\\b|<'+tag('cellWatches')+'\\b|<'+tag('ignoredErrors')+'\\b|<'+tag('smartTags')+'\\b|<'+tag('drawing')+'\\b|<'+tag('legacyDrawing')+'\\b|<'+tag('extLst')+'\\b'));
  if(breaks)xml=xml.replace(breaks[0],printBlock+breaks[0]);
  else xml=xml.replace(new RegExp('</'+tag('worksheet')+'>'),printBlock+'</'+tag('worksheet')+'>');
 }
 zip.file(sheetPath,xml);
 // Repair malformed package metadata present in the supplied template.
 // Content types must identify workbook explicitly, not classify every .xml as workbook.
 // Normalize the package-level metadata of the original trimmed template.
 const ctEntry=zip.file('[Content_Types].xml');
 if(!ctEntry)throw new Error('Content Typesがありません。');
 const knownParts=[
  ['/xl/workbook.xml','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml'],
  ['/xl/worksheets/sheet1.xml','application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml'],
  ['/xl/styles.xml','application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml'],
  ['/xl/theme/theme1.xml','application/vnd.openxmlformats-officedocument.theme+xml'],
  ['/xl/sharedStrings.xml','application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml']
 ];
 const xmlEscape=s=>String(s).replace(/&/g,'&amp;').replace(/"/g,'&quot;');
 const entries=knownParts.filter(p=>zip.file(p[0].slice(1)));
 const contentTypes='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
  +'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
  +'<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
  +'<Default Extension="xml" ContentType="application/xml"/>'
  +entries.map(p=>'<Override PartName="'+xmlEscape(p[0])+'" ContentType="'+xmlEscape(p[1])+'"/>').join('')
  +'</Types>';
 zip.file('[Content_Types].xml',contentTypes);
 // The given template contains an orphaned prefixed defined name for a deleted Sheet3.
 let workbookXml=(await wb.async('string')).replace(/^\uFEFF/,'');
 workbookXml=workbookXml.replace(/<(?:[A-Za-z_][\w.-]*:)?definedName\b([^>]*)>[\s\S]*?<\/(?:[A-Za-z_][\w.-]*:)?definedName>/g,(all,attrs)=>{
  const local=attrs.match(/\blocalSheetId="(\d+)"/);
  if(local && Number(local[1])>=1)return '';
  return all;
 });
 workbookXml=workbookXml.replace(/<(?:[A-Za-z_][\w.-]*:)?definedNames>\s*<\/(?:[A-Za-z_][\w.-]*:)?definedNames>/g,'');
 zip.file('xl/workbook.xml',workbookXml);
 return zip.generateAsync({type:'blob',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',compression:'DEFLATE'});
}
$('download').addEventListener('click',async()=>{
 $('download').disabled=true;alertMsg('Excelファイルを生成中…');
 try{
  const b=await buildWorkbook();
  downloadBlob(b,'放射線取扱手当_'+state.year+'年'+String(state.month).padStart(2,'0')+'月.xlsx');
  $('cleanup').hidden=false;
  alertMsg('Excelを作成しました。氏名・月・合計日数・○欄を確認してから、一時PDFの削除を行ってください。');
 }catch(e){console.error(e);alertMsg('Excelを作成できませんでした: '+e.message,true);}
 finally{$('download').disabled=false;}
});
$('deleteTemp').addEventListener('click',()=>{
 if(!confirm('Excelの保存を確認しましたか？\nこの操作はiPhoneのショートカット「勤務表PDF削除」を起動します。削除対象を必ず確認してください。'))return;
 location.href='shortcuts://run-shortcut?name='+encodeURIComponent('勤務表PDF削除');
});
