import {allowedOrigins} from './lib/origins.mjs';
export default (phase)=>{
 if(phase!=='phase-development-server')return {};
 return {allowedDevOrigins:[...new Set(allowedOrigins({...process.env,NODE_ENV:'development'}).map(origin=>new URL(origin).hostname))]};
};
