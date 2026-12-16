import {el as h,onLeave} from '/views.js';
import {icon} from '/icons.js';
import {routeMap} from './route.js';

const root='#gaming';
const box=(cls,...content)=>h('div',{class:'gp-'+cls},content);
const sub=t=>h('small',{},t);
const btn=(cls,onclick,...children)=>h('button',{class:'gp-'+cls,type:'button',onclick},children);
const link=(href,...content)=>h('a',{href},content);
const heading=(label,action)=>box('heading',h('h2',{},label),action);
const file=hash=>'/api/gaming/files/'+hash;
const art=(hash,kind='icon')=>hash?h('img',{src:file(hash),alt:'',class:'gp-'+kind,decoding:'async',onerror:e=>{e.target.hidden=true;}}):null;
const links=(values=[])=>values.map(({href,label})=>h('a',{href,target:'_blank',rel:'noopener noreferrer'},label,icon('external')));
const fmt=i=>String(i).padStart(2,'0');
const url=plan=>root+'/'+plan.game+'/'+plan.id;
const dotted=values=>values.filter(Boolean).flatMap((t,i)=>[i?h('i'):null,t]);

function segments(label,options,selected,change){
 const row=box('switch');
 row.setAttribute('role','group');
 row.setAttribute('aria-label',label);
 options.forEach((value,i)=>{
  const b=btn('choice',()=>{
   for(const c of row.children)c.setAttribute('aria-pressed',String(c===b));
   change(i);
  },value);
  b.setAttribute('aria-pressed',String(i===selected));
  row.append(b);
 });
 return row;
}
function hero(plan,detail){
 const {download,entries={}}=plan;
 const open=detail
  ?download&&h('a',{class:'gp-cta',href:file(download.digest),download:download.name},icon('archive'),download.label||'Download')
  :h('a',{href:url(plan),class:'gp-cta'},'Open plan',icon('chevron'));
 return box('hero',art(plan.cover,'portrait'),box('hero-copy',
  box('kicker',dotted([plan.eyebrow||plan.gameTitle,plan.category])),
  h(detail?'h1':'h2',{},plan.title),
  plan.tags?.length?box('subtitle',dotted(plan.tags)):null,
  box('actions',open,detail?links(plan.links)[0]:sub(plan.caption)) ),
  detail?null:box('hero-foot',(plan.featured??[]).map(id=>art(entries[id].image))));
}
function breadcrumbs(...parts){
 return h('nav',{class:'gp-crumb','aria-label':'Gaming navigation'},parts.flatMap((part,i)=>[i?icon('chevron'):null,part]));
}
function library(plans,game){
 const cards=[];
 const shown=game?plans.filter(p=>p.game===game):plans;
 if(!shown.length)return [breadcrumbs('Gaming',link(root,'Plans')),box('card',heading(game?'Game not found':'Gaming plans'),box('copy',game?link(root,'View all plans'):'No plans yet. Add a catalog to the Gaming data directory to get started.'))];
 cards.push(game?breadcrumbs(link(root,'Gaming'),link(root,'Plans'),shown[0].gameTitle):breadcrumbs('Gaming','Plans'));
 cards.push(box('index',h('h1',{},game?shown[0].gameTitle:'Gaming plans')));
 const groups=new Map();
 for(const p of shown){
  if(!groups.has(p.game))groups.set(p.game,[]);
  groups.get(p.game).push(p);
 }
 for(const [id,group] of groups){
  if(!game)cards.push(box('game',link(root+'/'+id,group[0].gameTitle,icon('chevron'))));
  for(const p of group){
   cards.push(hero(p,false),box('quick',p.sections.map(s=>h('a',{href:url(p)+'/'+s.id},
    s.icon?art(p.entries[s.icon].image):null,box('meta',sub(s.label),h('strong',{},s.summary||p.title)),icon('chevron')))));
  }
 }
 return cards;
}

function details(parent,plan){
 const dialog=h('dialog',{class:'gp-dialog','aria-labelledby':'gp-dialog-title'});
 parent.append(dialog);
 const close=()=>dialog.close();
 dialog.addEventListener('click',e=>{
  if(e.target!==dialog)return;
  const r=dialog.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close();
 });
 onLeave(()=>{if(dialog.open)close();});
 function show(id,back){
  const entry=plan.entries[id];
  const exit=btn('exit',close,icon('x'));
  exit.setAttribute('aria-label','Close details');
  const content=box('inside',sub('Support order'),(entry.supports??[]).map(key=>{
   const other=plan.entries[key];
   return btn('detail-link',()=>show(key,id),art(other.image),other.title,icon('chevron'));
  }));
  const items=[
   box('dialog-top',back?btn('return',()=>show(back),'← '+plan.entries[back].title):sub(plan.gameTitle),exit),
   box('identity',art(entry.image,entry.item?'item':'icon'),box('meta',sub(entry.role),h('h2',{id:'gp-dialog-title'},entry.title))),
   entry.body&&h('p',{},entry.body),entry.tip&&box('tip',entry.tip),
   entry.supports?.length?content:null,entry.links?.length?box('sources',links(entry.links)):null
  ];
  dialog.replaceChildren(...items.filter(Boolean));
  if(!dialog.open)dialog.showModal();
  dialog.scrollTop=0;
  exit.focus({preventScroll:true});
 }
 return show;
}

function calculator(block){
 const result=h('output',{'aria-live':'polite'},'—');
 const fields=['Min hit','Max hit','Attacks / sec'].map((name,i)=>{
  const input=h('input',{inputmode:'decimal',type:'text',placeholder:['10','20','1.5'][i],maxlength:8});
  return h('label',{},name,input);
 });
 const form=box('calc',fields);
 form.addEventListener('input',()=>{
  const raw=fields.map(f=>f.lastChild.value.trim().replace(',','.'));
  const [a,b,s]=raw.map(Number);
  const valid=raw.every(x=>/^\d+(\.\d+)?$/.test(x))&&a<=b&&b>0&&s>0;
  result.textContent=raw.includes('')?'—':valid?((a+b)*s/2).toFixed(1)+' '+block.unit:'Check values';
 });
 return box('card',heading(block.title),box('copy',block.description,form,result,sub(block.hint)));
}

function card(block,ctx){
 const {show,entries,read,save,key}=ctx;
 const action=block.action;
 const open=(style,id,...children)=>btn(style,()=>show(id),...children);
 const entry=id=>entries[id];
 const button=action&&open('text',action.id,action.label||entry(action.id).title,icon('chevron'));
 const head=heading(block.title,block.caption?sub(block.caption):links(block.links));
 function skill(id){
  const e=entry(id);
  return box('skill',open('skill-name',id,art(e.image),box('meta',h('strong',{},e.title),sub(block.roles?.[id]||e.role))),
   box('gems',(e.supports??[]).map(g=>open('gem',g,art(entry(g).image),entry(g).title))));
 }
 function row(id,i){
  const e=entry(id);
  const meta=box('meta',h('strong',{},e.title),sub(e.role));
  switch(block.kind){
   case 'items':return open('gear',id,art(e.image,'item'),meta,box('requirements',h('b',{},e.short),sub(e.requirements)),icon('chevron'));
   case 'pair':return open('piece',id,art(e.image,'item'),h('strong',{},e.title),sub(e.caption));
   case 'features':return open('feature',id,art(e.image),meta,icon('chevron'));
   case 'ranks':
    meta.append(h('p',{},e.body));
    return open('rank',id,h('span',{},fmt(i+1+(block.offset||0))),art(e.image),meta,icon('chevron'));
  }
 }
 switch(block.kind){
  case 'skills':
   return box('card',head,block.ids.map(skill),
    block.optional?.length?h('details',{},h('summary',{},block.optionalTitle||'Optional',icon('chevron')),block.optional.map(skill)):null,
    block.hint?box('hint',block.hint):null);
  case 'rotation':{
   const sequence=box('sequence');
   const chosen=block.options.findIndex(o=>o.label===read(key));
   const initial=Math.max(0,chosen);
   function paint(i){
    const option=block.options[i];
    sequence.replaceChildren(...option.steps.map(([id,note],j)=>open('step',id,h('span',{},fmt(j+1)),art(entry(id).image),
     box('meta',h('strong',{},entry(id).title),h('span',{},note)))));
   }
   paint(initial);
   const picker=segments(block.title,block.options.map(o=>o.label),initial,i=>{save(key,block.options[i].label);paint(i);});
   return box('card',heading(block.title,picker),sequence);
  }
  case 'pair':return box('card',head,box('pair',block.ids.map(row)),
   action?open('inline',action.id,art(entry(action.id).image),action.label||entry(action.id).title,icon('chevron')):null);
  case 'note':return box('note',sub(block.title),block.text.map(t=>h('p',{},t)),button,links(block.links));
  case 'damage':return calculator(block);
  case 'route':return routeMap(block,{...ctx,art,btn,box,heading,links,segments});
  default:return box('card',head,block.ids.map(row),button);
 }
}

function render(page,plan,part,me){
 const prefix=['gaming',me.username,plan.game,plan.id].join('.')+'.';
 const read=k=>{try{return localStorage.getItem(prefix+k);}catch{return null;}};
 const save=(k,v)=>{try{localStorage.setItem(prefix+k,v);}catch{/* Browser storage is optional. */}};
 const show=details(page,plan);
 const active=plan.sections.find(s=>s.id===part)??plan.sections[0];
 const stageKey=active.id+'.stage';
 let stage=Math.max(0,active.views.findIndex(v=>v.label===read(stageKey)));
 const content=box('content');
 let scope;
 onLeave(()=>scope?.abort());
 function paint(){
  scope?.abort();
  scope=new AbortController();
  const view=active.views[stage];
  const part=(blocks,column)=>box('stack',blocks.map((b,i)=>card(b,{
   show,entries:plan.entries,read,save,key:[active.id,column,i].join('.'),signal:scope.signal
  })));
  const main=part(view.main,'main');
  content.replaceChildren(view.aside?.length?box('split',main,part(view.aside,'aside')):main);
 }
 const tabs=h('nav',{class:'gp-tabs','aria-label':plan.title},plan.sections.map(s=>
  h('a',{href:url(plan)+'/'+s.id,'aria-current':s===active?'page':null},s.label)));
 const picker=active.views.length>1?segments(active.switchLabel||'Stage',active.views.map(v=>v.label),stage,i=>{
  if(i===stage)return;
  stage=i;
  save(stageKey,active.views[i].label);
  paint();
 }):null;
 if(plan.language)page.lang=plan.language;
 page.append(breadcrumbs(link(root,'Gaming'),link(root,'Plans'),link(root+'/'+plan.game,plan.gameTitle),plan.title),
  hero(plan,true),box('toolbar',tabs,picker),content,
  h('footer',{},sub([plan.gameTitle,plan.version].filter(Boolean).join(' · ')),sub(plan.credit),links(plan.links)));
 paint();
}

export function plans({me}){
 const css='/plugins/gaming/plans.css';
 if(!document.querySelector('link[href="'+css+'"]'))document.head.append(h('link',{rel:'stylesheet',href:css}));
 const page=h('section',{class:'gp','aria-busy':'true'},box('copy','Loading plans…'));
 const abort=new AbortController();
 const [,game,id,part]=location.hash.split('/');
 onLeave(()=>abort.abort());
 fetch('/api/gaming/plans',{signal:abort.signal,cache:'no-store'}).then(async response=>{
  if(!response.ok)throw Error('catalog');
  const {plans}=await response.json();
  if(abort.signal.aborted)return;
  page.replaceChildren();
  const plan=plans.find(p=>p.game===game&&p.id===id);
  if(plan)render(page,plan,part,me);
  else page.append(...library(plans,game));
 }).catch(()=>{
  if(!abort.signal.aborted)page.replaceChildren(box('card',heading('Plans unavailable'),box('copy','Check the Gaming catalog and reload this page.')));
 }).finally(()=>page.removeAttribute('aria-busy'));
 return page;
}
