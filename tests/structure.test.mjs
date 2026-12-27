import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, existsSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('HTML references each local module in execution order',()=>{
 const html=read('index.html');
 const paths=['js/file-handler.js','js/pdf-reader.js','js/app.js','js/excel-writer.js','js/update-button.js'];
 for(const path of paths)assert.ok(html.includes('src="./'+path+'"'),path);
 assert.ok(paths.every((p,i)=>i===0||html.indexOf(p)>html.indexOf(paths[i-1])));
 for(const css of ['css/style.css','css/update-button.css'])assert.ok(html.includes('href="./'+css+'"'));
 assert.ok(!html.includes('function readSchedule('));
});
test('PDF, date selection, Excel and cleanup features remain present',()=>{
 assert.match(read('js/pdf-reader.js'),/async function readSchedule/);
 assert.match(read('js/pdf-reader.js'),/function parseHeader/);
 assert.match(read('js/app.js'),/function render/);
 assert.match(read('js/app.js'),/async function buildWorkbook|buildWorkbook\(/);
 assert.match(read('js/excel-writer.js'),/async function buildWorkbook/);
 assert.match(read('js/excel-writer.js'),/H36/);
 assert.match(read('js/excel-writer.js'),/paperSize="9"/);
 assert.match(read('js/excel-writer.js'),/orientation="portrait"/);
 assert.match(read('js/excel-writer.js'),/勤務表PDF削除/);
});
test('No personal schedule or generated workbook is tracked as source',()=>{
 for(const f of ['manifest.webmanifest','sw.js','index.html','main.py'])assert.ok(existsSync(new URL('../'+f,import.meta.url)),f);
 const ignores=read('.gitignore');
 assert.match(ignores,/\*\.pdf/);
 assert.match(ignores,/\*\.xlsx/);
});
