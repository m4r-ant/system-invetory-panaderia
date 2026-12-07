// Datos ficticios aislados; nunca se envían al backend operativo.
export const demoRows=[
{id:'1',product:'Harina de trigo',category:'Insumos',variant:'Saco grande',sku:'DEMO-HAR-G',location:'Depósito',unit:'saco',physical:12,reserved:3,min:5,note:'Reponer al llegar a 5'},
{id:'2',product:'Harina de trigo',category:'Insumos',variant:'Saco grande',sku:'DEMO-HAR-G',location:'Producción',unit:'saco',physical:4,reserved:2,min:3,note:'Revisar antes del turno'},
{id:'3',product:'Manteca vegetal',category:'Insumos',variant:'Caja',sku:'DEMO-MAN-C',location:'Depósito',unit:'caja',physical:8,reserved:2,min:3,note:'Reponer al llegar a 3'},
{id:'4',product:'Manteca vegetal',category:'Insumos',variant:'Caja',sku:'DEMO-MAN-C',location:'Producción',unit:'caja',physical:3,reserved:3,min:2,note:'Todo reservado'},
{id:'5',product:'Pan',category:'Panadería',variant:'Francés',sku:'DEMO-PAN-F',location:'Mostrador',unit:'unidad',physical:120,reserved:20,min:40,note:'Revisar al cierre'},
{id:'6',product:'Pan',category:'Panadería',variant:'Dulce',sku:'DEMO-PAN-D',location:'Mostrador',unit:'unidad',physical:48,reserved:12,min:40,note:'Considerar reposición'},
{id:'7',product:'Pasteles',category:'Pastelería',variant:'Empanada',sku:'DEMO-PAS-E',location:'Mostrador',unit:'unidad',physical:24,reserved:4,min:10,note:'Reponer al llegar a 10'},
{id:'8',product:'Agua mineral',category:'Bodega',variant:'500 ml',sku:'DEMO-AGU-500',location:'Mostrador',unit:'botella',physical:30,reserved:5,min:10,note:'Reponer al llegar a 10'},
{id:'9',product:'Agua mineral',category:'Bodega',variant:'500 ml',sku:'DEMO-AGU-500',location:'Depósito',unit:'botella',physical:18,reserved:0,min:10,note:'Reponer al llegar a 10'},
{id:'10',product:'Gaseosa',category:'Bodega',variant:'Botella',sku:'DEMO-GAS-B',location:'Mostrador',unit:'botella',physical:15,reserved:5,min:10,note:'Solicitar reposición'}
];
export function available(r){
 if(r.physical==null||r.reserved==null)return null;
 if(!Number.isSafeInteger(r.physical)||!Number.isSafeInteger(r.reserved)||r.physical<0||r.reserved<0||r.reserved>r.physical)throw Error('El stock físico debe cubrir todas las reservas.');
 return r.physical-r.reserved;
}
export function status(r){const n=available(r);return n===null?'unknown':n===0?'empty':n<=r.min?'low':'ok';}
export function adjust(r,delta,reserved,note){
 if(!Number.isSafeInteger(delta)||!Number.isSafeInteger(reserved)||r.physical==null)throw Error('Ingresa cantidades enteras válidas.');
 const next={...r,physical:r.physical+delta,reserved,note:note.trim()};available(next);return next;
}
export function filterRows(rows,{query='',category='',location='',availability='',sort='name'}={}){
 const norm=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 return rows.filter(r=>(!query.trim()||norm([r.product,r.variant,r.sku,r.location,r.note].join(' ')).includes(norm(query.trim())))&&(!category||r.category===category)&&(!location||r.location===location)&&(!availability||status(r)===availability)).sort((a,b)=>sort==='available'?(available(a)??Infinity)-(available(b)??Infinity)||a.product.localeCompare(b.product,'es'):a.product.localeCompare(b.product,'es')||a.variant.localeCompare(b.variant,'es')||a.location.localeCompare(b.location,'es'));
}
export function groupRows(rows){const groups=new Map();for(const r of rows){const key=r.product+'|'+r.category;if(!groups.has(key))groups.set(key,{key,product:r.product,category:r.category,rows:[]});groups.get(key).rows.push(r);}return [...groups.values()];}
export function summarize(rows){return {records:rows.length,low:rows.filter(r=>status(r)==='low').length,empty:rows.filter(r=>status(r)==='empty').length,unknown:rows.filter(r=>status(r)==='unknown').length,variants:new Set(rows.map(r=>r.sku)).size};}
