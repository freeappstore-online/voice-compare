import { useEffect, useMemo, useState } from 'react';
import { GENERATION_API, generationResults, type GenerationRequest, type Manifest } from './platformGeneration';
const cache = new Map<string,{at:number;manifest:Manifest}>();
const EMPTY: GenerationRequest[]=[];
export function usePlatformGeneration(requests: GenerationRequest[] = EMPTY) {
  const [revision,setRevision]=useState(0);
  const [data,setData]=useState<{manifests:Record<string,Manifest>;failures:Set<string>;loading:boolean}>({manifests:{},failures:new Set(),loading:false});
  const signature=JSON.stringify(requests);
  useEffect(()=>{
    const wanted=JSON.parse(signature) as GenerationRequest[];
    const ids=[...new Set(wanted.map(r=>r.setId).filter(Boolean))];
    const controller=new AbortController();let active=true;
    const manifests:Record<string,Manifest>={}, failures=new Set<string>();
    setData({manifests:{},failures:new Set(),loading:ids.length>0});
    let next=0;
    async function worker(){
      while(next<ids.length&&!controller.signal.aborted){
        const id=ids[next++],saved=cache.get(id);
        if(saved&&Date.now()-saved.at<30000&&!revision){manifests[id]=saved.manifest;continue;}
        try{
          const response=await fetch(`${GENERATION_API}/v1/apps/voice-compare/generation/sets/${encodeURIComponent(id)}/manifest`,{signal:AbortSignal.any([controller.signal,AbortSignal.timeout(12000)])});
          if(!response.ok)throw new Error('Manifest unavailable');
          const body=await response.json() as Manifest;
          if(!Array.isArray(body.artifacts))throw new Error('Invalid manifest');
          const manifest={artifacts:body.artifacts.filter(a=>a&&typeof a.key==='string'&&typeof a.url==='string')};
          manifests[id]=manifest;cache.set(id,{at:Date.now(),manifest});
        }catch{if(!controller.signal.aborted)failures.add(id);}
      }
    }
    void Promise.all(Array.from({length:Math.min(4,ids.length)},worker)).then(()=>{if(active)setData({manifests,failures,loading:false});});
    return()=>{active=false;controller.abort();};
  },[signature,revision]);
  const results=useMemo(()=>generationResults(requests,data.manifests,data.failures),[signature,data]);
  return {results,loading:data.loading,refresh:()=>setRevision(v=>v+1)};
}
