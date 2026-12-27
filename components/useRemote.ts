'use client';
import {useEffect,useState} from 'react';
// Loads once for each path. Saving anything remounts the workspace content, which loads it again.
export function useRemote<T>(path:string){
 const [state,setState]=useState<{path:string;data?:T;failed?:boolean}|null>(null);
 useEffect(()=>{
  const controller=new AbortController();
  async function load(){
   try{
    const r=await fetch('/api/v1/'+path,{cache:'no-store',signal:controller.signal});
    if(r.status===401){window.location.assign('/login');return;}
    if(!r.ok)throw Error(path);
    const data:T=await r.json();
    if(!controller.signal.aborted)setState({path,data});
   }catch{if(!controller.signal.aborted)setState({path,failed:true});}
  }
  void load();
  return ()=>controller.abort();
 },[path]);
 const current=state?.path===path?state:null;
 return {data:current?.data??null,failed:!!current?.failed};
}
