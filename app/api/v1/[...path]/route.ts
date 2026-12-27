import {NextRequest,NextResponse,after} from 'next/server';
import {db} from '@/lib/db';
import {accountEmails,confirmMyEmail,finishRecovery,myEmail,sendMyCode,setEmail,startRecovery} from '@/lib/account-email';
import {allowedOrigins,isAllowedOrigin} from '@/lib/origins.mjs';
import {accountName,clearAttempts,session,login,logout,home,startSession,tooManyAttempts} from '@/lib/auth';
import {clearPendingGoogle,pendingGoogle} from '@/lib/google-login';
import {DomainError,fail,assert,atomic,inventory,sell,reverseSale,plan,reportProduction,isOwner,production,validDate} from '@/lib/operations';
import {addDays,localDate} from '@/lib/rules.mjs';
import {productionAreas} from '@/lib/production-view.mjs';
import {announcementLimits} from '@/lib/announcement-mail';
import {exportAnnouncementDraft} from '@/lib/announcement-gmail';
import {gmailDraftSettings} from '@/lib/gmail-drafts.mjs';
import {openCash,closeCash,addCashEvent,voidCashEvent,createOrder,chargeOrder,cancelOrder,markNoticesSeen,currentCash,cashSessions} from '@/lib/cash';
import {approveSuggestions,dismissLow,leftoverBatches,productionRecords,receiveDelivery,suggestions,useLeftovers,warnLow} from '@/lib/production';
import {createProduct,saveCategory,changeCategory,changeCode,changePrice,countStock,createUser,setHelperArea,setUserStatus,changeProductionAreas,correctSalePayment} from '@/lib/admin';
export const runtime='nodejs';
export const dynamic='force-dynamic';
type Context={params:Promise<{path:string[]}>};
const json=(x:unknown,status=200)=>NextResponse.json(x,{status,headers:{'Cache-Control':'no-store'}});
function error(e:unknown){if(e instanceof DomainError)return json({code:e.code,message:e.message},e.status);console.error('API operation failed',e instanceof Error?e.name:'Unknown');return json({code:'INTERNAL',message:'No se pudo completar. Verifica la conexión.'},500);}
function origin(req:NextRequest){if(!allowedOrigins(process.env).length)fail(500,'CONFIG','APP_ORIGIN debe configurarse con un origen válido.');if(!isAllowedOrigin(req.headers.get('origin'),process.env))fail(403,'ORIGIN','Origen no autorizado.');}
function mfaAnswer(result:'mfa_required'|'mfa_invalid'|'mfa_unconfigured'){
 if(result==='mfa_required')return json({code:'MFA_REQUIRED',message:'Ingresa el código de tu aplicación de autenticación.'},401);
 if(result==='mfa_invalid')return json({code:'MFA_INVALID',message:'El código no es válido o ya fue usado. Usa el siguiente código.'},401);
 return json({message:'Falta configurar el segundo factor de esta cuenta. Contacta al responsable del sistema.'},403);
}
export async function POST(req:NextRequest,ctx:Context){
 try{
  origin(req);const path=(await ctx.params).path.join('/');
  if(Number(req.headers.get('content-length')??0)>65536)fail(413,'TOO_LARGE','Solicitud demasiado grande.');
  const raw=await req.text();if(raw.length>65536)fail(413,'TOO_LARGE','Solicitud demasiado grande.');
  let b:any;try{b=JSON.parse(raw||'{}');}catch{fail(400,'INVALID','JSON inválido.');}
  assert(b&&typeof b==='object'&&!Array.isArray(b),'Solicitud inválida.');
  if(path==='auth/login'){
   assert(typeof b.username==='string'&&b.username.length<=254&&typeof b.password==='string'&&b.password.length<=200,'Credenciales inválidas.');
   const username=await accountName(b.username);
   if(await tooManyAttempts(username))fail(429,'RATE_LIMIT','Demasiados intentos. Intenta nuevamente más tarde.');
   const u=await login(username,b.password,b.otp);
   if(!u)return json({message:'El usuario, el correo o la contraseña no son correctos.'},401);
   if(typeof u==='string')return mfaAnswer(u);
   await clearAttempts(username);
   return json({user:u,home:home(u.role)});
  }
  if(path==='auth/google/code'){
   const account=await pendingGoogle();
   if(!account)return json({code:'GOOGLE_EXPIRED',message:'Pasó mucho tiempo. Vuelve a ingresar con Google.'},401);
   if(await tooManyAttempts(account.username))fail(429,'RATE_LIMIT','Demasiados intentos. Intenta nuevamente más tarde.');
   const u=await startSession(account,b.otp);
   if(typeof u==='string')return mfaAnswer(u);
   await clearAttempts(account.username);
   await clearPendingGoogle();
   return json({user:u,home:home(u.role)});
  }
  if(path==='auth/recover'||path==='auth/recover/confirm'){
   assert(typeof b.username==='string'&&b.username.trim()&&b.username.length<=254,'Escribe tu usuario o correo.');
   const typed=b.username;
   if(path==='auth/recover/confirm')return json(await finishRecovery(await accountName(typed),b));
   after(async()=>{try{await startRecovery(await accountName(typed));}catch{console.error('Recovery failed');}});
   return json({ok:true});
  }
  if(path==='auth/logout'){await logout();return json({ok:true});}
  const u=await session();if(!u)return json({message:'Inicia sesión.'},401);
  // Credentials are never included in the idempotency record or browser pending storage.
  if(path==='account/email/send')return json(await sendMyCode(u));
  if(path==='account/email/confirm')return json(await confirmMyEmail(u,b));
  if(/^users\/[^/]+\/email$/.test(path))return json(await setEmail(u,path.split('/')[1],b));
  if(path==='users')return json(await createUser(u,b),201);
  if(/^users\/[^/]+\/status$/.test(path))return json(await setUserStatus(u,path.split('/')[1],b));
  if(/^announcements\/[^/]+\/gmail-draft$/.test(path))return json(await exportAnnouncementDraft(u,path.split('/')[1],b.fictional));
  const key=req.headers.get('idempotency-key');
  if(path==='announcements'){
   isOwner(u);
   assert(Object.keys(b).every(field=>field==='subject'||field==='message'),'El buzón de prueba usa un destinatario fijo.');
   const subject=typeof b.subject==='string'?b.subject.trim():'';
   const message=typeof b.message==='string'?b.message.trim():'';
   assert(subject&&subject.length<=announcementLimits.subject&&!/[\r\n\0]/.test(subject),'Ingresa un asunto válido de hasta 120 caracteres.');
   assert(message&&message.length<=announcementLimits.message&&!message.includes('\0'),'Ingresa un mensaje válido de hasta 4000 caracteres.');
   const result=await atomic(u,key,{path,subject,message},async c=>{
    const {rows:[row]}=await c.query('INSERT INTO announcement_outbox(author_id,subject,message) VALUES($1,$2,$3) RETURNING id',[u.id,subject,message]);
    return {id:row.id};
   });
   return json(result,201);
  }
  const result=await atomic(u,key,{path,body:b},async c=>{
   if(path==='products')return createProduct(c,u,b);
   if(/^products\/[^/]+\/prices$/.test(path))return changePrice(c,u,path.split('/')[1],b);
   if(/^products\/[^/]+\/code$/.test(path))return changeCode(c,u,path.split('/')[1],b);
   if(/^products\/[^/]+\/production-areas$/.test(path))return changeProductionAreas(c,u,path.split('/')[1],b);
   if(path==='stock-counts')return countStock(c,u,b);
   if(path==='inventory/receipts')return inventory(c,u,'receipt',b);
   if(path==='inventory/depletions')return inventory(c,u,'depletion',b);
   if(path==='inventory/waste')return inventory(c,u,'waste',b);
   if(path==='sales')return sell(c,u,b);
   if(/^sales\/[^/]+\/payment-method$/.test(path))return correctSalePayment(c,u,path.split('/')[1],b);
   if(/^sales\/[^/]+\/reverse$/.test(path))return reverseSale(c,u,path.split('/')[1],b);
   if(path==='cash/open')return openCash(c,u,b);
   if(path==='cash/close')return closeCash(c,u,b);
   if(path==='cash/events')return addCashEvent(c,u,b);
   if(/^cash\/events\/[^/]+\/void$/.test(path))return voidCashEvent(c,u,path.split('/')[2]);
   if(path==='categories')return saveCategory(c,u,null,b);
   if(/^categories\/[^/]+$/.test(path))return saveCategory(c,u,path.split('/')[1],b);
   if(/^products\/[^/]+\/category$/.test(path))return changeCategory(c,u,path.split('/')[1],b);
   if(path==='sale-orders')return createOrder(c,u,b);
   if(/^sale-orders\/[^/]+\/charge$/.test(path))return chargeOrder(c,u,path.split('/')[1],b);
   if(/^sale-orders\/[^/]+\/cancel$/.test(path))return cancelOrder(c,u,path.split('/')[1]);
   if(path==='stock-notices/seen')return markNoticesSeen(c,u,b);
   if(path==='production/plans')return plan(c,u,b);
   if(path==='production/records')return reportProduction(c,u,b);
   if(/^production\/deliveries\/[^/]+\/receive$/.test(path))return receiveDelivery(c,u,path.split('/')[2],b);
   if(path==='production/suggestions/approve')return approveSuggestions(c,u,b);
   if(path==='production/leftovers')return useLeftovers(c,u,b);
   if(path==='low-notices')return warnLow(c,u,b);
   if(path==='low-notices/dismiss')return dismissLow(c,u,b);
   if(/^users\/[^/]+\/area$/.test(path))return setHelperArea(c,u,path.split('/')[1],b);
   return fail(404,'NOT_FOUND','Operación no implementada.');
  });
  return json(result,201);
 }catch(e){return error(e);}
}
export async function GET(req:NextRequest,ctx:Context){
 try{
  const u=await session();if(!u)return json({message:'Inicia sesión.'},401);
  const path=(await ctx.params).path.join('/');
  if(path==='me')return json(u);
  if(path==='account/email')return json(await myEmail(u));
  if(path==='account-emails')return json(await accountEmails(u));
  if(path==='cash/current')return json(await currentCash(u));
  if(path==='cash/sessions')return json(await cashSessions(u));
  if(path==='announcements'){
   isOwner(u);
   const {rows}=await db.query('SELECT id,subject,message,created_at,gmail_attempted_at,gmail_draft_id FROM announcement_outbox ORDER BY created_at DESC,id DESC LIMIT 50');
   return json({mail:rows,gmailDraftsEnabled:!!gmailDraftSettings(process.env)});
  }
  if(path==='users'){isOwner(u);const q=await db.query('SELECT id,username,display_name,role,areas,active FROM users ORDER BY display_name');return json(q.rows);}
  if(path==='stock-counts'){isOwner(u);const q=await db.query('SELECT c.id,p.name,c.counted,c.ledger_before,c.reason,c.created_at FROM stock_counts c JOIN products p ON p.id=c.product_id ORDER BY c.created_at DESC LIMIT 100');return json(q.rows);}
  if(path==='categories'){isOwner(u);return json((await db.query('SELECT id,name FROM product_categories ORDER BY position')).rows);}
  if(path==='products'){
   const q=await db.query("SELECT p.id,p.sku,p.name,p.kind,p.unit,p.areas,p.min_stock,p.sellable,b.quantity,b.confidence,b.version,pr.cents,p.category_id,pc.name AS category,pc.position AS category_position,ln.created_at AS low_at,lu.display_name AS low_by,(SELECT max(c.created_at) FROM stock_counts c WHERE c.product_id=p.id) AS last_count_at FROM products p JOIN stock_balances b ON b.product_id=p.id LEFT JOIN product_prices pr ON pr.product_id=p.id AND pr.effective_to IS NULL LEFT JOIN product_categories pc ON pc.id=p.category_id LEFT JOIN low_notices ln ON ln.product_id=p.id AND ln.resolved_at IS NULL LEFT JOIN users lu ON lu.id=ln.actor_id WHERE p.active AND ($1 OR p.areas && $2::text[]) AND ($3=false OR p.sellable) ORDER BY p.name",[u.role==='owner',u.areas,u.role==='seller']);
   return json(q.rows);
  }
  if(path==='production/records')return json(await productionRecords(u));
  if(path==='production/leftovers')return json(await leftoverBatches(u));
  if(path==='production/suggestions')return json(await suggestions(u,req.nextUrl.searchParams.get('date')??addDays(localDate(),1)));
  if(path==='production/plans'){
   if(!production(u))fail(403,'FORBIDDEN','No tienes permiso.');
   // Include upcoming requests and yesterday's, which can still be recorded. Explicit date is available for history.
   const requested=req.nextUrl.searchParams.get('date');
   if(requested!==null&&!validDate(requested))fail(400,'INVALID','Fecha inválida.');
   const q=await db.query(`SELECT pl.id,pl.product_id,p.name,p.areas,pl.target,pl.shift,pl.operational_date::text AS date,
     (SELECT sum(actual)::text FROM production_records r WHERE r.product_id=pl.product_id AND r.operational_date=pl.operational_date AND r.shift=pl.shift) AS actual
     FROM production_plans pl JOIN products p ON p.id=pl.product_id
     WHERE pl.active AND p.active AND (($1::date IS NULL AND pl.operational_date >= $2::date) OR pl.operational_date=$1::date)
     AND ($3 OR p.areas && $4::text[]) ORDER BY pl.operational_date,pl.shift,p.name`,[requested,addDays(localDate(),-1),u.role==='owner',productionAreas(u.areas)]);
   return json(q.rows);
  }
  if(path==='inventory/movements'){
   const q=await db.query("SELECT m.id,m.type,m.occurred_at,u.display_name,p.name,l.delta,p.unit,CASE WHEN m.type='waste' THEN m.reason END AS reason FROM inventory_movements m JOIN users u ON u.id=m.actor_id JOIN movement_lines l ON l.movement_id=m.id JOIN products p ON p.id=l.product_id WHERE ($1 OR m.actor_id=$2) ORDER BY m.occurred_at DESC LIMIT 100",[u.role==='owner',u.id]);return json(q.rows);
  }
  if(path==='sales'||path==='sales/mine'){
   if(path==='sales')isOwner(u);
   else if(u.role!=='seller')fail(403,'FORBIDDEN','No tienes permiso.');
   const q=await db.query(`WITH recent_sales AS (
     SELECT s.*,(s.cash_session_id IS NOT NULL AND s.cash_session_id=(SELECT id FROM cash_sessions WHERE closed_at IS NULL)) AS in_open_session
     FROM sales s WHERE s.id IN (
      (SELECT id FROM sales WHERE ($1::uuid IS NULL OR seller_id=$1 OR attended_by=$1) ORDER BY created_at DESC,id DESC LIMIT 50)
      UNION
      -- A leader can still void any sale of the open shift, however many there are.
      SELECT id FROM sales WHERE $1::uuid IS NOT NULL AND (seller_id=$1 OR attended_by=$1) AND cash_session_id=(SELECT id FROM cash_sessions WHERE closed_at IS NULL)
     )
    ), sale_audit AS (
     SELECT a.entity_id,
      jsonb_agg(jsonb_build_object('id',a.id,'previous',a.metadata->'previous',
       'next',a.metadata->'next','reason',a.metadata->>'reason','changed_at',a.created_at,
       'actor',actor.display_name) ORDER BY a.created_at DESC,a.id DESC)
       FILTER (WHERE a.action='sale.payment_method.change') AS changes,
      (jsonb_agg(jsonb_build_object('reason',a.metadata->>'reason','returned',a.metadata->'returned',
       'reversed_at',a.created_at,'actor',actor.display_name) ORDER BY a.created_at DESC,a.id DESC)
       FILTER (WHERE a.action='sale.reverse'))->0 AS reversal
     FROM audit_events a JOIN recent_sales s ON s.id=a.entity_id JOIN users actor ON actor.id=a.actor_id
     WHERE $1::uuid IS NULL AND a.action IN ('sale.payment_method.change','sale.reverse')
     GROUP BY a.entity_id
    )
    SELECT s.id,s.total_cents::text AS total_cents,s.payment_method,s.created_at,s.status,u.display_name AS seller,
     (SELECT display_name FROM users WHERE id=s.attended_by) AS attended_by,
     (s.status='confirmed' AND s.in_open_session AND s.seller_id=$1) IS TRUE AS voidable,
     (SELECT jsonb_agg(jsonb_build_object('product_id',l.product_id,'name',p.name,'quantity',l.quantity,'unit_price_cents',l.unit_price_cents) ORDER BY p.name,p.id) FROM sale_lines l JOIN products p ON p.id=l.product_id WHERE l.sale_id=s.id) AS lines,
     COALESCE(a.changes,'[]'::jsonb) AS payment_changes,a.reversal
    FROM recent_sales s JOIN users u ON u.id=s.seller_id LEFT JOIN sale_audit a ON a.entity_id=s.id
    ORDER BY s.created_at DESC,s.id DESC`,[path==='sales/mine'?u.id:null]);
   return json(q.rows);
  }
  if(path==='reports/sales-by-payment'){
   isOwner(u);
   const date=req.nextUrl.searchParams.get('date')??localDate();
   if(!validDate(date)||date.startsWith('0000-'))fail(400,'INVALID','Fecha inválida.');
   const q=await db.query<{method:'total'|'cash'|'yape'|'unspecified';sales:number;cents:string}>(`SELECT
    CASE WHEN GROUPING(payment_method)=1 THEN 'total' ELSE COALESCE(payment_method,'unspecified') END AS method,
    count(*)::int AS sales,COALESCE(sum(total_cents),0)::text AS cents
    FROM sales WHERE operational_date=$1 AND status='confirmed'
    GROUP BY GROUPING SETS ((payment_method),())`,[date]);
   const zero={sales:0,cents:'0'};
   const totals={total:zero,cash:zero,yape:zero,unspecified:zero};
   for(const {method,sales,cents} of q.rows)totals[method]={sales,cents};
   return json({date,...totals});
  }
  if(path==='reports/summary'){
   isOwner(u);
   const q=await db.query("SELECT COALESCE(sum(total_cents),0)::text AS cents,count(*)::int AS sales FROM sales WHERE operational_date=$1 AND status='confirmed'",[localDate()]);
   const trend=await db.query("SELECT operational_date::text AS day,sum(total_cents)::text AS cents FROM sales WHERE operational_date BETWEEN $1::date-6 AND $1::date AND status='confirmed' GROUP BY operational_date ORDER BY operational_date",[localDate()]);
   const a=await db.query("SELECT p.name,b.quantity,p.min_stock FROM alerts a JOIN products p ON p.id=a.product_id JOIN stock_balances b ON b.product_id=p.id WHERE a.resolved_at IS NULL ORDER BY b.quantity");
   const d=await db.query('SELECT count(*)::int AS count FROM reconciliation_cases WHERE resolved_at IS NULL');
   const prod=await db.query('SELECT sum(actual)::text AS actual,count(*)::int AS records FROM production_records WHERE operational_date=$1',[localDate()]);
   const notices=await db.query(`SELECT p.name,sum(n.missing)::int AS missing,max(n.created_at) AS last_at,max(n.id)::int AS through
     FROM stock_notices n JOIN sales s ON s.id=n.sale_id AND s.status='confirmed' JOIN products p ON p.id=n.product_id
     WHERE n.seen_at IS NULL GROUP BY p.id,p.name ORDER BY p.name`);
   const deliveries=await db.query(`SELECT count(*) FILTER (WHERE received IS NULL)::int AS waiting,count(*) FILTER (WHERE received<>actual AND (received_at AT TIME ZONE 'America/Lima')::date=$1)::int AS different FROM production_records WHERE needs_receipt`,[localDate()]);
   return json({...q.rows[0],deliveries:deliveries.rows[0],notices:notices.rows,trend:trend.rows,alerts:a.rows,discrepancies:d.rows[0].count,production:prod.rows[0]});
  }
  if(path.startsWith('operations/')){const key=path.slice('operations/'.length);const q=await db.query('SELECT result FROM idempotency_keys WHERE actor_id=$1 AND key=$2',[u.id,key]);if(!q.rowCount)return json({message:'Operación aún no localizada.'},404);return json(q.rows[0].result);}
  return json({message:'Ruta no implementada.'},404);
 }catch(e){return error(e);}
}
