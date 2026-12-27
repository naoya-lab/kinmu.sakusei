const exclusions=['週','休','年休','夏季','子看','服忌','代','欠','出張'];
function alertMsg(s,bad=false){$('notice').textContent=s;$('notice').className=bad?'danger':'muted';}
function clean(s){return String(s||'').replace(/\s/g,'');}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function matchDate(str){
 const s=str.replace(/[０-９]/g,c=>String(c.charCodeAt(0)-65296));
 const m=s.match(/令和\s*(\d+)\s*年\s*(\d+)\s*月\s*放射線部勤務表/);
 return m?{year:2018+Number(m[1]),month:Number(m[2])}:null;
}
function daysInMonth(y,m){return new Date(y,m,0).getDate();}
function parseHeader(items,n){
 const xs=items.filter(i=>/^\d{1,2}$/.test(i.str.trim())&&Number(i.str)>=1&&Number(i.str)<=31);
 for(const start of xs.filter(i=>i.str.trim()==='1')){
  const row=xs.filter(i=>Math.abs(i.y-start.y)<5).sort((a,b)=>a.x-b.x);
  const idx=row.indexOf(start);const seq=row.slice(idx,idx+n);
  if(seq.length===n&&seq.every((p,k)=>Number(p.str.trim())===k+1)){
   const dx=seq.slice(1).map((p,i)=>p.x-seq[i].x).sort((a,b)=>a-b);
   const pitch=dx[Math.floor(dx.length/2)];
   if(pitch>12&&pitch<70&&dx.every(d=>Math.abs(d-pitch)<pitch*.28))return {seq,pitch};
  }
 }
 throw new Error('日付の1日〜月末を正確に特定できません。PDFの形式が異なる可能性があります。');
}
async function readSchedule(file,name){
 if(!window.pdfjsLib)throw new Error('PDF解析ライブラリを読み込めません。インターネット接続を確認してください。');
 pdfjsLib.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
 const buffer=await file.arrayBuffer();
 const doc=await pdfjsLib.getDocument({data:new Uint8Array(buffer)}).promise;
 if(doc.numPages!==1)throw new Error('勤務表は1ページPDFのみ対応しています。');
 const page=await doc.getPage(1), content=await page.getTextContent();
 const items=content.items.filter(i=>i.str&&i.str.trim()).map(i=>({str:i.str,x:i.transform[4],y:i.transform[5],w:i.width}));
 const dateCandidates=items.map(i=>matchDate(i.str)).filter(Boolean);
 if(dateCandidates.length!==1)throw new Error('勤務表の対象年月を一意に認識できません。');
 const {year,month}=dateCandidates[0];
 if(month<1||month>12)throw new Error('対象月が不正です。');
 const person=items.filter(i=>clean(i.str)===clean(name));
 if(person.length!==1)throw new Error('対象者名が一意に認識できません。勤務表の氏名表記を確認してください。');
 const n=daysInMonth(year,month),head=parseHeader(items,n);
 const viewport=page.getViewport({scale:1.8}),canvas=document.createElement('canvas');
 canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
 const ctx=canvas.getContext('2d',{willReadFrequently:true});
 await page.render({canvasContext:ctx,viewport}).promise;
 const px=ctx.getImageData(0,0,canvas.width,canvas.height).data;
 const y=person[0].y;
 const rows=[];
 for(let k=0;k<n;k++){
  const col=head.seq[k],center=col.x+(col.w||0)/2;
  const hits=items.filter(i=>Math.abs(i.y-y)<6.5 && Math.abs(i.x+i.w/2-center)<head.pitch*.47);
  hits.sort((a,b)=>a.x-b.x);
  const text=hits.map(i=>clean(i.str)).join('');
  // Inspect only glyph bounding areas of text assigned to this day;
  // scanning the whole column also catches red text from adjacent cells.
  let red=0;
  for(const hit of hits){
   const left=hit.x+Math.max(0,hit.w)*.08;
   const right=hit.x+Math.max(0,hit.w)*.92;
   const [x1,yy]=viewport.convertToViewportPoint(left,hit.y);
   const [x2]=viewport.convertToViewportPoint(right,hit.y);
   const baselineY=Math.round(yy);
   for(let py=Math.max(0,baselineY-15);py<Math.min(canvas.height,baselineY+2);py++){
    for(let xx=Math.max(0,Math.floor(Math.min(x1,x2)));xx<Math.min(canvas.width,Math.ceil(Math.max(x1,x2)));xx++){
     const t=(py*canvas.width+xx)*4,r=px[t],g=px[t+1],blue=px[t+2];
     if(r>135&&r>g*1.55&&r>blue*1.45&&g<145&&blue<145)red++;
    }
   }
  }
  const isRed=red>=4,off=exclusions.some(v=>text.includes(v));
  rows.push({day:k+1,text,red:isRed,off,mark:!!text&&!isRed&&!off});
 }
 return {year,month,rows};
}
