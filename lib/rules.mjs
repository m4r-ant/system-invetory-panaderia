export function lineTotal(cents,quantity){
 if(!Number.isSafeInteger(cents)||cents<=0||cents>10000000||!Number.isSafeInteger(quantity)||quantity<=0||quantity>100000)throw Error('Cantidad o precio inválido');
 return cents*quantity;
}
export function nextStock(kind,type,current,delta){
 if(!Number.isSafeInteger(current)||!Number.isSafeInteger(delta)||!Number.isSafeInteger(current+delta))throw Error('Cantidad fuera de rango');
 const quantity=current+delta;
 if(quantity<0&&!(kind==='finished'&&(type==='sale'||delta>0)))throw Error('Stock insuficiente');
 return {quantity,confidence:kind==='finished'?'uncertain':'recorded'};
}
export function lowStock(kind,quantity,min){return kind!=='finished'&&quantity<=min;}
export function localDate(now=new Date()){
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Lima',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);
 const part=(type)=>parts.find(p=>p.type===type)?.value;
 return part('year')+'-'+part('month')+'-'+part('day');
}
export function addDays(date,days){
 const d=new Date(date+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+days);
 return d.toISOString().slice(0,10);
}
