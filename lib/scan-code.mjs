export function normalizeCode(text){
 const code=text.trim().toUpperCase();
 return /^[A-Z0-9_-]{1,40}$/.test(code)?code:null;
}
export function findScannedProduct(products,text){
 const code=text.trim().toUpperCase();
 // Some readers report a 12-digit UPC-A as EAN-13 with a leading zero, or the reverse.
 const alternate=/^0\d{12}$/.test(code)?code.slice(1):/^\d{12}$/.test(code)?'0'+code:null;
 return products.find(p=>p.sku===code)??(alternate?products.find(p=>p.sku===alternate):undefined);
}
