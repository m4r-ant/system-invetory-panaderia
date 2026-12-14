// Explicit origins only. Never infer trust from Host or forwarded headers.
function parseOrigin(value){
 if(typeof value!=='string'||!value.trim())return null;
 try{const url=new URL(value.trim());if(!['http:','https:'].includes(url.protocol)||url.username||url.password||url.pathname!=='/'||url.search||url.hash||value.includes('*'))return null;return url.origin;}catch{return null;}
}
export function allowedOrigins(env){
 const primary=parseOrigin(env.APP_ORIGIN);
 if(env.NODE_ENV==='production')return primary?.startsWith('https://')?[primary]:[];
 if(env.NODE_ENV!=='development')return primary?[primary]:[];
 const extra=(env.APP_DEV_ORIGINS??'').split(',').map(parseOrigin).filter(Boolean);
 return [...new Set(['http://localhost:3000','http://127.0.0.1:3000',...(primary?[primary]:[]),...extra])];
}
export function isAllowedOrigin(origin,env){return typeof origin==='string'&&allowedOrigins(env).includes(origin);}
