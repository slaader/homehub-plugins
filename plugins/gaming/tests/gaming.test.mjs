import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir,writeFile,symlink,unlink} from 'node:fs/promises';
import {join} from 'node:path';
import {hub} from 'home-hub/testing';
import {validate} from '../catalog.mjs';

const hash=b=>createHash('sha256').update(b).digest('hex');
const bytes=Buffer.from('example inventory');
const image=Buffer.from('RIFF0000WEBP');
const plan=()=>({
 game:'example',gameTitle:'Example game',id:'explorer',title:'Explorer',cover:hash(image),
 download:{name:'example.txt',digest:hash(bytes)},links:[{label:'Manual',href:'https://example.lan/manual'}],
 entries:{map:{title:'Map',body:'Find the path',image:hash(image),supports:['compass']},compass:{title:'Compass'}},
 sections:[{id:'essentials',label:'Essentials',views:[{
  main:[{kind:'skills',title:'Tools',ids:['map']}],
  aside:[{kind:'rotation',title:'Steps',options:[{label:'Day',steps:[['map','Check your position']]}]}]
 }]}]
});
const doc=(...plans)=>({schemaVersion:1,plans});
async function fixture(t){
 const h=await hub(t);
 const dir=join(h.dir,'plugins','gaming');
 await mkdir(dir,{recursive:true});
 const get=(part,headers=h.admin)=>fetch(h.origin+'/api/gaming/'+part,{headers});
 const publish=data=>writeFile(join(dir,'plans.json'),JSON.stringify(data));
 return {h,dir,get,publish};
}

test('the plans page opens empty until configured, and requires a reader for data and downloads',async t=>{
 const {h,get}=await fixture(t);
 assert.equal((await get('plans',{})).status,401);
 assert.equal((await get('files/'+hash(image),{})).status,401);
 const manifest=await (await fetch(h.origin+'/api/ui/manifest',{headers:h.admin})).json();
 assert.match(JSON.stringify(manifest),/"hash":"gaming"/);
 const response=await get('plans');
 assert.equal(response.status,200);
 assert.deepEqual(await response.json(),doc());
});

test('each instance publishes its own catalog and only referenced files, without a restart',async t=>{
 const {dir,get,publish}=await fixture(t);
 const a=plan(),b={...plan(),id:'traveller',title:'Traveller'};
 await publish(doc(a,b));
 assert.deepEqual(await (await get('plans')).json(),doc(a,b));
 for(const content of [bytes,image,Buffer.from('orphan')])await writeFile(join(dir,hash(content)),content);
 const download=await get('files/'+hash(bytes));
 assert.equal(download.status,200);
 assert.equal(download.headers.get('content-disposition'),'attachment; filename="example.txt"');
 assert.equal(download.headers.get('content-type'),'application/octet-stream');
 assert.deepEqual(Buffer.from(await download.arrayBuffer()),bytes);
 const photo=await get('files/'+hash(image));
 assert.equal(photo.headers.get('content-type'),'image/webp');
 assert.match(photo.headers.get('cache-control'),/no-store/);
 assert.equal((await get('files/'+hash('orphan'))).status,404);
 await publish(doc());
 assert.equal((await get('files/'+hash(bytes))).status,404);
});

test('incomplete files, modified bytes and filesystem links cannot serve unrelated data',async t=>{
 const {dir,get,publish}=await fixture(t);
 await publish(doc(plan()));
 const route='files/'+hash(image);
 assert.equal((await get(route)).status,503);
 const path=join(dir,hash(image));
 await writeFile(path,bytes);
 const mismatch=await get(route);
 assert.equal(mismatch.status,503);
 assert.ok(!(await mismatch.text()).includes(bytes.toString()));
 if(process.platform!=='win32'){
  await unlink(path);
  await writeFile(join(dir,'elsewhere'),image);
  await symlink('elsewhere',path);
  assert.equal((await get(route)).status,503);
 }
 await publish(doc({...plan(),cover:hash('unexpected')}));
 await writeFile(join(dir,hash('unexpected')),'unexpected');
 assert.equal((await get('files/'+hash('unexpected'))).status,503);
});

test('the catalog rejects unsafe URLs, filenames, route collisions and broken references',()=>{
 const a=plan();
 for(const invalid of [
  {...a,game:'../another'},{...a,cover:'not-a-digest'},
  {...a,links:[{label:'Bad',href:'javascript:void(0)'}]},
  {...a,links:[{label:'Local',href:'http://example.lan'}]},
  {...a,download:{...a.download,name:'bad"file'}},
  {...a,download:{...a.download,digest:a.cover}},
  {...a,entries:{}},{...a,sections:[...a.sections,...a.sections]}
 ])assert.throws(()=>validate(doc(invalid)));
 assert.throws(()=>validate(doc(a,a)));
 assert.throws(()=>validate({schemaVersion:2,plans:[]}));
});

test('a route covers its points and can only branch from earlier points',()=>{
 const data=doc(plan());
 const route={kind:'route',title:'Route',points:[{title:'Start'},{title:'Turn',from:0},{title:'End',from:1}],
  panels:[{label:'Trail',ids:[0,1,2],wide:[[0,0],[20,20],[40,40]]}]};
 data.plans[0].sections[0].views[0].main=[route];
 assert.doesNotThrow(()=>validate(data));
 route.points[1].from=2;
 assert.throws(()=>validate(data));
 route.points[1].from=0;
 route.panels[0].narrow=[[0,0]];
 assert.throws(()=>validate(data));
 delete route.panels[0].narrow;
 route.panels[0].ids=[0,1,1];
 assert.throws(()=>validate(data));
});

test('invalid plans give a bounded error without disclosing file contents',async t=>{
 const {dir,get}=await fixture(t);
 await writeFile(join(dir,'plans.json'),'broken private document');
 const response=await get('plans');
 assert.equal(response.status,503);
 const message=await response.text();
 assert.doesNotMatch(message,/broken private document/);
 assert.match(message,/PLANS_UNAVAILABLE/);
});
