import {el as h} from '/views.js';

function svg(tag,attrs,...children){
 const el=document.createElementNS('http://www.w3.org/2000/svg',tag);
 for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);
 el.append(...children);
 return el;
}

// Panels can overlap at a branch. Point numbers always refer to the whole route.
export function routeMap(block,{box,btn,art,segments,heading,links,read,save,key,signal}){
 const {points,panels,initial=1}=block;
 const last=points.length-1;
 const remembered=Number(read(key));
 let current=Number.isInteger(remembered)&&remembered>0&&remembered<=last?remembered:initial;
 let panelIndex=panels.findIndex(p=>p.ids.includes(current));
 const drawing=box('map'),details=box('point'),marks=box('marks');
 const counter=h('output',{'aria-live':'polite'});
 const range=h('input',{type:'range',min:1,max:last,value:current,'aria-label':'Point on route'});
 const prev=btn('turn',()=>select(current-1),'−'),next=btn('turn',()=>select(current+1),'+');
 prev.setAttribute('aria-label','Previous point');
 next.setAttribute('aria-label','Next point');
 const picker=segments('Map section',panels.map(p=>p.label),panelIndex,i=>{
  if(i===panelIndex)return;
  const previous=panels[panelIndex].ids;
  panelIndex=i;
  const ids=panels[i].ids.filter(n=>n>0);
  select(ids.find(n=>!previous.includes(n))??ids[0]);
 });
 function draw(){
  const panel=panels[panelIndex];
  const layout=drawing.clientWidth<480&&panel.narrow?panel.narrow:panel.wide;
  const pos=new Map(panel.ids.map((id,i)=>[id,layout[i]]));
  const bounds=[0,1].map(axis=>layout.map(p=>p[axis]));
  const [x,y]=bounds.map(v=>Math.min(...v)-24);
  const [w,height]=bounds.map(v=>Math.max(...v)-Math.min(...v)+48);
  const map=svg('svg',{viewBox:[x,y,w,height].join(' '),'aria-label':block.title+'. Use the slider or buttons below to select a point.',role:'img'});
  for(const [i,[x,y]] of pos){
   const parent=pos.get(points[i].from);
   if(parent)map.append(svg('line',{x1:parent[0],y1:parent[1],x2:x,y2:y,class:i<=current?'gp-lit':'gp-unlit'}));
  }
  for(const [i,[x,y]] of pos){
   const flags=[i<=current?'gp-taken':'',i===current?'gp-selected':'',points[i].major?'gp-major':''];
   const g=svg('g',{class:flags.join(' '),transform:'translate('+x+' '+y+')'});
   g.append(svg('title',{},i+' · '+points[i].title),svg('circle',{r:points[i].major?15:12}),
    svg('text',{x:0,y:4,'text-anchor':'middle'},i?String(i):block.start||'S'));
   if(i)g.addEventListener('click',()=>select(i));
   map.append(g);
  }
  drawing.replaceChildren(map);
 }
 function select(i){
  if(i<1||i>last)return;
  current=i;
  save(key,i);
  if(!panels[panelIndex].ids.includes(i))panelIndex=panels.findIndex(p=>p.ids.includes(i));
  for(const [j,b] of [...picker.children].entries())b.setAttribute('aria-pressed',String(j===panelIndex));
  const p=points[i];
  details.replaceChildren(box('identity',art(p.image),box('meta',h('small',{},'From '+(p.from?'point '+p.from:points[0].title)),h('h3',{},p.title))),
   ...(p.stats??[]).map(t=>h('p',{},t)),...(p.note?[h('small',{},p.note)]:[]),...links(p.links));
  for(const b of marks.children)b.setAttribute('aria-pressed',String(Number(b.dataset.point)===i));
  range.value=i;
  counter.textContent=i+' / '+last;
  prev.disabled=i===1;
  next.disabled=i===last;
  draw();
 }
 for(const [i,point] of points.entries()){
  if(!i||!point.major)continue;
  const b=btn('mark',()=>select(i),art(point.image),point.title,h('span',{},i));
  b.dataset.point=i;
  marks.append(b);
 }
 range.addEventListener('input',()=>select(Number(range.value)));
 let width;
 const observer=new ResizeObserver(([entry])=>{
  if(width!==entry.contentRect.width){width=entry.contentRect.width;draw();}
 });
 observer.observe(drawing);
 signal.addEventListener('abort',()=>observer.disconnect(),{once:true});
 const main=box('card',heading(block.title,panels.length>1?picker:null),drawing,box('controls',prev,range,next,counter),details,block.hint?box('hint',block.hint):null);
 select(current);
 if(!marks.children.length)return main;
 return box('split',main,box('card',heading(block.asideTitle||'Milestones',links(block.links)),marks));
}
