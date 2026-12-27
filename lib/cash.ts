import type {PoolClient} from 'pg';
import {db} from './db';
import type {User} from './auth';
import {applyCount} from './admin';
import {pendingDeliveries} from './production';
import {assert,audit,fail,isOwner,leadSession,linesOf,lockProducts,openSession,quantity,recordSale,uuid,validShift} from './operations';

const maxCents=100000000;
const validCents=(x:unknown):x is number=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=0&&x<=maxCents;
const onlySellers=(u:User)=>{if(u.role!=='seller')fail(403,'FORBIDDEN','Solo las vendedoras usan la caja.');};
function optionalText(x:unknown,max:number){
 if(x==null)return null;
 assert(typeof x==='string'&&x.trim().length<=max,'El texto es demasiado largo.');
 return String(x).trim()||null;
}

export async function openCash(c:PoolClient,u:User,b:any){
 onlySellers(u);
 assert(validShift(b.shift)&&validCents(b.openingCents),'Elige el turno e indica con cuánto dinero empieza la caja.');
 const r=await c.query('INSERT INTO cash_sessions(leader_id,shift,opening_cents) VALUES($1,$2,$3) ON CONFLICT DO NOTHING RETURNING id',[u.id,b.shift,b.openingCents]);
 if(!r.rowCount)fail(409,'CASH_ALREADY_OPEN','La caja ya está abierta. Hay que cerrarla antes de empezar otro turno.');
 await audit(c,u,'cash.open',r.rows[0].id,{shift:b.shift,openingCents:b.openingCents});
 return {id:r.rows[0].id};
}

const eventDirections:Record<string,string>={supplier:'out',purchase:'out',withdrawal:'out',deposit:'in'};
export async function addCashEvent(c:PoolClient,u:User,b:any){
 onlySellers(u);
 const note=optionalText(b.note,300),other=b.kind==='other';
 assert(typeof b.kind==='string'&&(other||Object.hasOwn(eventDirections,b.kind)),'Elige qué pasó.');
 const direction=other?b.direction:eventDirections[b.kind];
 assert(['in','out','none'].includes(direction)&&validCents(b.amountCents)&&(direction==='none')===(b.amountCents===0),'Indica un monto mayor que cero.');
 assert(!other||note,'Cuenta qué pasó.');
 const session=await leadSession(c,u);
 const {rows:[event]}=await c.query('INSERT INTO cash_events(session_id,actor_id,kind,direction,amount_cents,note) VALUES($1,$2,$3,$4,$5,$6) RETURNING id',[session.id,u.id,b.kind,direction,b.amountCents,note]);
 await audit(c,u,'cash.event',event.id,{kind:b.kind,direction,amountCents:b.amountCents});
 return {id:event.id};
}
export async function voidCashEvent(c:PoolClient,u:User,id:string){
 onlySellers(u);assert(uuid(id),'Evento inválido.');
 const session=await leadSession(c,u);
 const r=await c.query('UPDATE cash_events SET voided_at=now() WHERE id=$1 AND session_id=$2 AND voided_at IS NULL',[id,session.id]);
 if(!r.rowCount)fail(409,'EVENT_NOT_ACTIVE','El evento ya se anuló o no es de este turno.');
 await audit(c,u,'cash.event.void',id);
 return {id};
}
const eventsOf=(session:string)=>"COALESCE((SELECT jsonb_agg(jsonb_build_object('id',e.id,'kind',e.kind,'direction',e.direction,'amount_cents',e.amount_cents,'note',e.note,'created_at',e.created_at,'voided_at',e.voided_at) ORDER BY e.created_at DESC,e.id) FROM cash_events e WHERE e.session_id="+session+"),'[]'::jsonb) AS events";

type Leftover={productId:string;version:string;kept:number;waste:number;transformed:number};
function leftoversOf(value:unknown):Leftover[]{
 assert(Array.isArray(value)&&value.length<=500,'Conteo de sobrantes inválido.');
 const lines=(value as any[]).map(x=>{
  const transformed=x?.transformed??0;
  assert(x&&uuid(x.productId)&&quantity(x.kept,true)&&quantity(x.waste,true)&&quantity(transformed,true)&&quantity(x.kept+x.waste+transformed,true),'Conteo de sobrantes inválido.');
  return {productId:x.productId.toLowerCase(),version:x.version,kept:x.kept,waste:x.waste,transformed};
 });
 assert(new Set(lines.map(l=>l.productId)).size===lines.length,'No repitas productos en el conteo.');
 // Same lock order as sales, so both can run at once.
 return lines.sort((a,b)=>a.productId<b.productId?-1:1);
}
const homemadeForSale="active AND sellable AND kind='finished'";

export async function closeCash(c:PoolClient,u:User,b:any){
 if(u.role!=='owner')onlySellers(u);
 assert(uuid(b.sessionId)&&validCents(b.countedCents),'Indica cuánto efectivo hay en la caja.');
 const note=optionalText(b.note,300),leftovers=leftoversOf(b.leftovers??[]);
 const {rows:[session]}=await c.query('SELECT id,leader_id,opening_cents,closed_at FROM cash_sessions WHERE id=$1 FOR UPDATE',[b.sessionId]);
 if(!session)fail(404,'CASH_NOT_FOUND','Turno de caja no encontrado.');
 if(session.closed_at)fail(409,'CASH_CLOSED','Esta caja ya se cerró.');
 if(u.role==='owner'){
  assert(note&&!leftovers.length,'Indica por qué cierras la caja en lugar de la líder.');
  await c.query("UPDATE sale_orders SET status='cancelled' WHERE cash_session_id=$1 AND status='pending'",[session.id]);
 }else{
  if(session.leader_id!==u.id)fail(403,'NOT_CASH_LEADER','Solo la líder del turno puede cerrar la caja.');
  const pending=await c.query("SELECT 1 FROM sale_orders WHERE cash_session_id=$1 AND status='pending' LIMIT 1",[session.id]);
  if(pending.rowCount)fail(409,'PENDING_ORDERS','Hay pedidos por cobrar. Cóbralos o cancélalos antes de cerrar.');
  const required=(await c.query('SELECT id,name FROM products WHERE '+homemadeForSale+' ORDER BY name')).rows;
  const counted=new Set(leftovers.map(l=>l.productId));
  const missing=required.find(p=>!counted.has(p.id));
  if(missing)fail(409,'LEFTOVER_MISSING','Falta contar '+missing.name+'.');
  assert(leftovers.length===required.length,'El conteo de sobrantes es solo para productos elaborados a la venta.');
  for(const l of leftovers){
   await applyCount(c,u,{productId:l.productId,version:l.version,counted:l.kept+l.waste+l.transformed,waste:l.waste,transformed:l.transformed,reason:'Conteo al cierre de caja'});
   await c.query('INSERT INTO cash_session_leftovers(session_id,product_id,kept,waste,transformed) VALUES($1,$2,$3,$4,$5)',[session.id,l.productId,l.kept,l.waste,l.transformed]);
   if(l.transformed)await c.query('INSERT INTO leftover_batches(session_id,product_id,quantity) VALUES($1,$2,$3)',[session.id,l.productId,l.transformed]);
  }
 }
 const {rows:[sums]}=await c.query("SELECT COALESCE(sum(total_cents) FILTER (WHERE payment_method='cash'),0)::text AS cash,COALESCE(sum(total_cents) FILTER (WHERE payment_method='yape'),0)::text AS yape FROM sales WHERE cash_session_id=$1 AND status='confirmed'",[session.id]);
 const {rows:[events]}=await c.query("SELECT COALESCE(sum(CASE direction WHEN 'in' THEN amount_cents WHEN 'out' THEN -amount_cents ELSE 0 END),0)::text AS net FROM cash_events WHERE session_id=$1 AND voided_at IS NULL",[session.id]);
 const expectedCents=session.opening_cents+Number(sums.cash)+Number(events.net);
 await c.query('UPDATE cash_sessions SET closed_at=now(),closed_by=$2,counted_cents=$3,expected_cents=$4,closing_note=$5 WHERE id=$1',[session.id,u.id,b.countedCents,expectedCents,note]);
 await audit(c,u,'cash.close',session.id,{countedCents:b.countedCents,expectedCents,note});
 return {id:session.id,expectedCents,countedCents:b.countedCents,differenceCents:b.countedCents-expectedCents,yapeCents:Number(sums.yape)};
}

export async function createOrder(c:PoolClient,u:User,b:any){
 onlySellers(u);
 const note=optionalText(b.note,120),lines=linesOf(b.lines),session=await openSession(c);
 if(session.leader_id===u.id)fail(409,'LEADER_SELLS','Tienes la caja: registra la venta directamente.');
 const products=await lockProducts(c,lines);
 for(const l of lines){
  const p=products.get(l.productId)!;
  assert(p.active&&p.sellable&&p.cents!==null,'Artículo no vendible.');
  if(l.expectedUnitPriceCents!==p.cents)fail(409,'PRICE_CHANGED','Cambió el precio de '+p.name+'. Actualiza el carrito.');
  if(p.kind!=='finished'&&Number(p.quantity)<l.quantity)fail(409,'STOCK_CONFLICT','Stock insuficiente: '+p.name);
 }
 const id=(await c.query('INSERT INTO sale_orders(cash_session_id,created_by,note) VALUES($1,$2,$3) RETURNING id',[session.id,u.id,note])).rows[0].id;
 for(const l of lines)await c.query('INSERT INTO sale_order_lines(order_id,product_id,quantity,unit_price_cents) VALUES($1,$2,$3,$4)',[id,l.productId,l.quantity,products.get(l.productId)!.cents]);
 return {id};
}
async function lockPendingOrder(c:PoolClient,id:string,sessionId:string){
 assert(uuid(id),'Pedido inválido.');
 const {rows:[order]}=await c.query('SELECT id,created_by,status FROM sale_orders WHERE id=$1 AND cash_session_id=$2 FOR UPDATE',[id,sessionId]);
 if(!order)fail(404,'ORDER_NOT_FOUND','Pedido no encontrado en este turno.');
 if(order.status!=='pending')fail(409,'ORDER_RESOLVED',order.status==='charged'?'Este pedido ya se cobró.':'Este pedido ya se canceló.');
 return order as {id:string;created_by:string};
}
export async function chargeOrder(c:PoolClient,u:User,id:string,b:any){
 onlySellers(u);
 const session=await leadSession(c,u),order=await lockPendingOrder(c,id,session.id);
 const {rows}=await c.query('SELECT product_id,quantity,unit_price_cents FROM sale_order_lines WHERE order_id=$1',[order.id]);
 const lines=linesOf(rows.map(l=>({productId:l.product_id,quantity:l.quantity,expectedUnitPriceCents:l.unit_price_cents})));
 const sale=await recordSale(c,u,session.id,lines,b.paymentMethod,order.created_by);
 await c.query("UPDATE sale_orders SET status='charged',sale_id=$2 WHERE id=$1",[order.id,sale.id]);
 return sale;
}
export async function cancelOrder(c:PoolClient,u:User,id:string){
 onlySellers(u);
 const session=await openSession(c),order=await lockPendingOrder(c,id,session.id);
 if(order.created_by!==u.id&&session.leader_id!==u.id)fail(403,'FORBIDDEN','Solo puede cancelarlo quien lo envió o la líder del turno.');
 await c.query("UPDATE sale_orders SET status='cancelled' WHERE id=$1",[order.id]);
 await audit(c,u,'order.cancel',order.id);
 return {id:order.id};
}
export async function markNoticesSeen(c:PoolClient,u:User,b:any){
 isOwner(u);assert(Number.isSafeInteger(b.through)&&b.through>0,'Aviso inválido.');
 await c.query('UPDATE stock_notices SET seen_at=now() WHERE id<=$1 AND seen_at IS NULL',[b.through]);
 return {through:b.through};
}

export async function currentCash(u:User){
 onlySellers(u);
 const {rows:[session]}=await db.query('SELECT s.id,s.shift,s.opened_at,s.opening_cents,s.leader_id,l.display_name AS leader,'+eventsOf('s.id')+' FROM cash_sessions s JOIN users l ON l.id=s.leader_id WHERE s.closed_at IS NULL');
 const deliveries=await pendingDeliveries();
 if(!session)return {session:null,orders:[],leftovers:[],events:[],deliveries};
 const mine=session.leader_id===u.id;
 const orders=await db.query(`SELECT o.id,o.status,o.note,o.created_at,a.display_name AS seller,
   (SELECT jsonb_agg(jsonb_build_object('name',p.name,'quantity',l.quantity,'unit_price_cents',l.unit_price_cents) ORDER BY p.name,p.id) FROM sale_order_lines l JOIN products p ON p.id=l.product_id WHERE l.order_id=o.id) AS lines
  FROM sale_orders o JOIN users a ON a.id=o.created_by
  WHERE o.cash_session_id=$1 AND CASE WHEN $2 THEN o.status='pending' ELSE o.created_by=$3 END
  ORDER BY CASE WHEN $2 THEN o.created_at END,o.created_at DESC LIMIT CASE WHEN $2 THEN 100 ELSE 10 END`,[session.id,mine,u.id]);
 const leftovers=mine?await db.query('SELECT p.id,p.name,p.unit,b.version FROM products p JOIN stock_balances b ON b.product_id=p.id WHERE '+homemadeForSale+' ORDER BY p.name'):{rows:[]};
 const {id,shift,opened_at,opening_cents,leader}=session;
 return {session:{id,shift,opened_at,opening_cents:mine?opening_cents:null,leader,mine},orders:orders.rows,leftovers:leftovers.rows,events:mine?session.events:[],deliveries};
}
export async function cashSessions(u:User){
 isOwner(u);
 const {rows}=await db.query(`SELECT s.id,s.shift,s.operational_date::text AS date,s.opened_at,s.closed_at,s.opening_cents,s.counted_cents,
   s.expected_cents::text AS expected_cents,s.closing_note,l.display_name AS leader,
   CASE WHEN s.closed_by<>s.leader_id THEN k.display_name END AS closed_by,
   ${eventsOf('s.id')},t.sales,t.reversed,t.cash_cents,t.yape_cents,
   COALESCE((SELECT jsonb_agg(jsonb_build_object('name',p.name,'kept',x.kept,'waste',x.waste,'transformed',x.transformed) ORDER BY p.name,p.id) FROM cash_session_leftovers x JOIN products p ON p.id=x.product_id WHERE x.session_id=s.id),'[]'::jsonb) AS leftovers
  FROM cash_sessions s JOIN users l ON l.id=s.leader_id LEFT JOIN users k ON k.id=s.closed_by
  CROSS JOIN LATERAL (SELECT count(*) FILTER (WHERE status='confirmed')::int AS sales,count(*) FILTER (WHERE status='reversed')::int AS reversed,
   COALESCE(sum(total_cents) FILTER (WHERE status='confirmed' AND payment_method='cash'),0)::text AS cash_cents,
   COALESCE(sum(total_cents) FILTER (WHERE status='confirmed' AND payment_method='yape'),0)::text AS yape_cents
   FROM sales WHERE cash_session_id=s.id) t
  ORDER BY s.opened_at DESC LIMIT 20`);
 return rows;
}
