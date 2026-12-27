function render(){
 $('result').hidden=false;
 $('days').innerHTML=state.rows.map((r,k)=>'<tr><td>'+r.day+'</td><td>'+escapeHtml(r.text||'（空欄）')+'</td><td><input type="checkbox" data-day="'+k+'" '+(r.mark?'checked':'')+' aria-label="'+r.day+'日の丸印"></td><td>'+ (r.red?'赤字':r.off?'休日等':!r.text?'未読取':'対象候補')+'</td></tr>').join('');
 $('days').querySelectorAll('input').forEach(el=>el.addEventListener('change',()=>{
  state.rows[Number(el.dataset.day)].mark=el.checked;updateSummary();
 }));
 updateSummary();
}
function updateSummary(){$('summary').textContent=state.year+'年'+state.month+'月　○ '+state.rows.filter(r=>r.mark).length+'日／'+state.rows.length+'日';}
$('analyze').addEventListener('click',async()=>{
 $('result').hidden=true;state=null;const file=sharedPdf||$('pdf').files[0],template=fixedTemplate||$('xlsx').files[0],name=$('name').value.trim();
 if(!file||!template||!name){alertMsg('勤務表PDF・対象者名が必要です。定型Excelが未登録の場合は「初回登録・変更」から指定してください。',true);return;}
 $('analyze').disabled=true;alertMsg('解析中…');
 try{state=await readSchedule(file,name);state.template=template;state.name=name;render();alertMsg('解析完了。判定一覧を確認してからExcelを出力してください。');}
 catch(e){console.error(e);alertMsg('解析できませんでした: '+e.message,true);}
 finally{$('analyze').disabled=false;}
});
function downloadBlob(blob,name){const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),30000);}
