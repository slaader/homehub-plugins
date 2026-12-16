import {catalog,readAsset} from './catalog.mjs';

export default {
 id:'gaming',title:'Gaming plans',
 assets:['plans.js','plans.css','route.js'],
 nav:[{group:'Gaming',label:'Plans',hash:'gaming',view:'plans.js#plans',icon:'flag',order:46}],
 setup:hub=>({dir:hub.pluginData('gaming')}),
 routes:[
  {method:'GET',path:'/api/gaming/plans',async handler({json,state,error}){
   let data;
   try{({data}=await catalog(state.dir));}
   catch{return error(503,'PLANS_UNAVAILABLE','Cannot load the gaming catalog.');}
   json(200,data);
  }},
  {method:'GET',match:/^\/api\/gaming\/files\/([a-f0-9]{64})$/,async handler({params,res,state,error}){
   let asset;
   try{
    const {files}=await catalog(state.dir);
    asset=await readAsset(state.dir,files,params[1]);
   }catch{return error(503,'ASSET_UNAVAILABLE','Cannot load the plan file.');}
   if(!asset)return error(404,'UNKNOWN_FILE','Unknown plan file.');
   const {bytes,name}=asset;
   res.writeHead(200,{
    'Content-Type':name?'application/octet-stream':'image/webp',
    'Content-Length':bytes.length,
    'X-Content-Type-Options':'nosniff',
    'Cache-Control':'private, no-store',
    ...(name?{'Content-Disposition':'attachment; filename="'+name+'"'}:{})
   });
   res.end(bytes);
  }}
 ]
};
