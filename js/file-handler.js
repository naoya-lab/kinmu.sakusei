'use strict';
const $=id=>document.getElementById(id);
let state=null;let sharedPdf=null;let fixedTemplate=null;
const params=new URLSearchParams(location.search);
if(params.get('shortcut')==='1'){
 $("shortcutGuide").hidden=false;
 $("chooseShortcutFile").addEventListener("click",()=>$("pdf").click());
}
function acceptPdf(file){
 if(!file || !(file.type==="application/pdf" || /\.pdf$/i.test(file.name||"")))return false;
 sharedPdf=file;
 $("chosenFile").textContent="選択済み："+(file.name||"コピーしたPDF");
 alertMsg("PDFを受け取りました。勤務日を解析してください。");
 return true;
}
$("pdf").addEventListener("change",()=>acceptPdf($("pdf").files[0]));
function clipboardInfo(types){return types.length?types.join(', '):'取得可能な形式なし';}
async function pastedBlob(blob,label){
 if(!blob || blob.size===0)return false;
 const bytes=new Uint8Array(await blob.slice(0,5).arrayBuffer());
 const pdf=bytes.length>=5 && String.fromCharCode(...bytes)==='%PDF-';
 if(!pdf)return false;
 return acceptPdf(new File([blob],label||'勤務表_貼り付け.pdf',{type:'application/pdf'}));
}
document.addEventListener("paste",async e=>{
 const dt=e.clipboardData;
 if(!dt)return;
 const types=Array.from(dt.types||[]);
 const files=Array.from(dt.files||[]);
 for(const f of files){if(await pastedBlob(f,f.name||'勤務表.pdf')){e.preventDefault();return;}}
 for(const item of Array.from(dt.items||[])){
  if(item.kind==='file'){
   const f=item.getAsFile();
   if(f && await pastedBlob(f,f.name||'勤務表.pdf')){e.preventDefault();return;}
  }
 }
 const plain=dt.getData('text/plain');
 if(plain)alertMsg('貼り付けられたのはファイルではなく文字・リンクです。形式: '+clipboardInfo(types)+'。認証付きLINE WORKSリンクはWebアプリから直接開けない場合があります。',true);
 else alertMsg('PDF本体を取得できませんでした。形式: '+clipboardInfo(types)+'。LINE WORKSで「ファイルに保存」したPDFを選択してください。',true);
});
$("pasteFile").addEventListener("click",async()=>{
 if(!navigator.clipboard?.read){alertMsg('SafariがPDFのクリップボード読み取りに対応していません。ファイルを選択してください。',true);return;}
 try{
  const items=await navigator.clipboard.read(),types=items.flatMap(i=>i.types);
  for(const item of items){
   const candidates=item.types.filter(t=>t==='application/pdf'||t==='application/octet-stream');
   for(const type of candidates){
    const blob=await item.getType(type);
    if(await pastedBlob(blob,'勤務表_貼り付け.pdf'))return;
   }
  }
  alertMsg('PDF本体が見つかりません。クリップボード形式: '+clipboardInfo(types)+'。LINE WORKSからファイルに保存して選択してください。',true);
 }catch(e){alertMsg('貼り付け失敗 ('+(e.name||'Error')+')。'+(e.message||'')+'。ファイル選択も利用できます。',true);}
});

function db(){return new Promise((resolve,reject)=>{const req=indexedDB.open("kinmu-share",1);req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains("files"))req.result.createObjectStore("files");};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});}
async function stored(key,put){const d=await db();return new Promise((resolve,reject)=>{const tx=d.transaction("files",put===undefined?"readonly":"readwrite"),s=tx.objectStore("files"),r=put===undefined?s.get(key):s.put(put,key);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
async function loadStored(){try{const remote=await fetch("./allowance_template_public.xlsx",{cache:"no-store"});if(remote.ok){const bytes=await remote.arrayBuffer();fixedTemplate=new File([bytes],"放射線取扱作業等手当_固定様式.xlsx",{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"});$("templateSettings").hidden=true;$("templateStatus").textContent="固定様式を自動読込済み";}else{fixedTemplate=await stored("template");}$("templateStatus").textContent=fixedTemplate?"定型登録済み："+fixedTemplate.name:"未登録：最初だけExcelファイルを選択してください。";if(!fixedTemplate){try{const response=await fetch("./template.xlsx",{cache:"no-store"});if(response.ok){const bytes=await response.blob();fixedTemplate=new File([bytes],"template.xlsx",{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"});$("templateStatus").textContent="固定の定型Excelを使用します";$("templateSettings").open=false;}else $("templateSettings").open=true;}catch(e){$("templateSettings").open=true;}}const incoming=await stored("incoming");if(incoming){acceptPdf(incoming);$("notice").textContent="共有された勤務表："+incoming.name;const d=await db();const t=d.transaction("files","readwrite");t.objectStore("files").delete("incoming");}}catch(e){console.warn(e);$("templateStatus").textContent="端末内保存を使えません。毎回Excelを選択してください。";}}
$("xlsx").addEventListener("change",async e=>{const f=e.target.files[0];if(f){fixedTemplate=f;try{await stored("template",f);$("templateStatus").textContent="定型登録済み："+f.name;}catch(e){$("templateStatus").textContent="保存できません（この画面の間だけ使用）。";}}});
if("serviceWorker" in navigator){navigator.serviceWorker.getRegistrations().then(regs=>Promise.all(regs.map(r=>r.unregister()))).catch(console.warn);}
loadStored();
