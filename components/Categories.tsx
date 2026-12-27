'use client';
import {useState,type FormEvent} from 'react';
import {useRemote} from './useRemote';

export type Category={id:string;name:string};
type Categorized={category_id:string|null;category:string|null;category_position:number|null};
type Product=Categorized&{id:string;name:string;sellable:boolean};
type Props={products:Product[];busy:boolean;send:(path:string,body:unknown)=>Promise<void>};

export function useCategories(){
 const {data,failed}=useRemote<Category[]>('categories');
 return {categories:data??[],error:failed?'No se pudieron cargar las categorías.':''};
}

const uncategorized='none';
export const inCategory=(p:Categorized,filter:string)=>filter==='all'||(p.category_id??uncategorized)===filter;
function bubbles(products:Categorized[]){
 const found=new Map<string,{id:string;name:string;position:number}>();
 for(const p of products){
  const id=p.category_id??uncategorized;
  if(!found.has(id))found.set(id,{id,name:p.category??'Sin categoría',position:p.category_position??Infinity});
 }
 return [...found.values()].sort((a,b)=>a.position<b.position?-1:1);
}
// A filter whose products are gone shows everything again.
export const activeCategory=(products:Categorized[],filter:string)=>products.some(p=>inCategory(p,filter))?filter:'all';
export function CategoryBubbles({products,value,onChange}:{products:Categorized[];value:string;onChange:(id:string)=>void}){
 const options=bubbles(products);
 if(options.length<2)return null;
 return <div className="category-bubbles" role="group" aria-label="Filtrar por categoría">
  {[{id:'all',name:'Todos'},...options].map(o=><button key={o.id} type="button" className={value===o.id?'active':''} aria-pressed={value===o.id} onClick={()=>onChange(o.id)}>{o.name}</button>)}
 </div>;
}

export function CategorySelect({categories}:{categories:Category[]}){
 return <label>Categoría<select name="category" defaultValue=""><option value="">Sin categoría</option>{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>;
}

export default function CategoryTools({products,busy,send}:Props){
 const {categories,error}=useCategories();
 const [renaming,setRenaming]=useState('');
 function save(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(busy)return;
  void send(renaming?'categories/'+renaming:'categories',{name:String(new FormData(e.currentTarget).get('name')).trim()});
 }
 return <section className="panel" aria-label="Categorías">
  <h2>Categorías</h2><p className="muted">Son las burbujas con las que las vendedoras filtran los productos.</p>
  {error&&<p role="alert" className="notice error">{error}</p>}
  <form onSubmit={save}>
   <div className="form-grid">
    <label>Qué hacer<select value={renaming} onChange={e=>setRenaming(e.target.value)} disabled={busy}><option value="">Crear una categoría</option>{categories.map(c=><option key={c.id} value={c.id}>Cambiar nombre de {c.name}</option>)}</select></label>
    <label>Nombre de la categoría<input name="name" required maxLength={40} autoComplete="off" disabled={busy}/></label>
   </div>
   <button className="primary" disabled={busy}>Guardar categoría</button>
  </form>
  <h3>Categoría de cada producto</h3>
  {products.filter(p=>p.sellable).map(p=><label className="category-row" key={p.id}><span>{p.name}</span>
   <select aria-label={'Categoría de '+p.name} value={p.category_id??''} disabled={busy||!categories.length} onChange={e=>void send('products/'+p.id+'/category',{categoryId:e.target.value||null})}>
    <option value="">Sin categoría</option>{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
   </select></label>)}
 </section>;
}
