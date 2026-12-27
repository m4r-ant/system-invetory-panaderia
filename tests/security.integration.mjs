import assert from 'node:assert/strict';
import {execFile,spawn} from 'node:child_process';
import {createHmac,randomBytes} from 'node:crypto';
import {once} from 'node:events';
import {mkdtemp,readdir,realpath,rm} from 'node:fs/promises';
import {createServer} from 'node:net';
import {tmpdir} from 'node:os';
import {basename,dirname,join} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {promisify} from 'node:util';
import pg from 'pg';
import {adminUrl} from '../scripts/app-role.mjs';

const exec=promisify(execFile);
if(!process.env.DATABASE_URL)throw Error('Configura DATABASE_URL para el servidor PostgreSQL local.');
const source=new URL(adminUrl(process.env));
if(!['postgres:','postgresql:'].includes(source.protocol)||!['127.0.0.1','localhost','[::1]'].includes(source.hostname)){
 throw Error('Usa un servidor PostgreSQL local para las pruebas de seguridad.');
}
const admin=new pg.Client({connectionString:source.href,connectionTimeoutMillis:5000});
const id=randomBytes(8).toString('hex');
const origin='https://inventario.example.test';
const password=randomBytes(24).toString('hex');
const secret='GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
const scratch=await realpath(tmpdir());
const temp=await mkdtemp(join(scratch,'universal-security-'));
const databases=[];
let server;

async function database(suffix){
 const name='universal_security_'+id+'_'+suffix;
 await admin.query('CREATE DATABASE '+name+' TEMPLATE template0');
 databases.push(name);
 const url=new URL(source);
 url.pathname='/'+name;
 return url;
}

function currentOtp(){
 const counter=Buffer.alloc(8);
 counter.writeBigUInt64BE(BigInt(Math.floor(Date.now()/30_000)));
 const hash=createHmac('sha1',Buffer.from('12345678901234567890')).update(counter).digest();
 return String((hash.readUInt32BE(hash.at(-1)&15)&0x7fffffff)%1_000_000).padStart(6,'0');
}

async function waitForLogin(base){
 for(let i=0;i<40;i++){
  if(server.exitCode!==null)break;
  const response=await fetch(base+'/login').catch(()=>null);
  if(response?.ok)return response;
  await delay(500);
 }
 throw Error('El build de producción no respondió. Ejecuta npm run build antes de la prueba.');
}

try{
 await admin.connect();
 const testDb=await database('source');
 const env={...process.env,DATABASE_URL:testDb.href,DATABASE_ADMIN_URL:'',NEXT_TELEMETRY_DISABLED:'1'};
 await exec(process.execPath,['scripts/seed.mjs'],{env:{...env,NODE_ENV:'development',DEMO_PASSWORD:password}});
 const socket=createServer();
 await new Promise((resolve,reject)=>socket.once('error',reject).listen(0,'127.0.0.1',resolve));
 const port=socket.address().port;
 await new Promise(resolve=>socket.close(resolve));
 const base='http://127.0.0.1:'+port;
 server=spawn(process.execPath,['node_modules/next/dist/bin/next','start','--hostname','127.0.0.1','--port',String(port)],{
  env:{...env,NODE_ENV:'production',APP_ORIGIN:origin,OWNER_MFA_SECRETS:JSON.stringify({dueno:secret})},
  stdio:'ignore',windowsHide:true,
 });
 const page=await waitForLogin(base);
 assert.match(page.headers.get('strict-transport-security')??'',/max-age=31536000/);
 assert.match(page.headers.get('content-security-policy')??'',/frame-ancestors 'none'/);

 const post=(path,body,cookie)=>fetch(base+'/api/v1/'+path,{
  method:'POST',headers:{origin,'content-type':'application/json',...(cookie?{cookie}:{})},body:JSON.stringify(body),
 });
 const login=otp=>post('auth/login',{username:'dueno',password,otp});
 const challenge=await login();
 assert.equal(challenge.status,401);
 assert.equal((await challenge.json()).code,'MFA_REQUIRED');
 assert.equal(challenge.headers.get('set-cookie'),null);
 const rejected=await login('invalid');
 assert.equal(rejected.status,401);
 assert.equal((await rejected.json()).code,'MFA_INVALID');
 const otp=currentOtp();
 const results=await Promise.all([login(otp),login(otp)]);
 assert.deepEqual(results.map(result=>result.status).sort(),[200,401]);
 const cookie=results.find(result=>result.ok).headers.get('set-cookie');
 assert.match(cookie??'',/;\s*Secure/i);
 assert.match(cookie??'',/;\s*HttpOnly/i);
 const sessionCookie=cookie.split(';',1)[0];
 const me=()=>fetch(base+'/api/v1/me',{headers:{cookie:sessionCookie}});
 assert.equal((await me()).status,200);
 assert.equal((await post('auth/logout',{},sessionCookie)).status,200);
 assert.equal((await me()).status,401);
 console.log('MFA, reutilización concurrente, cierre de sesión y encabezados verificados.');

 const identity=join(temp,'identity.txt');
 await exec('age-keygen',['-o',identity]);
 const {stdout}=await exec('age-keygen',['-y',identity]);
 await exec(process.execPath,['scripts/backup.mjs'],{env:{...env,BACKUP_DIR:temp,BACKUP_AGE_RECIPIENT:stdout.trim()}});
 const archives=(await readdir(temp)).filter(name=>name.endsWith('.dump.age'));
 assert.equal(archives.length,1);
 const dump=join(temp,'recovery.dump');
 await exec('age',['--decrypt','-i',identity,'-o',dump,join(temp,archives[0])]);
 const restored=await database('restore');
 const verification=new pg.Client({connectionString:restored.href});
 const backupPassword=decodeURIComponent(restored.password);
 restored.password='';
 await exec('pg_restore',['--no-password','--dbname',restored.href,'--single-transaction','--no-owner','--no-privileges',dump],{env:{...process.env,PGPASSWORD:backupPassword}});
 try{
  await verification.connect();
  const {rows:[row]}=await verification.query(`SELECT
   (SELECT count(*)::int FROM products) AS products,
   (SELECT count(*)::int FROM schema_migrations WHERE version=2) AS migration,
   (SELECT owner_mfa_last_step FROM users WHERE username='dueno') AS mfa_step`);
  assert.ok(row.products>0);
  assert.equal(row.migration,1);
  assert.ok(row.mfa_step);
 }finally{await verification.end();}
 console.log('Respaldo cifrado y restauración verificados en una segunda base de prueba.');
}finally{
 try{
  if(server&&server.exitCode===null&&server.signalCode===null){
   const closed=once(server,'close');
   server.kill();
   await closed;
  }
  for(const name of databases)await admin.query('DROP DATABASE '+name+' WITH (FORCE)');
 }finally{
  await admin.end();
  const resolved=await realpath(temp);
  if(dirname(resolved)===scratch&&basename(resolved).startsWith('universal-security-')){
   await rm(resolved,{recursive:true});
  }
 }
}
