import {open} from 'node:fs/promises';
import {constants} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';

// A plan is inert data. No executable modules, arbitrary filesystem paths or remote image requests.
const key=/^[a-z0-9][a-z0-9-]{0,63}$/;
const sha=/^[a-f0-9]{64}$/;
function expect(ok,field){
 if(!ok)throw new Error('Invalid gaming plan '+field);
}
const string=v=>typeof v==='string'&&v.trim().length>0;
const record=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const list=v=>Array.isArray(v)&&v.length>0;
function unique(values,field){
 expect(values.every(v=>string(v)&&key.test(v))&&new Set(values).size===values.length,field);
}
function links(values=[]){
 expect(Array.isArray(values),'links');
 for(const link of values){
  expect(string(link?.label)&&string(link.href)&&URL.canParse(link.href),'link');
  const u=new URL(link.href);
  expect(u.protocol==='https:'&&!u.username&&!u.password,'link URL');
 }
}

function tree(block){
 const {points,panels,initial=1}=block;
 expect(list(points)&&points.length>=2&&points.length<=1001&&list(panels),'map');
 const valid=i=>Number.isInteger(i)&&i>=0&&i<points.length;
 expect(valid(initial)&&initial>0,'starting point');
 for(const [i,p] of points.entries()){
  expect(string(p.title)&&(!i||valid(p.from)&&p.from<i),'map point');
  expect(Array.isArray(p.stats??[])&&(p.stats??[]).every(string),'point stats');
  links(p.links);
 }
 const covered=new Set();
 for(const panel of panels){
  expect(string(panel.label)&&list(panel.ids)&&panel.ids.every(valid)&&panel.ids.some(i=>i>0)&&new Set(panel.ids).size===panel.ids.length,'map panel');
  for(const id of panel.ids)covered.add(id);
  for(const layout of [panel.wide,panel.narrow??panel.wide]){
   expect(layout?.length===panel.ids.length&&layout.every(a=>Array.isArray(a)&&a.length===2&&a.every(Number.isFinite)),'coordinates');
  }
 }
 expect(points.every((_,i)=>covered.has(i)),'map coverage');
}

function validatePlan(plan,register){
 const entries=plan.entries??{};
 const ref=id=>expect(string(id)&&Object.hasOwn(entries,id),'entry reference');
 expect(string(plan.title)&&string(plan.gameTitle)&&record(entries),'title or entries');
 expect(list(plan.sections),'sections');
 expect(Array.isArray(plan.tags??[])&&(plan.tags??[]).every(string),'tags');
 unique(plan.sections.map(s=>s.id),'section id');
 links(plan.links);
 if(plan.cover)register(plan.cover);
 if(plan.download){
  const {name,digest}=plan.download;
  expect(string(name)&&/^[A-Za-z0-9][A-Za-z0-9_.-]{0,119}$/.test(name),'attachment name');
  register(digest,name);
 }
 for(const entry of Object.values(entries)){
  expect(string(entry.title),'entry');
  if(entry.image)register(entry.image);
  links(entry.links);
  (entry.supports??[]).forEach(ref);
 }
 (plan.featured??[]).forEach(ref);
 for(const section of plan.sections){
  expect(string(section.label)&&list(section.views),'section');
  if(section.icon)ref(section.icon);
  for(const view of section.views){
   expect(list(view.main)&&Array.isArray(view.aside??[])&&(section.views.length===1||string(view.label)),'view');
   for(const block of [...view.main,...(view.aside??[])]){
    expect(string(block.title),'block title');
    links(block.links);
    switch(block.kind){
     case 'skills':case 'items':case 'features':case 'ranks':case 'pair':
      expect(list(block.ids),'entry list');
      block.ids.forEach(ref);
      (block.optional??[]).forEach(ref);
      break;
     case 'rotation':
      expect(list(block.options),'rotations');
      for(const option of block.options){
       expect(string(option.label)&&list(option.steps),'steps');
       for(const [id,note] of option.steps){ref(id);expect(string(note),'step');}
      }
      break;
     case 'route':
      tree(block);
      for(const point of block.points)if(point.image)register(point.image);
      break;
     case 'note':
      expect(list(block.text)&&block.text.every(string),'text');
      break;
     case 'damage':
      expect(string(block.unit)&&string(block.description),'calculator');
      break;
     default:throw new Error('Invalid gaming plan block');
    }
    if(block.action)ref(block.action.id);
   }
  }
 }
}

export function validate(data){
 expect(data?.schemaVersion===1&&Array.isArray(data.plans),'catalog');
 const files=new Map(),routes=new Set();
 function register(digest,name=null){
  expect(string(digest)&&sha.test(digest),'asset hash');
  expect(!files.has(digest)||files.get(digest)===name,'conflicting assets');
  files.set(digest,name);
 }
 for(const plan of data.plans){
  unique([plan.game],'game id');unique([plan.id],'plan id');
  const route=plan.game+'/'+plan.id;
  expect(!routes.has(route),'duplicate route');
  routes.add(route);
  validatePlan(plan,register);
 }
 return {data,files};
}

async function readFile(file,max){
 const handle=await open(file,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
 try{
  const stat=await handle.stat();
  expect(stat.isFile()&&stat.size<=max,'file size');
  return await handle.readFile();
 }finally{await handle.close();}
}

export async function catalog(dir){
 let bytes;
 try{bytes=await readFile(join(dir,'plans.json'),2*1024*1024);}
 catch(e){
  if(e.code==='ENOENT')return validate({schemaVersion:1,plans:[]});
  throw e;
 }
 return validate(JSON.parse(bytes.toString('utf8')));
}

// Filenames are digests, never supplied paths. Files outside the current catalog are inaccessible.
export async function readAsset(dir,files,digest){
 if(!files.has(digest))return null;
 const name=files.get(digest);
 const bytes=await readFile(join(dir,digest),16*1024*1024);
 expect(createHash('sha256').update(bytes).digest('hex')===digest,'file checksum');
 if(!name)expect(bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP','WebP');
 return {bytes,name};
}
