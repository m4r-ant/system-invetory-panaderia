// Each SKU has exactly one operational destination. Areas remain access permissions.
export function inventorySection(kind){
 if(kind==='ingredient')return 'taller';
 if(kind==='finished'||kind==='merchandise')return 'bodega';
 throw Error('Tipo de producto desconocido');
}
export function productsInSection(products,section){
 return products.filter(p=>inventorySection(p.kind)===section);
}
