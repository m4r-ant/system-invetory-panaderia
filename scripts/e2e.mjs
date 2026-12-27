import {spawn} from 'node:child_process';
import {randomBytes} from 'node:crypto';
import {cp,mkdtemp,realpath,rm,symlink,unlink} from 'node:fs/promises';
import {createServer} from 'node:net';
import {tmpdir} from 'node:os';
import {basename,dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import pg from 'pg';
import {adminUrl} from './app-role.mjs';

function run(path,args,env){
 return new Promise((resolve,reject)=>{
  const child=spawn(process.execPath,[path,...args],{env,stdio:'inherit',windowsHide:true});
  child.once('error',reject);
  child.once('close',code=>code===0?resolve():reject(Error(basename(path)+' terminó con código '+code)));
 });
}

function freePort(){
 return new Promise((resolve,reject)=>{
  const server=createServer();
  server.once('error',reject);
  server.listen(0,'127.0.0.1',()=>{
   const {port}=server.address();
   server.close(error=>error?reject(error):resolve(port));
  });
 });
}

const root=fileURLToPath(new URL('../',import.meta.url));
const playwright=join(root,'node_modules','@playwright','test','cli.js');
const source=adminUrl(process.env);
if(!source)throw Error('Configura DATABASE_URL para el servidor local de PostgreSQL.');
const database=new URL(source);
if(!['postgres:','postgresql:'].includes(database.protocol)||!['127.0.0.1','localhost','[::1]'].includes(database.hostname)){
 throw Error('Las pruebas de navegador requieren el servidor local de PostgreSQL.');
}
const databaseName='universal_e2e_'+randomBytes(6).toString('hex');
// The app under test connects with the same limited permissions as the real one.
const appRole=databaseName+'_app',appPassword=randomBytes(24).toString('hex');
const admin=new pg.Client({connectionString:source});
const temp=await realpath(tmpdir());
const directory=await mkdtemp(join(temp,'universal-e2e-'));
let createdDatabase=false,createdRole=false,linkedModules=false,passed=false;

try{
 const modules=await realpath(join(root,'node_modules'));
 await realpath(playwright);
 await admin.connect();
 await admin.query('CREATE DATABASE '+databaseName+' TEMPLATE template0');
 createdDatabase=true;
 database.pathname='/'+databaseName;
 await admin.query('CREATE ROLE '+appRole+" LOGIN PASSWORD '"+appPassword+"'");
 createdRole=true;
 const appDatabase=new URL(database);
 appDatabase.username=appRole;appDatabase.password=appPassword;
 const password=randomBytes(24).toString('hex');
 const env={
  ...process.env,DATABASE_URL:appDatabase.href,DATABASE_ADMIN_URL:database.href,APP_ORIGIN:'http://127.0.0.1:'+await freePort(),
  // .env.local may have real sending on. Tests must never use it.
  MAIL_ENABLED:'false',GMAIL_DRAFTS_ENABLED:'false',
  APP_DEV_ORIGINS:'',NODE_ENV:'development',NEXT_TELEMETRY_DISABLED:'1',DEMO_PASSWORD:password,
  BAKERY_E2E_PASSWORD:password,BAKERY_E2E_DIRECTORY:directory,
  // tests/e2e/google.spec.mjs plays Google on this port. Only that spec creates the owner with a second factor.
  GOOGLE_LOGIN_CLIENT_ID:'e2e',GOOGLE_LOGIN_CLIENT_SECRET:password,GOOGLE_LOGIN_TEST_ORIGIN:'http://127.0.0.1:'+await freePort(),
  OWNER_MFA_SECRETS:JSON.stringify({dueno2fa:'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ'})
 };
 for(const item of ['app','components','lib','package.json','tsconfig.json','next.config.mjs']){
  await cp(join(root,item),join(directory,item),{recursive:true});
 }
 await symlink(modules,join(directory,'node_modules'),'junction');
 linkedModules=true;
 await run(join(root,'scripts','seed.mjs'),[],env);
 await run(playwright,['test','--config',join(root,'playwright.config.mjs'),...process.argv.slice(2)],env);
 passed=true;
}catch(error){
 process.exitCode=1;
 console.error(error.code==='ENOENT'?'Instala las dependencias del proyecto y Chromium para Playwright.':error.message);
 if(linkedModules)console.error('Resultados de la prueba:',join(directory,'test-results'));
}finally{
 try{
  if(createdDatabase)await admin.query('DROP DATABASE '+databaseName+' WITH (FORCE)');
  if(createdRole)await admin.query('DROP ROLE '+appRole);
 }finally{
  await admin.end();
  if(linkedModules)await unlink(join(directory,'node_modules'));
  if((passed||!linkedModules)&&dirname(directory)===temp&&basename(directory).startsWith('universal-e2e-')){
   await rm(directory,{recursive:true});
  }
 }
}
