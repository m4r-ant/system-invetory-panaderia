import {randomBytes} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import pg from 'pg';

const roleName='universal_app';
const localHosts=['127.0.0.1','localhost','[::1]'];
// Rows of these tables are temporary. Everything else is kept.
const deletable=['sessions','login_attempts','test_mail'];
// History that the app adds to and reads, but never rewrites.
const appendOnly=['audit_events','inventory_movements','movement_lines','sale_lines','sale_order_lines','stock_counts','cash_session_leftovers'];

// Scripts that change the structure use DATABASE_ADMIN_URL. Without it they use the app's own connection.
export function adminUrl(env){
 const app=env.DATABASE_URL,admin=env.DATABASE_ADMIN_URL;
 if(!admin)return app;
 const a=new URL(admin),b=new URL(app??'');
 if(a.hostname!==b.hostname||(a.port||'5432')!==(b.port||'5432')||a.pathname!==b.pathname)throw Error('DATABASE_ADMIN_URL y DATABASE_URL deben apuntar a la misma base.');
 return admin;
}

export async function grantAppRole(db,role){
 const name=pg.escapeIdentifier(role);
 const {rows}=await db.query("SELECT tablename FROM pg_tables WHERE schemaname='public'");
 const present=new Set(rows.map(r=>r.tablename));
 const list=tables=>tables.filter(t=>present.has(t)).map(t=>'public.'+pg.escapeIdentifier(t)).join(',');
 const sql=['REVOKE ALL ON ALL TABLES IN SCHEMA public FROM '+name,'GRANT USAGE ON SCHEMA public TO '+name,'GRANT SELECT,INSERT,UPDATE ON ALL TABLES IN SCHEMA public TO '+name];
 if(list(appendOnly))sql.push('REVOKE UPDATE ON '+list(appendOnly)+' FROM '+name);
 if(list(deletable))sql.push('GRANT DELETE ON '+list(deletable)+' TO '+name);
 if(present.has('schema_migrations'))sql.push('REVOKE ALL ON public.schema_migrations FROM '+name);
 // One statement string runs as a single transaction.
 await db.query(sql.join(';'));
}
// New tables need permissions too, so this runs after every migration.
export async function refreshAppGrants(db,env){
 if(!env.DATABASE_ADMIN_URL)return;
 const role=decodeURIComponent(new URL(env.DATABASE_URL).username);
 if(role!==decodeURIComponent(new URL(env.DATABASE_ADMIN_URL).username))await grantAppRole(db,role);
}

async function setup(){
 const source=process.env.DATABASE_URL;
 if(!source)throw Error('Configura DATABASE_URL en .env.local.');
 const admin=adminUrl(process.env);
 const db=new pg.Client({connectionString:admin});
 await db.connect();
 try{
  if(process.env.DATABASE_ADMIN_URL){await refreshAppGrants(db,process.env);console.log('Permisos de la app actualizados.');return;}
  const url=new URL(source);
  if(!localHosts.includes(url.hostname))throw Error('Este comando prepara solo una base local.');
  const file=new URL('../.env.local',import.meta.url),text=await readFile(file,'utf8');
  if((text.match(/^DATABASE_URL=/gm)??[]).length!==1)throw Error('.env.local debe tener una sola línea DATABASE_URL.');
  if((await db.query('SELECT 1 FROM pg_roles WHERE rolname=$1',[roleName])).rowCount)throw Error('El usuario '+roleName+' ya existe. No se cambió nada.');
  const password=randomBytes(24).toString('hex');
  await db.query('BEGIN');
  try{
   await db.query('CREATE ROLE '+roleName+" LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD '"+password+"'");
   await grantAppRole(db,roleName);
   await db.query('COMMIT');
  }catch(error){await db.query('ROLLBACK');throw error;}
  url.username=roleName;url.password=password;
  const check=new pg.Client({connectionString:url.href});
  await check.connect();
  try{await check.query('SELECT 1 FROM products LIMIT 1');}finally{await check.end();}
  // Next.js does not load this file, so the running app never sees the administrator password.
  await writeFile(new URL('../.env.admin.local',import.meta.url),'# Solo para migraciones, respaldos y pruebas. La app no lo usa.\nDATABASE_ADMIN_URL='+source+'\n',{flag:'wx'});
  await writeFile(file,text.replace(/^DATABASE_URL=.*$/m,()=>'DATABASE_URL='+url.href));
  console.log('Listo: la app usa '+roleName+'. Reinicia npm run dev para aplicar el cambio.');
 }finally{await db.end();}
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 setup().catch(error=>{console.error(error.message);process.exitCode=1;});
}
