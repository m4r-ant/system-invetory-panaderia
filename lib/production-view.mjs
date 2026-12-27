// Shared UI and API helpers: production is never assigned through the sales area.
export function productionAreas(areas){return (Array.isArray(areas)?areas:[]).filter(a=>a==='bakery'||a==='pastry');}
export function areaLabel(areas){return productionAreas(areas).map(a=>a==='bakery'?'Panadería':'Pastelería').join(' y ')||'Sin área de producción';}
export function groupOrders(plans){
 const groups=new Map();
 for(const p of plans){const key=p.date+'|'+p.shift;if(!groups.has(key))groups.set(key,{date:p.date,shift:p.shift,orders:[]});groups.get(key).orders.push(p);}
 return [...groups.values()].sort((a,b)=>a.date.localeCompare(b.date)||a.shift.localeCompare(b.shift));
}
export function orderProgress(p){
 if(p.actual===null)return {state:'unknown',remaining:null};
 const n=Number(p.actual);if(!Number.isFinite(n)||n<0)return {state:'unknown',remaining:null};
 return {state:n>=p.target?'met':'partial',remaining:Math.max(0,p.target-n)};
}
// Yesterday stays visible while something is missing: an amount to record, or a night shift still working.
export function visibleOrders(plans,today,yesterday){
 return plans.filter(p=>p.date>=today||(p.date===yesterday&&(p.actual===null||(p.shift==='night'&&orderProgress(p).state!=='met'))));
}
