import {spawn} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {once} from 'node:events';
import {mkdtemp,realpath,rename,rm,rmdir} from 'node:fs/promises';
import {isAbsolute,join,relative,sep} from 'node:path';
import {pipeline} from 'node:stream/promises';
import {fileURLToPath} from 'node:url';
import {adminUrl} from './app-role.mjs';

async function completed(child,program){
 const [code,signal]=await once(child,'close');
 if(code!==0)throw Error(program+' falló ('+(signal??code)+').');
}

async function backup(){
 const {DATABASE_URL,DATABASE_ADMIN_URL,BACKUP_DIR,BACKUP_AGE_RECIPIENT,OWNER_MFA_SECRETS,DEMO_PASSWORD,...childEnv}=process.env;
 if(!DATABASE_URL)throw Error('Configura DATABASE_URL.');
 if(!BACKUP_DIR||!isAbsolute(BACKUP_DIR))throw Error('Configura BACKUP_DIR con una ruta absoluta existente.');
 if(!/^age1[0-9a-z]{58}$/.test(BACKUP_AGE_RECIPIENT??''))throw Error('Configura BACKUP_AGE_RECIPIENT con una clave pública age X25519.');
 const destination=await realpath(BACKUP_DIR);
 const project=await realpath(fileURLToPath(new URL('../',import.meta.url)));
 const inside=relative(project,destination);
 if(!inside||(!isAbsolute(inside)&&inside!=='..'&&!inside.startsWith('..'+sep)))throw Error('Usa un destino fuera del repositorio.');
 const database=new URL(adminUrl(process.env));
 if(!['postgresql:','postgres:'].includes(database.protocol)||database.searchParams.has('password'))throw Error('Usa una URL PostgreSQL con la contraseña en el componente de credenciales.');
 const password=decodeURIComponent(database.password);
 database.password='';
 const name=new Date().toISOString().replace(/[:.]/g,'-')+'-'+randomUUID()+'.dump.age';
 const temporary=await mkdtemp(join(destination,'.universal-'));
 const partial=join(temporary,name);
 try{
  const dump=spawn('pg_dump',['--format=custom','--no-owner','--no-privileges','--no-password','--dbname',database.href],{
   env:{...childEnv,...(password?{PGPASSWORD:password}:{})},stdio:['ignore','pipe','inherit'],
  });
  const encrypt=spawn('age',['--encrypt','-r',BACKUP_AGE_RECIPIENT,'-o',partial],{env:childEnv,stdio:['pipe','ignore','inherit']});
  const tasks=[completed(dump,'pg_dump'),completed(encrypt,'age'),pipeline(dump.stdout,encrypt.stdin)];
  try{await Promise.all(tasks);}
  catch(error){dump.kill();encrypt.kill();await Promise.allSettled(tasks);throw error;}
  await rename(partial,join(destination,name));
  console.log('Respaldo cifrado creado: '+name);
 }finally{
  await rm(partial,{force:true});
  await rmdir(temporary);
 }
}

backup().catch(error=>{
 console.error(error.message);
 process.exitCode=1;
});
