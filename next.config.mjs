import {allowedOrigins} from './lib/origins.mjs';
// Private operational app: no need for streamed SEO metadata.
// Blocking metadata avoids the streaming wrapper implicated in hydration mismatch reports.
// This is a targeted mitigation; verify with a real browser. API origin checks remain intact.
export default (phase)=>{
 const config={htmlLimitedBots:/.*/};
 if(phase!=='phase-development-server')return config;
 const lan=[...new Set(allowedOrigins({...process.env,NODE_ENV:'development'}).map(origin=>new URL(origin).hostname))].filter(host=>!['localhost','127.0.0.1','[::1]'].includes(host));
 return lan.length?{...config,allowedDevOrigins:lan}:config;
};
