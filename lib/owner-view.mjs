// Presentation helpers; no changes to the stock ledger.
export function stockState(p){
 const n=Number(p.quantity);
 if(p.confidence!=='recorded'||p.quantity==null||p.quantity===''||!Number.isSafeInteger(n)||n<0)return 'check';
 return p.kind!=='finished'&&n<=p.min_stock?'buy':'recorded';
}
export function purchases(products){
 return products.filter(p=>stockState(p)==='buy'||!!p.low_at).sort((a,b)=>a.name.localeCompare(b.name,'es'));
}
export function ownerSection(section){
 if(['inicio','registrar','reportes','produccion'].includes(section))return section;
 if(section==='ventas')return 'ventas';
 if(['configuracion','usuarios','anuncios','correos','cuenta'].includes(section))return 'configuracion';
 return 'inventario';
}
