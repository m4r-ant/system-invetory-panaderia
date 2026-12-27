'use client';
export type Prepared={amount:string;wasted:string;cause:string;other:string};
export const emptyPrepared:Prepared={amount:'',wasted:'',cause:'',other:''};
const causes=['Se quemó','Salió mal','Se cayó o se aplastó'];
const whole=(value:string)=>/^\d{1,6}$/.test(value)&&Number(value)<=100000?Number(value):null;
// Null while something is missing. onlyWaste leaves the prepared amount pending.
export function preparedBody(v:Prepared,onlyWaste=false){
 const actual=onlyWaste?null:whole(v.amount),wasted=v.wasted===''?0:whole(v.wasted);
 const wasteReason=(v.cause==='other'?v.other:v.cause).trim();
 if((actual===null&&!onlyWaste)||wasted===null||(onlyWaste&&!wasted)||(wasted>0&&!wasteReason))return null;
 return {actual,wasted,wasteReason:wasted?wasteReason:null};
}
export default function PreparedFields({value,onChange,onlyWaste=false,again=false,busy}:{value:Prepared;onChange:(value:Prepared)=>void;onlyWaste?:boolean;again?:boolean;busy:boolean}){
 const set=(field:keyof Prepared,next:string)=>onChange({...value,[field]:next});
 const number={type:'number',inputMode:'numeric',min:0,max:100000,step:1,disabled:busy} as const;
 return <>
  {!onlyWaste&&<label>{again?'¿Cuánto más salió bien?':'¿Cuánto salió bien?'}<input {...number} required value={value.amount} onChange={e=>set('amount',e.target.value)}/></label>}
  <label>{onlyWaste?'¿Cuánto se quemó o malogró?':'¿Cuánto se quemó o malogró? (si hubo)'}<input {...number} min={onlyWaste?1:0} required={onlyWaste} value={value.wasted} onChange={e=>set('wasted',e.target.value)}/></label>
  {Number(value.wasted)>0&&<label>¿Qué pasó?<select required value={value.cause} onChange={e=>set('cause',e.target.value)} disabled={busy}><option value="">Seleccionar</option>{causes.map(c=><option key={c}>{c}</option>)}<option value="other">Otro motivo</option></select></label>}
  {Number(value.wasted)>0&&value.cause==='other'&&<label>Motivo<input required maxLength={300} value={value.other} onChange={e=>set('other',e.target.value)} disabled={busy}/></label>}
 </>;
}
