import { cloneElement, useEffect, useId, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { initApp } from '@freeappstore/sdk';
import { Badge, Card, PageHeader, Shell, useOnline, type NavItem } from '@freeappstore/sdk/ui';
import rawCatalog from './data/catalog.json';
import { matchingVoices, type Catalog, type Clip, type Model } from './catalog';
import { Player, type Playback } from './playback';
import { usePlatformGeneration } from './usePlatformGeneration';
import { PlatformCoverage } from './PlatformCoverage';

const catalog = rawCatalog as Catalog;
export const fas = initApp({ appId: 'voice-compare' });
const nav: NavItem[] = [
  { label: 'Compare', href: '/', title: 'Compare voices', icon: <Icon path="M9 18V5l12-2v13M9 8l12-2M9 18c0 2-6 4-6 1s6-3 6-1m12-2c0 2-6 4-6 1s6-3 6-1" /> },
  { label: 'Models', href: '/models', title: 'Models & sources', icon: <Icon path="M4 4h7v7H4zM14 4h7v7h-7zM4 14h7v7H4zM14 14h7v7h-7z" /> },
  { label: 'Research', href: '/research', title: 'Public research', icon: <Icon path="M4 4h7l2 2h7v15h-7l-2-2H4zM12 7v11" /> },
];
function Icon({path}: {path:string}) { return <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={path}/></svg>; }
function Button({children,onClick,disabled=false,active=false,label}: {children:ReactNode;onClick:()=>void;disabled?:boolean;active?:boolean;label?:string}) {
  return <button type="button" aria-label={label} onClick={onClick} disabled={disabled} className={`inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-xl border px-4 py-2 text-sm font-bold touch-manipulation focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-50 ${active?'border-accent bg-accent text-paper':'border-line-strong bg-paper text-ink hover:bg-accent-soft'}`}>{children}</button>;
}
const fieldClass='min-h-11 w-full min-w-0 rounded-xl border border-line-strong bg-paper px-3 py-2 text-[max(16px,1rem)] text-ink focus-visible:outline-2 focus-visible:outline-accent';
function Field({label,children}: {label:string;children:ReactElement<{id?:string}>}) { const id=useId();return <div className="grid min-w-0 gap-2 text-sm font-semibold text-muted"><label htmlFor={id}>{label}</label>{cloneElement(children,{id})}</div>; }
export default function App() {
  const [path,setPath]=useState(location.pathname);
  const [languageId,setLanguageId]=useState(catalog.languages[0]?.id ?? 'zh');
  const [sampleId,setSampleId]=useState('');
  useEffect(()=>{const sync=()=>setPath(location.pathname);window.addEventListener('popstate',sync);return()=>window.removeEventListener('popstate',sync);},[]);
  const navigate=(href:string)=>{history.pushState(null,'',href);setPath(location.pathname);};
  return <Shell app={fas} appName="Voice Compare" nav={nav} navPlacement="bottom" onNavigate={navigate} about="Listen side by side to fleet voices and public TTS demos, with source text and English translations. No account or API key needed. Samples keep their original sources and licenses."><div className="mx-auto w-full max-w-6xl px-4 py-5 sm:px-6 sm:py-6">{path==='/models'?<Models/>:path==='/research'?<Research/>:<Compare languageId={languageId} sampleId={sampleId} setLanguageId={setLanguageId} setSampleId={setSampleId}/>}</div></Shell>;
}
function Compare({languageId,sampleId,setLanguageId,setSampleId}: {languageId:string;sampleId:string;setLanguageId:(id:string)=>void;setSampleId:(id:string)=>void}) {
  const language=catalog.languages.find(l=>l.id===languageId)??catalog.languages[0];
  const sample=language?.samples.find(s=>s.id===sampleId)??language?.samples.find(s=>s.difficulty==='challenging')??language?.samples[0];
  const generated=usePlatformGeneration(sample?.requests);
  const availableClips=[...(sample?.clips??[]),...generated.results.flatMap(r=>r.clip?[r.clip]:[])];
  const waiting=generated.results.filter(r=>r.status!=='ready');
  const [rate,setRate]=useState(1),[filter,setFilter]=useState('all');
  const [playback,setPlayback]=useState<Playback>({id:null,phase:'idle'});
  const [speech,setSpeech]=useState<'idle'|'playing'|'paused'>('idle');
  const [speechError,setSpeechError]=useState(''),[voiceId,setVoiceId]=useState('');
  const [allVoices,setAllVoices]=useState<SpeechSynthesisVoice[]>([]);
  const [speechSupported]=useState(()=>typeof speechSynthesis!=='undefined');
  const speechTimer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined),speechRequest=useRef(0);
  const player=useRef<Player|null>(null);
  if(!player.current)player.current=new Player(setPlayback);
  const online=useOnline(),voices=language?matchingVoices(allVoices,language.locale):[];
  const voice=voices.find(v=>v.voiceURI===voiceId)??voices[0];
  const stopSpeech=()=>{++speechRequest.current;clearTimeout(speechTimer.current);if(speechSupported)speechSynthesis.cancel();setSpeech('idle');};
  const stop=()=>{player.current?.stop();stopSpeech();setSpeechError('');};
  useEffect(()=>{
    if(!speechSupported)return;
    const refresh=()=>setAllVoices(speechSynthesis.getVoices());refresh();
    speechSynthesis.addEventListener('voiceschanged',refresh);
    return()=>speechSynthesis.removeEventListener('voiceschanged',refresh);
  },[speechSupported]);
  useEffect(()=>{stop();return()=>{player.current?.stop();++speechRequest.current;clearTimeout(speechTimer.current);if(speechSupported)speechSynthesis.cancel();};},[language?.id,sample?.id]);
  useEffect(()=>{player.current?.speed(rate);},[rate]);
  function speak() {
    player.current?.stop();setSpeechError('');
    if(!speechSupported||!voice||!sample)return;
    if(speech==='playing'){clearTimeout(speechTimer.current);speechSynthesis.pause();setSpeech('paused');return;}
    if(speech==='paused'){speechSynthesis.resume();setSpeech('playing');return;}
    stopSpeech();const request=++speechRequest.current;
    const utterance=new SpeechSynthesisUtterance(sample.text);utterance.voice=voice;utterance.lang=voice.lang;utterance.rate=rate;
    const fail=()=>{if(request!==speechRequest.current)return;++speechRequest.current;clearTimeout(speechTimer.current);speechSynthesis.cancel();setSpeech('idle');setSpeechError('Device speech could not start or finish. Try again, or choose another installed voice.');};
    utterance.onstart=()=>{if(request===speechRequest.current){clearTimeout(speechTimer.current);speechTimer.current=setTimeout(fail,Math.max(30000,sample.text.length*1500/rate));}};
    utterance.onend=()=>{if(request===speechRequest.current){clearTimeout(speechTimer.current);setSpeech('idle');}};utterance.onerror=fail;
    speechTimer.current=setTimeout(fail,7000);setSpeech('playing');speechSynthesis.speak(utterance);
  }
  if(!language||!sample)return <PageHeader title="No samples available" description="The sample catalog is empty. Please try again later."/>;
  const models=catalog.models.filter(m=>availableClips.some(c=>c.modelId===m.id)||sample.requests?.some(r=>r.modelId===m.id));
  const clips=availableClips.filter(c=>filter==='all'||c.modelId===filter);
  return <div className="grid gap-5">
    <div className="sr-only"><PageHeader title="Compare voices"/></div>
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[1fr_2fr_1fr]">
      <Field label="Language"><select className={fieldClass} value={language.id} onChange={e=>{setLanguageId(e.target.value);setSampleId('');setFilter('all');}}>{catalog.languages.map(l=><option key={l.id} value={l.id}>{l.name}</option>)}</select></Field>
      <Field label="Passage"><select className={fieldClass} value={sample.id} onChange={e=>{setSampleId(e.target.value);setFilter('all');}}>{language.samples.map((s,i)=><option key={s.id} value={s.id}>{s.difficulty==='challenging'?'Challenging · ':''}{s.title||`${i+1}. ${s.translation||s.text}`}</option>)}</select></Field>
      <Field label="Playback speed"><select className={fieldClass} value={rate} onChange={e=>{stopSpeech();setRate(Number(e.target.value));}}>{[.75,.9,1,1.1,1.25].map(r=><option key={r} value={r}>{r===1?'Original speed':`${r}×`}</option>)}</select></Field>
    </div>
    <Card className="bg-accent-soft">
      <div className="flex flex-wrap items-center justify-between gap-3"><span className="text-xs font-bold uppercase tracking-widest text-accent-deep">Listen to the same passage</span><div className="flex flex-wrap gap-2">{sample.difficulty==='challenging'&&<Badge variant="warning">Challenging</Badge>}<Badge>{generated.loading?'Checking recordings':`${availableClips.length} recordings ready`}</Badge></div></div>
      {sample.title&&<h2 className="mt-4 text-lg font-bold text-ink">{sample.title}</h2>}
      <p lang={language.locale} dir="auto" className="my-4 text-2xl font-semibold leading-relaxed text-ink sm:text-3xl">{sample.text}</p>
      {sample.pinyin&&<p className="mb-3 text-sm leading-relaxed text-muted">{sample.pinyin}</p>}
      {sample.translation!==sample.text&&<p className="text-base leading-relaxed text-ink">{sample.translation}</p>}
      {sample.difficulty==='challenging'&&<p className="mt-3 text-sm font-semibold text-ink">Raw input is intentional. Text and translations show the intended wording, not a verified transcript. Current FAS native frontends may omit words or numbers; compare missing content too.</p>}
      {sample.difficulty==='challenging'&&language.id==='es'&&!!sample.requests?.length&&<p className="mt-2 text-sm text-muted">Spanish requests are accepted, but current native pronunciation coverage is incomplete.</p>}
      {sample.listenFor&&sample.listenFor.length>0&&<div className="mt-4 text-sm"><p className="font-bold text-ink">Listen for</p><ul className="mt-2 list-inside list-disc space-y-1 text-muted">{sample.listenFor.map(cue=><li key={cue}>{cue}</li>)}</ul></div>}
      {sample.notes&&<p className="mt-3 text-sm text-muted">{sample.notes}</p>}{sample.sourceUrl&&<a href={sample.sourceUrl} target="_blank" rel="noreferrer" className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-accent underline">Original text & attribution ↗</a>}
    </Card>
    {!!sample.requests?.length&&<div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-panel p-3"><p role="status" className="text-sm text-muted">{generated.loading?'Checking FAS recordings…':`${generated.results.filter(r=>r.status==='ready').length} of ${sample.requests.length} FAS recordings published. Requests wait for a contributing device; publication does not imply listener review.`}</p><Button onClick={()=>{stop();generated.refresh();}} disabled={generated.loading}>Refresh recordings</Button></div>}
    {sample.difficulty==='challenging'&&!sample.requests?.length&&<p className="rounded-xl border border-line bg-panel p-3 text-sm text-muted">FAS generation is not currently supported for this language. Try the passage with an installed device voice. Existing public demos remain available in the Passage list.</p>}
    {!online&&<p role="status" className="rounded-xl border border-line bg-panel p-3 text-sm text-muted">You’re offline. Downloaded samples may play; remote recordings need a connection. Installed device voices may still work.</p>}
    <div className="flex flex-wrap items-end justify-between gap-3"><p className="text-sm text-muted">Play a voice, then another to compare. Starting one stops the other.</p><div className="w-full sm:w-64"><Field label="Show recordings"><select className={fieldClass} value={filter} onChange={e=>{stop();setFilter(e.target.value);}}><option value="all">All voices</option>{models.map(m=><option key={m.id} value={m.id}>{m.name} {m.voice??''}</option>)}</select></Field></div></div>
    <div className="grid items-stretch gap-4 md:grid-cols-2 xl:grid-cols-3">
      {clips.map((clip,index)=>{const model=catalog.models.find(m=>m.id===clip.modelId);return <VoiceCard key={clip.id} clip={clip} model={model} index={index} playback={playback} play={()=>{stopSpeech();setSpeechError('');void player.current?.toggle(clip.id,clip.url,rate);}}/>;})}
      {waiting.filter(r=>filter==='all'||r.request.modelId===filter).map(r=>{const model=catalog.models.find(m=>m.id===r.request.modelId);return <Card key={r.request.modelId} className="flex flex-col gap-3"><Badge variant="warning">{generated.loading?'Checking recording':r.status==='error'?'Status unavailable':r.status==='unrequested'?'Not requested yet':'Waiting for recording'}</Badge><h2 className="text-xl font-bold">{model?.name??r.request.modelId}</h2><p className="text-sm text-muted">{[model?.version,model?.voice].filter(Boolean).join(' · ')}</p><p className="text-sm text-muted">{r.status==='error'?'The public manifest could not be checked. Refresh to try again.':r.status==='unrequested'?'This passage has not been submitted to FAS yet.':generated.loading?'Checking whether FAS has published this recording.':'No published audio is available for this voice and passage yet. A request is not a recording.'}</p><Button disabled onClick={()=>{}}>Recording unavailable</Button></Card>;})}
      <Card className="flex flex-col gap-4 border-dashed">
        <div><p className="text-xs font-bold uppercase tracking-wider text-muted">On your device</p><h2 className="mt-2 text-lg font-bold">Browser voice</h2><p className="mt-2 text-sm leading-relaxed text-muted">Compare your installed voice with the recordings.</p></div>
        {voices.length>0?<Field label="Installed voice"><select className={fieldClass} value={voice?.voiceURI??''} onChange={e=>{stopSpeech();setVoiceId(e.target.value);setSpeechError('');}}>{voices.map(v=><option key={v.voiceURI} value={v.voiceURI}>{v.name} · {v.lang}{v.localService?' · local':' · online'}</option>)}</select></Field>:<p className="text-sm text-muted">{speechSupported?'No matching voice is currently available. Install a voice for this language in your device’s speech settings.':'This browser does not support device speech.'}</p>}
        {voice&&!voice.localService&&<p className="text-xs text-muted">This voice may send the passage to your device’s speech provider.</p>}
        <div className="mt-auto"><Button onClick={speak} disabled={!voice} active={speech==='playing'} label={`${speech==='playing'?'Pause':speech==='paused'?'Resume':'Play'} browser voice`}>{speech==='playing'?'Ⅱ Pause':speech==='paused'?'▶ Resume':'▶ Play device voice'}</Button></div>
        {speechError&&<p role="alert" className="text-sm text-danger">{speechError}</p>}
      </Card>
    </div>
    <p className="text-xs leading-relaxed text-muted">Fleet voices and public demos · Catalog checked {catalog.updatedAt}. Recordings retain their original pacing and volume. These samples support your own listening comparison; they are not a quality ranking.</p>
  </div>;
}
function VoiceCard({clip,model,index,playback,play}: {clip:Clip;model?:Model;index:number;playback:Playback;play:()=>void}) {
  const current=playback.id===clip.id,playing=current&&playback.phase==='playing',loading=current&&playback.phase==='loading',paused=current&&playback.phase==='paused';
  const label=playing?'Pause':paused?'Resume':loading?'Loading…':'Play sample';
  return <Card className={`flex min-w-0 flex-col gap-4 ${playing?'border-accent':''}`}>
    <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-xs font-bold text-muted">VOICE {String(index+1).padStart(2,'0')}</span><Badge variant={clip.kind==='reproduced'?'warning':'default'}>{clip.kind==='reproduced'?'App reproduction':clip.kind==='official'?'Public demo':clip.kind==='platform'?'FAS generated':'Fleet recording'}</Badge></div>
    <div><h2 className="text-xl font-bold">{model?.name??clip.modelId}</h2><p className="mt-1 text-sm text-muted">{[model?.version,model?.voice].filter(Boolean).join(' · ')}</p></div>
    <div className="mt-auto flex flex-wrap items-center gap-3"><Button onClick={play} active={playing} disabled={loading} label={`${label} ${model?.name??clip.modelId} ${model?.voice??''}`}>{playing?'Ⅱ':'▶'} {label}</Button><a href={clip.url} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center text-sm font-semibold text-accent underline underline-offset-4">Audio file ↗</a></div>
    {current&&playback.phase==='error'&&<p role="alert" className="text-sm text-danger">{playback.message}</p>}
    <details className="border-t border-line pt-3 text-sm text-muted"><summary className="cursor-pointer py-2 font-semibold">Sample details</summary><p className="my-2">{clip.sourceLabel??model?.description??'Published voice recording.'}</p>{(clip.sourceUrl??model?.sourceUrl)&&<a className="inline-flex min-h-11 items-center text-accent underline" href={clip.sourceUrl??model?.sourceUrl} target="_blank" rel="noreferrer">Source & provenance ↗</a>}{model?.modelCardUrl&&<a href={model.modelCardUrl} target="_blank" rel="noreferrer" className="flex min-h-11 items-center text-accent underline">Model card & license ↗</a>}</details>
  </Card>;
}
function Models() {
  return <div className="grid gap-5"><div className="sr-only"><PageHeader title="Models & sources"/></div><p className="text-sm text-muted">A listening library of fleet voices and public demos. Coverage varies by model and language; this is not a directory of every TTS model.</p><PlatformCoverage/><div className="grid gap-4 md:grid-cols-2">{catalog.models.map(m=><Card key={m.id}><h2 className="text-lg font-bold">{m.name}</h2><p className="mt-1 text-sm text-accent">{[m.version,m.voice].filter(Boolean).join(' · ')}</p><p className="mt-3 text-sm leading-relaxed text-muted">{m.description}</p>{m.fleet&&m.fleet.length>0&&<p className="mt-3 text-sm text-muted">Used in: {m.fleet.join(', ')}</p>}{m.license&&<p className="mt-3 text-xs text-muted">License: {m.license}</p>}<p className="mt-3 text-xs text-muted">Samples: {catalog.languages.filter(l=>l.samples.some(s=>s.clips.some(c=>c.modelId===m.id))).map(l=>l.name).join(', ')||'None yet'}</p>{catalog.languages.some(l=>l.samples.some(s=>s.requests?.some(r=>r.modelId===m.id)))&&<p className="mt-2 text-xs text-muted">FAS challenge requests: {catalog.languages.filter(l=>l.samples.some(s=>s.requests?.some(r=>r.modelId===m.id))).map(l=>l.name).join(', ')}. Check Compare for published recordings.</p>}{m.sourceUrl&&<a href={m.sourceUrl} target="_blank" rel="noreferrer" className="mt-3 inline-flex min-h-11 items-center text-sm font-semibold text-accent underline">Model / implementation ↗</a>}{m.modelCardUrl&&<a href={m.modelCardUrl} target="_blank" rel="noreferrer" className="flex min-h-11 items-center text-sm font-semibold text-accent underline">Model card & license ↗</a>}</Card>)}</div></div>;
}
const research=[
  {name:'Open TTS Leaderboard',description:'Compare published speech accuracy and inference measurements across languages. Select the language you need. Accuracy scores do not measure every aspect of naturalness.',url:'https://huggingface.co/spaces/hf-audio/open_tts_leaderboard'},
  {name:'TTS Arena',description:'Blind listening comparisons and public human preference rankings. Select your language: the main board uses English prompts. Voting requires an eligible Hugging Face account.',url:'https://huggingface.co/spaces/TTS-AGI/TTS-Arena-V2'},
  {name:'CN-NewsTTS Bench',description:'Chinese pronunciation research focused on challenging news text, numbers, symbols and mixed language input. Useful when those cases matter to your app.',url:'https://github.com/Jayden-X-L/cn-news-tts-bench/blob/main/README.en.md'},
];
function Research() { return <div className="grid gap-5"><div className="sr-only"><PageHeader title="Public research"/></div><p className="text-sm text-muted">Use existing research to narrow your shortlist, then listen to the voices that suit your product.</p>{research.map(r=><Card key={r.name}><h2 className="text-xl font-bold">{r.name}</h2><p className="my-3 text-sm leading-relaxed text-muted">{r.description}</p><a href={r.url} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center font-semibold text-accent underline underline-offset-4">Open comparison ↗</a></Card>)}<p className="text-sm text-muted">A model’s voice, pronunciation front end, quantization, speed and runtime can all change the result. Public benchmarks may use different settings from the recordings here. No new benchmark scores are claimed.</p></div>; }
