'use client';
import {useEffect,useRef,useState} from 'react';
import {ScanLine,X} from 'lucide-react';
import type {Html5Qrcode} from 'html5-qrcode';

export type ScanResult={ok:boolean;message:string};
// once closes the camera after the first reading.
type Props={label:string;hint:string;disabled:boolean;once?:boolean;onCode:(text:string)=>ScanResult|null};

const regionId='code-scanner-region';
// The camera reads the same label many times per second. Count it again only after it leaves the frame.
const repeatAfterMs=1500;

function cameraMessage(error:unknown){
 const detail=String(error);
 if(/NotAllowed|Permission/i.test(detail))return 'No hay permiso para usar la cámara. Actívalo en el navegador y vuelve a abrir el escáner.';
 if(/NotFound|DevicesNotFound|Overconstrained/i.test(detail))return 'No se encontró una cámara en este dispositivo.';
 if(/NotReadable|TrackStart/i.test(detail))return 'Otra aplicación está usando la cámara. Ciérrala y vuelve a abrir el escáner.';
 return 'No se pudo abrir la cámara. Inténtalo nuevamente.';
}

async function startCamera(onCode:(text:string)=>void,isCancelled:()=>boolean){
 const {Html5Qrcode,Html5QrcodeSupportedFormats:Format}=await import('html5-qrcode');
 if(isCancelled())return null;
 const scanner=new Html5Qrcode(regionId,{
  verbose:false,
  formatsToSupport:[Format.QR_CODE,Format.EAN_13,Format.EAN_8,Format.UPC_A,Format.UPC_E,Format.CODE_128,Format.CODE_39],
 });
 await scanner.start({facingMode:'environment'},{
  fps:10,
  qrbox:(width,height)=>({width:Math.max(50,Math.floor(width*.85)),height:Math.max(50,Math.floor(height*.65))}),
 },onCode,undefined);
 return scanner;
}

async function stopCamera(scanner:Html5Qrcode|null){
 if(!scanner)return;
 if(scanner.isScanning)await scanner.stop();
 scanner.clear();
}

export default function CodeScanner({label,hint,disabled,once=false,onCode}:Props){
 const [open,setOpen]=useState(false),[ready,setReady]=useState(false),[error,setError]=useState('');
 const [result,setResult]=useState<ScanResult|null>(null);
 const camera=useRef<Promise<Html5Qrcode|null>>(Promise.resolve(null));
 const last=useRef({code:'',seenAt:0});
 const active=open&&!disabled;

 const handleCode=(text:string)=>{
  const now=Date.now(),repeated=text===last.current.code&&now-last.current.seenAt<repeatAfterMs;
  last.current={code:text,seenAt:now};
  if(repeated)return;
  setResult(onCode(text));
  if(once)setOpen(false);
 };
 const latestHandler=useRef(handleCode);
 useEffect(()=>{latestHandler.current=handleCode;});

 useEffect(()=>{
  if(!active)return;
  if(!window.isSecureContext||!navigator.mediaDevices){
   setError('El navegador solo permite la cámara en una dirección HTTPS o en http://localhost:3000 en esta computadora.');
   return;
  }
  let cancelled=false;
  setError('');setReady(false);
  // Chained so a new camera never starts before the previous one has stopped.
  camera.current=camera.current.then(async()=>{
   if(cancelled)return null;
   try{
    const scanner=await startCamera(text=>{if(!cancelled)latestHandler.current(text);},()=>cancelled);
    if(!cancelled)setReady(true);
    return scanner;
   }catch(e){if(!cancelled)setError(cameraMessage(e));return null;}
  });
  return ()=>{
   cancelled=true;
   camera.current=camera.current.then(async scanner=>{
    try{await stopCamera(scanner);}catch(e){console.error('No se pudo cerrar la cámara.',e);}
    return null;
   });
  };
 },[active]);

 const toggle=()=>{setOpen(x=>!x);setResult(null);setError('');last.current={code:'',seenAt:0};};
 return <div className="scanner">
  <button type="button" className="secondary scanner-toggle" aria-expanded={active} onClick={toggle} disabled={disabled}>
   {active?<X size={20}/>:<ScanLine size={20}/>}{active?'Cerrar escáner':label}
  </button>
  {active&&<>
   {!error&&<p className="muted small">{ready?hint:'Abriendo la cámara…'}</p>}
   <div id={regionId} className="scanner-region" hidden={!!error}/>
   {error&&<p role="alert" className="notice error">{error}</p>}
   <div aria-live="polite">{result&&<p className={'notice '+(result.ok?'success':'error')}>{result.message}</p>}</div>
  </>}
 </div>;
}
