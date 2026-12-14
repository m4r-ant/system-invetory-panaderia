// The public demo may seed only its isolated Render service and private database.
export function canSeedDemo(env){
 if(env.NODE_ENV!=='production')return true;
 if(env.DEMO_MODE!=='render-preview'||env.RENDER!=='true'||env.RENDER_SERVICE_NAME!=='panaderia-universal-demo'||env.RENDER_GIT_BRANCH!=='demo/panaderia-universal')return false;
 try{
  const url=new URL(env.DATABASE_URL??'');
  return ['postgres:','postgresql:'].includes(url.protocol)
   &&url.hostname==='dpg-dcg4qk8n74is73b80fb0-a'
   &&url.pathname==='/panaderia_universal_demo_db'
   &&(url.port===''||url.port==='5432')
   &&url.search===''&&url.hash==='';
 }catch{return false;}
}
