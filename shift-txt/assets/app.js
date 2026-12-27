'use strict';
const NIGHT_REPORTS=[["stroke","脳卒中MRI"],["orpo","術場内Po"],["overtime","時間外取り込み"],["aorta","大動脈CT"],["pulmonary","肺動脈プロトコル"],["headcta","頭頸部CTA"],["perfusion","頭部Perfusion"]];
const ids=['date','night','oncall','tasks','duty','counts','changes','guidance','meeting','groups','pacs1','pacs2'];
const $=id=>document.getElementById(id);
const DEFAULT_GROUPS="Gr.A（横山主幹、葛西主査、相馬技師、江良技師、村上技師、吉村技師）\nGr.B（山内主査、三浦主査、能登谷主査、田邊技師、附田技師、宿野部技師）\nGr.C（徳差主幹、泊主査、山本（康）主査、若佐谷主査、工藤（紫）技師、雪田技師）\nGr.D（山本(隆)主査、佐藤(信)主査、澤田主査、小畑技師、米田技師、長谷川技師）";
const DEFAULT_PACS1="徳差、葛西、江良、佐藤（信）";
const DEFAULT_PACS2="三浦、柿崎、附田";
const labels=['外科Image','MG','透視','DXA','AG','心カテ','CT','PET','RI','MRI'];
function normalize(s){return s.replace(/\r/g,'').replace(/\u3000/g,' ').replace(/(?:-+>|－＞|ー>|⇒|➡|➔|➜|➝|➞|⟶|⟹)/g,'→').replace(/：/g,':').replace(/[（]/g,'(').replace(/[）]/g,')').replace(/^[・•･\s]+/,'').replace(/\s+/g,' ').trim()}
function matchLine(s,label){const t=normalize(s).toUpperCase();const k=label.toUpperCase();if(label==='MRI'&&/^MR(?:\s|:|$)/.test(t))return true;return t.startsWith(k)&&(t.length===k.length||/[\s:0-9０-９-]/.test(t[k.length]))}
function fixArrows(s){return s.replace(/(RI|PET|MRc|MR3|3FB|管理補佐|⑧|AM⑧|一般)\s*[うつっ>＞]+\s*(?=RI|MR|PET|管理補佐|一般|AM|PM|⑧|3FB)/gi,'$1→').replace(/(RI|PET|MRc|MR3|3FB|管理補佐|⑧|AM⑧|一般)\s*→\s*/gi,'$1→').replace(/\s*→\s*/g,'→')}
function parse(){
 const rawLines=$('raw').value.replace(/\r\n?/g,'\n').split('\n');
 const lines=rawLines.map(normalize),found={},warnings=[];
 const date=lines.find(l=>/\d{1,2}月\s*\d{1,2}日/.test(l));
 if(date){const m=date.match(/\d{1,2}月\s*\d{1,2}日(?:\s*\([月火水木金土日]\))?/);if(m)$('date').value=m[0]}
 let lastExam=-1;
 for(let i=0;i<lines.length;i++){
   const l=lines[i];
   const type=labels.find(k=>matchLine(l,k));
   if(!type)continue;
   found[type]='・'+(type==='MRI'?l.replace(/^MR(?=\s|:|$)/i,'MRI'):l);
   lastExam=i;
 }
 const stopMarker=/^(?:朝ブリーフィング担当|[1-6]\)\s*(?:夜勤|タスク|取込|本日|指導監|会議)|指導監|会議・その他)/;
 let changes='';
 if(lastExam>=0){
   const tail=[];
   for(let i=lastExam+1;i<rawLines.length;i++){
     if(stopMarker.test(lines[i]))break;
     // 始業点検に関する連絡はTXTに含めない。
     if(/始業\s*点検|始業時\s*点検/.test(lines[i]))continue;
     tail.push(rawLines[i].replace(/[ \t]+$/,''));
   }
   // Keep all line breaks and free-form notes, trim only empty boundaries.
   while(tail.length&&!tail[0].trim())tail.shift();
   while(tail.length&&!tail[tail.length-1].trim())tail.pop();
   changes=tail.join('\n');
 }
 $('counts').value=labels.map(k=>found[k]||'・'+k+'　').join('\n');
 $('changes').value=changes;
 if(lastExam<0)warnings.push('検査件数の一覧が見つかりませんでした');
 if(lastExam>=0&&!changes)warnings.push('検査件数の後にシフト変更・連絡事項がありません');
 $('warnings').textContent=warnings.length?'要確認\n・'+warnings.join('\n・'):'検査件数を振り分け、シフト変更・注意書きを原文のまま転記しました。';
 generate();
 $('status').textContent='検査項目 '+Object.keys(found).length+'/10項目、シフト変更・連絡事項 '+(changes?changes.split('\n').length:0)+'行を転記しました。';
}
function setDutyFromSelection(){const group=$('groupSelect').value,pacs=$('pacsSelect').value;const lines=[];if(group){const entry=$('groups').value.split('\n').find(line=>new RegExp('^Gr\\.'+group+'[（(\\s]').test(line.trim()));lines.push(entry||'Gr.'+group)}if(pacs){const members=$('pacs'+pacs).value.trim();lines.push(pacs+'班：'+members)}$('duty').value=lines.join('\n');generate()}
$('groupSelect').addEventListener('change',setDutyFromSelection);$('pacsSelect').addEventListener('change',setDutyFromSelection);
$('groups').addEventListener('change',()=>{if($('groupSelect').value)setDutyFromSelection()});$('pacs1').addEventListener('change',()=>{if($('pacsSelect').value==='1')setDutyFromSelection()});$('pacs2').addEventListener('change',()=>{if($('pacsSelect').value==='2')setDutyFromSelection()});
function field(id){return $(id).value.trim()}
function generate(){const nightItems=NIGHT_REPORTS.filter(([id])=>{const v=$('night_'+id).value.trim();return v!==''&&/^\d+$/.test(v)}).map(([id,label])=>'・'+label+' '+$('night_'+id).value.trim()+'件');const nightText=[field('night'),...(field('oncall')?['時間外呼び出し：'+field('oncall')]:[]),...nightItems].filter(Boolean).join('\n');const out=[field('date'),'','1)夜勤者・前日時間外勤務・呼出等',nightText,'','2)タスク共有事項',field('tasks'),'','3)取込当番',field('duty'),'','4)本日シフト調整',field('counts'),''];if(field('changes'))out.push(field('changes'));out.push('','5)指導監',field('guidance'),'','6)会議・その他',field('meeting'));$('preview').value=out.join('\n')+'\n';}
$('generate').onclick=generate;$('parse').onclick=parse;
$('download').onclick=()=>{if(!$('preview').value.trim())generate();const text=$('preview').value;const m=$('date').value.match(/(\d+)月\s*(\d+)日/);const fname=m?'シフト調整_'+m[1]+'月'+m[2]+'日.txt':'シフト調整.txt';const u=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));const a=document.createElement('a');a.href=u;a.download=fname;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),5000)};
$('copy').onclick=async()=>{if(!$('preview').value.trim())generate();try{await navigator.clipboard.writeText($('preview').value);$('status').textContent='TXTをコピーしました'}catch(e){$('status').textContent='コピーできません。プレビューを選択してコピーしてください'}};
$('clear').onclick=()=>{if(!confirm('入力内容をすべて消去しますか？'))return;ids.forEach(id=>$(id).value='');NIGHT_REPORTS.forEach(([id])=>{$('night_'+id).value=''});$('groupSelect').value='';$('pacsSelect').value='';$('groups').value=DEFAULT_GROUPS;$('pacs1').value=DEFAULT_PACS1;$('pacs2').value=DEFAULT_PACS2;$('raw').value='';$('preview').value='';$('status').textContent='初期化しました'};
$('groups').value=DEFAULT_GROUPS;
$('pacs1').value=DEFAULT_PACS1;
$('pacs2').value=DEFAULT_PACS2;
generate();
