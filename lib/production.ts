import type {PoolClient} from 'pg';
import {db} from './db';
import type {User} from './auth';
import {assert,audit,fail,inArea,isOwner,lockProducts,move,plan,production,quantity,reasonText,reportProduction,uuid,validDate} from './operations';
import {addDays,localDate} from './rules.mjs';
import {productionAreas} from './production-view.mjs';
import {historyDays,suggestTarget} from './suggestion.mjs';

const onlyProduction=(u:User)=>{if(!production(u))fail(403,'FORBIDDEN','No tienes permiso.');};

// Deliveries: a seller confirms how much of what was prepared reached the shop.
export async function receiveDelivery(c:PoolClient,u:User,id:string,b:any){
 if(u.role!=='seller')fail(403,'FORBIDDEN','Solo las vendedoras confirman lo que reciben.');
 assert(uuid(id)&&quantity(b.received,true),'Indica cuántas unidades recibiste.');
 assert(b.note==null||(typeof b.note==='string'&&b.note.trim().length<=300),'La nota es demasiado larga.');
 const note=b.note?.trim()||null;
 const {rows:[record]}=await c.query('SELECT product_id,actual,needs_receipt,received,created_at FROM production_records WHERE id=$1 FOR UPDATE',[id]);
 if(!record||!record.needs_receipt)fail(404,'DELIVERY_NOT_FOUND','Entrega no encontrada.');
 if(record.received!==null)fail(409,'DELIVERY_RECEIVED','Otra vendedora ya confirmó esta entrega.');
 const lines=[{productId:record.product_id,quantity:b.received}],products=await lockProducts(c,lines);
 if(!inArea(u,products.get(record.product_id)!))fail(403,'FORBIDDEN','Artículo no autorizado.');
 // A count made after the record may already include these units.
 const counted=(await c.query('SELECT 1 FROM stock_counts WHERE product_id=$1 AND created_at>$2 LIMIT 1',[record.product_id,record.created_at])).rowCount;
 if(counted&&b.received>0&&typeof b.afterCount!=='boolean')fail(409,'COUNT_CUTOFF','Se contó este producto después de prepararlo. Indica si esta entrega ya estaba en ese conteo.');
 const m=b.received>0&&!(counted&&!b.afterCount)?await move(c,u,'production',lines,products,1):null;
 await c.query('UPDATE production_records SET received=$2,received_by=$3,received_at=now(),received_note=$4,movement_id=$5 WHERE id=$1',[id,b.received,u.id,note,m?.movementId??null]);
 await audit(c,u,'production.receive',id,{prepared:record.actual,received:b.received,inCount:!!counted&&b.afterCount===false});
 return {id,difference:b.received-record.actual};
}
export async function pendingDeliveries(){
 const {rows}=await db.query(`SELECT r.id,p.name,p.unit,r.actual,r.shift,r.operational_date::text AS date,r.created_at,a.display_name AS actor,
   EXISTS(SELECT 1 FROM stock_counts s WHERE s.product_id=r.product_id AND s.created_at>r.created_at) AS counted
  FROM production_records r JOIN products p ON p.id=r.product_id JOIN users a ON a.id=r.actor_id
  WHERE r.needs_receipt AND r.received IS NULL AND p.active ORDER BY r.created_at LIMIT 100`);
 return rows;
}
export async function productionRecords(u:User){
 onlyProduction(u);
 const {rows}=await db.query(`SELECT r.id,p.name,p.unit,r.actual,r.wasted,r.waste_reason,r.needs_receipt,r.received,r.received_at,r.received_note,
   k.display_name AS received_by,a.display_name AS actor,r.operational_date::text AS date,r.shift,r.created_at,
   (SELECT jsonb_agg(jsonb_build_object('name',x.name,'quantity',b.quantity) ORDER BY x.name,b.id) FROM leftover_uses w JOIN leftover_batches b ON b.use_id=w.id JOIN products x ON x.id=b.product_id WHERE w.production_record_id=r.id) AS leftovers
  FROM production_records r JOIN products p ON p.id=r.product_id JOIN users a ON a.id=r.actor_id LEFT JOIN users k ON k.id=r.received_by
  WHERE ($1 OR r.actor_id=$2) ORDER BY r.created_at DESC,r.id DESC LIMIT 50`,[u.role==='owner',u.id]);
 return rows;
}

// "Running low" warnings, cleared by the next receipt or by the owner.
export async function warnLow(c:PoolClient,u:User,b:any){
 onlyProduction(u);assert(uuid(b.productId),'Insumo inválido.');
 const p=(await lockProducts(c,[{productId:b.productId,quantity:1}])).get(b.productId)!;
 assert(p.kind==='ingredient'&&p.active,'Solo se avisa de insumos.');
 if(!inArea(u,p))fail(403,'FORBIDDEN','Artículo no autorizado.');
 await c.query('INSERT INTO low_notices(product_id,actor_id) VALUES($1,$2) ON CONFLICT DO NOTHING',[p.id,u.id]);
 return {productId:p.id};
}
export async function dismissLow(c:PoolClient,u:User,b:any){
 isOwner(u);assert(uuid(b.productId),'Insumo inválido.');
 await c.query('UPDATE low_notices SET resolved_at=now() WHERE product_id=$1 AND resolved_at IS NULL',[b.productId]);
 return {productId:b.productId};
}

// Leftovers set aside at closing: record what came out of them, or that they were thrown away.
export async function useLeftovers(c:PoolClient,u:User,b:any){
 onlyProduction(u);
 const ids:unknown=b.batchIds;
 assert(Array.isArray(ids)&&ids.length>0&&ids.length<=100&&ids.every(uuid)&&new Set(ids).size===ids.length,'Elige los sobrantes que usaste.');
 const discard=b.discardReason!=null;
 assert(!discard||reasonText(b.discardReason),'Indica por qué se botó.');
 assert(discard||quantity(b.actual),'Indica cuántas unidades salieron.');
 const open=await c.query('SELECT id FROM leftover_batches WHERE id=ANY($1::uuid[]) AND use_id IS NULL ORDER BY id FOR UPDATE',[ids]);
 if(open.rowCount!==(ids as string[]).length)fail(409,'LEFTOVERS_USED','Alguien ya anotó uno de estos sobrantes. Actualiza la lista.');
 const record=discard?null:await reportProduction(c,u,{productId:b.productId,actual:b.actual,date:b.date,shift:b.shift,afterCount:b.afterCount});
 const id=(await c.query('INSERT INTO leftover_uses(actor_id,production_record_id,discard_reason) VALUES($1,$2,$3) RETURNING id',[u.id,record?.id??null,discard?b.discardReason.trim():null])).rows[0].id;
 await c.query('UPDATE leftover_batches SET use_id=$2 WHERE id=ANY($1::uuid[])',[ids,id]);
 return {id,warnings:record?.warnings??[]};
}
export async function leftoverBatches(u:User){
 onlyProduction(u);
 const pending=await db.query(`SELECT b.id,p.name,p.unit,b.quantity,b.created_at FROM leftover_batches b JOIN products p ON p.id=b.product_id WHERE b.use_id IS NULL ORDER BY b.created_at,p.name LIMIT 100`);
 const discarded=u.role==='owner'?await db.query(`SELECT b.id,p.name,b.quantity,w.discard_reason AS reason,a.display_name AS actor,w.created_at
  FROM leftover_uses w JOIN leftover_batches b ON b.use_id=w.id JOIN products p ON p.id=b.product_id JOIN users a ON a.id=w.actor_id
  WHERE w.discard_reason IS NOT NULL ORDER BY w.created_at DESC,p.name LIMIT 20`):{rows:[]};
 return {pending:pending.rows,discarded:discarded.rows};
}

// Suggested amounts are only a draft for the owner. Workers see an order once it is approved.
export async function suggestions(u:User,date:string){
 isOwner(u);
 const today=localDate();
 assert(validDate(date)&&date>=today&&date<=addDays(today,60),'Elige una fecha desde hoy.');
 const products=(await db.query(`SELECT p.id,p.name,p.unit,p.areas,
   (SELECT shift FROM production_plans l WHERE l.product_id=p.id ORDER BY l.created_at DESC LIMIT 1) AS shift,
   (SELECT x.kept FROM cash_session_leftovers x JOIN cash_sessions s ON s.id=x.session_id WHERE x.product_id=p.id ORDER BY s.closed_at DESC LIMIT 1) AS leftover
  FROM products p WHERE p.active AND p.sellable AND p.kind='finished' ORDER BY p.name`)).rows.filter(p=>productionAreas(p.areas).length);
 const ordered=(await db.query('SELECT product_id FROM production_plans WHERE active AND operational_date=$1',[date])).rows.map(r=>r.product_id);
 // A night register that crosses midnight belongs to the day it was opened.
 const history=(await db.query(`WITH sold AS (
    SELECT s.id,COALESCE(k.operational_date,s.operational_date) AS day FROM sales s LEFT JOIN cash_sessions k ON k.id=s.cash_session_id
    -- A sale is never older than its register, so this skips old sales without changing the result.
    WHERE s.status='confirmed' AND s.operational_date>=$1::date-$2::int
   ) SELECT d.day::text AS day,l.product_id,sum(l.quantity)::int AS units FROM sold d JOIN sale_lines l ON l.sale_id=d.id
   WHERE d.day BETWEEN $1::date-$2::int AND $1::date GROUP BY d.day,l.product_id`,[today,historyDays])).rows;
 const openDays=[...new Set(history.map(h=>h.day as string))];
 const items=[],without:string[]=[];
 for(const {id,name,unit,shift,leftover} of products){
  if(ordered.includes(id))continue;
  const sold=Object.fromEntries(history.filter(h=>h.product_id===id).map(h=>[h.day,h.units]));
  const suggestion=suggestTarget({date,today,openDays,sold});
  if(suggestion)items.push({productId:id,name,unit,leftover,shift:shift??'day',...suggestion});
  else without.push(name);
 }
 return {date,items,without,ordered:products.filter(p=>ordered.includes(p.id)).map(p=>p.name)};
}
export async function approveSuggestions(c:PoolClient,u:User,b:any){
 isOwner(u);
 assert(Array.isArray(b.lines)&&b.lines.length>0&&b.lines.length<=100&&b.lines.every((l:any)=>l&&uuid(l.productId)&&quantity(l.target)&&quantity(l.suggested)),'Elige al menos un producto con su cantidad.');
 const lines=[...b.lines].sort((x:any,y:any)=>x.productId<y.productId?-1:1);
 assert(new Set(lines.map(l=>l.productId)).size===lines.length,'No repitas productos.');
 for(const l of lines){
  const {id,replaced}=await plan(c,u,{productId:l.productId,date:b.date,shift:l.shift,target:l.target});
  if(replaced)fail(409,'PLAN_EXISTS','Ya habías pedido uno de estos productos para esa fecha y turno. Actualiza la página.');
  await audit(c,u,'plan.approve_suggestion',id,{suggested:l.suggested,approved:l.target});
 }
 return {approved:lines.length};
}
