import {allowedOrigins} from './lib/origins.mjs';
const headers=async()=>[{
 source:'/:path*',
 headers:[
  {key:'Strict-Transport-Security',value:'max-age=31536000'},
  {key:'X-Content-Type-Options',value:'nosniff'},
  {key:'X-Frame-Options',value:'DENY'},
  {key:'Referrer-Policy',value:'strict-origin-when-cross-origin'},
  {key:'Content-Security-Policy',value:"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'"},
 ],
}];
// Private operational app: no need for streamed SEO metadata.
// Blocking metadata avoids the streaming wrapper implicated in hydration mismatch reports.
// This is a targeted mitigation; verify with a real browser. API origin checks remain intact.
export default (phase)=>{
 const config={htmlLimitedBots:/.*/};
 if(phase!=='phase-development-server')return {...config,headers,poweredByHeader:false};
 const lan=[...new Set(allowedOrigins({...process.env,NODE_ENV:'development'}).map(origin=>new URL(origin).hostname))].filter(host=>!['localhost','127.0.0.1','[::1]'].includes(host));
 return lan.length?{...config,allowedDevOrigins:lan}:config;
};
