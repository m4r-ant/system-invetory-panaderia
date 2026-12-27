import {createHash} from 'node:crypto';
import {readFile,readdir} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import pg from 'pg';
import {adminUrl,refreshAppGrants} from './app-role.mjs';

const migrationDirectory=new URL('../db/',import.meta.url);

async function readMigrations(){
 const migrations=new Map();
 for(const name of await readdir(migrationDirectory)){
  if(!name.endsWith('.sql'))continue;
  const format=/^(\d{3,9})_[a-z0-9_]+\.sql$/.exec(name);
  if(!format)throw Error('Nombre de migración inválido: '+name);
  const version=Number(format[1]);
  if(version===0||migrations.has(version))throw Error('Versión de migración inválida o duplicada: '+name);
  const sql=(await readFile(new URL(name,migrationDirectory),'utf8')).replace(/^\uFEFF/,'').replace(/\r\n/g,'\n');
  if(!sql.trim())throw Error('Migración vacía: '+name);
  const checksum=createHash('sha256').update(sql).digest('hex');
  migrations.set(version,{version,name,sql,checksum});
 }
 if(!migrations.has(1))throw Error('Falta la migración inicial 001.');
 return [...migrations.values()].sort((a,b)=>a.version-b.version);
}

export async function migrate(pool){
 const migrations=await readMigrations();
 const db=await pool.connect();
 try{
  await db.query('BEGIN ISOLATION LEVEL READ COMMITTED');
  await db.query("SELECT pg_advisory_xact_lock(hashtext('universal-panaderia:migrations'), 0)");
  await db.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
   version integer PRIMARY KEY,
   name text NOT NULL,
   checksum text NOT NULL,
   applied_at timestamptz NOT NULL DEFAULT clock_timestamp()
  )`);

  const {rows}=await db.query('SELECT version,name,checksum FROM schema_migrations ORDER BY version');
  const lastVersion=rows.at(-1)?.version??0;
  for(const [index,entry] of rows.entries()){
   const migration=migrations[index];
   if(migration?.version!==entry.version||migration.name!==entry.name||migration.checksum!==entry.checksum){
    throw Error('El historial de migraciones no coincide con el código: '+entry.name);
   }
  }

  const applied=[];
  for(const migration of migrations){
   if(migration.version<=lastVersion)continue;
   try{
    await db.query(migration.sql);
    await db.query('INSERT INTO schema_migrations(version,name,checksum) VALUES($1,$2,$3)',
     [migration.version,migration.name,migration.checksum]);
   }catch(error){
    throw Error('Falló '+migration.name+': '+error.message,{cause:error});
   }
   applied.push(migration.name);
  }
  await db.query('COMMIT');
  return applied;
 }catch(error){
  await db.query('ROLLBACK');
  throw error;
 }finally{
  db.release();
 }
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const connectionString=adminUrl(process.env);
 if(!connectionString)throw Error('Configura DATABASE_URL antes de ejecutar las migraciones.');
 const pool=new pg.Pool({connectionString});
 try{
  const applied=await migrate(pool);
  await refreshAppGrants(pool,process.env);
  console.log(applied.length?'Migraciones aplicadas: '+applied.join(', '):'No hay migraciones pendientes.');
 }catch(error){
  console.error(error.message);
  process.exitCode=1;
 }finally{
  await pool.end();
 }
}
