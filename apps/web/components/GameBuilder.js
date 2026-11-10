"use client";

import {useEffect, useRef, useState} from 'react';

import {Play, Square, RotateCcw, Maximize, Download, Trash2} from 'lucide-react';

import {api, useApp, Heading, ModelSelect, download} from './shared';

import {prepareGame} from './game-preview';
import Illustration from './Illustration';



function gameTitle(game){const title=game?.html?.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1];return title?title.replace(/<[^>]*>/g,'').trim().slice(0,100):game?.name||'Playground';}

const examples=['Create Snake with arrow keys, touch controls, score and increasing speed.', 'Create a memory matching game with colourful geometric cards and a move counter.', 'Create Pong against a simple computer opponent with keyboard and touch controls.'];

export default function GameBuilder() {

  const ctx=useApp();

  const [prompt,setPrompt]=useState(''),[model,setModel]=useState('adaptive'),[game,setGame]=useState(null),[saved,setSaved]=useState([]),[busy,setBusy]=useState(false),[error,setError]=useState(''),[preview,setPreview]=useState(''),[run,setRun]=useState(0),[device,setDevice]=useState('desktop'),[focus,setFocus]=useState(false),[runtimeError,setRuntimeError]=useState(''),[intent,setIntent]=useState('create');

  const controller=useRef(null),alive=useRef(true),canvas=useRef(null),sequence=useRef(0),inFlight=useRef(false);
  useEffect(()=>{const forward=e=>{const frame=canvas.current?.querySelector('iframe');if(!frame||!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' ','w','a','s','d'].includes(e.key))return;const target=e.target;if(target.closest?.('input,textarea,select,[contenteditable=true]'))return;if(!(canvas.current.parentElement.contains(target)||target===document.body||target===document.documentElement))return;e.preventDefault();frame.contentWindow?.postMessage({type:'prism-game-key',key:e.key,code:e.code,up:e.type==='keyup',repeat:e.repeat},'*');};document.addEventListener('keydown',forward);document.addEventListener('keyup',forward);return()=>{document.removeEventListener('keydown',forward);document.removeEventListener('keyup',forward);};},[]);
  useEffect(()=>{const receive=e=>{if(e.source===canvas.current?.querySelector('iframe')?.contentWindow&&e.data?.type==='prism-game-error'){setRuntimeError(String(e.data.message||'Game runtime error').slice(0,180));setPreview('');}};window.addEventListener('message',receive);return()=>window.removeEventListener('message',receive);},[]);
  useEffect(()=>{const update=()=>canvas.current?.querySelector('iframe')?.contentWindow?.postMessage({type:'prism-preview-size',fullscreen:document.fullscreenElement===canvas.current},'*');document.addEventListener('fullscreenchange',update);return()=>document.removeEventListener('fullscreenchange',update);},[]);

  useEffect(()=>{alive.current=true;return()=>{alive.current=false;controller.current?.abort();}},[]);

  async function refresh(){const r=await api('library');if(alive.current)setSaved(r.items.filter(x=>x.kind==='game'));}

  useEffect(()=>{if(ctx.ready)refresh().catch(e=>setError(e.message));},[ctx.ready]);

  async function open(id){if(inFlight.current)return;const ticket=++sequence.current;setError('');try{const r=await api('assets/'+id);if(!alive.current||ticket!==sequence.current)return;setGame(r.asset);setIntent('create');setPreview('');setPrompt('');ctx.setGameAssetId(null);}catch(e){if(alive.current)setError(e.message);}}

  useEffect(()=>{if(ctx.ready&&ctx.gameAssetId)open(ctx.gameAssetId);},[ctx.ready,ctx.gameAssetId]);

  async function generate(event){event.preventDefault();if(inFlight.current||!prompt.trim())return;const ticket=++sequence.current;inFlight.current=true;setBusy(true);setError('');setRuntimeError('');setPreview('');const abort=new AbortController();controller.current=abort;

    try{const response=await fetch('/api/games',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({prompt,provider:model,operation:intent,id:intent==='revise'?game?._id:undefined}),signal:AbortSignal.any([abort.signal,AbortSignal.timeout(180000)])});const data=await response.json();if(!response.ok)throw Error(data.error||data.detail||'Could not create the game.');if(!alive.current||ticket!==sequence.current)return;setGame(data.asset);setPrompt('');await refresh().catch(()=>ctx.notify('Game saved. Reopen Library to refresh the list.'));}

    catch(e){if(alive.current)setError(e.name==='AbortError'?'Request stopped. Check saved games before retrying; the server may have finished saving.':e.message);}

    finally{inFlight.current=false;if(alive.current)setBusy(false);}}

  async function undo(){try{const r=await api('games/'+game._id+'/undo',{});if(alive.current){setGame(r.asset);setPreview('');ctx.notify('Previous version restored and saved.');}}catch(e){if(alive.current)setError(e.message);}}

  function play(){setError('');setRuntimeError('');try{setPreview(prepareGame(game.html));setRun(x=>x+1);}catch{setError('The game could not be prepared. Try regenerating it.');}}

  async function remove(){if(!game||!confirm('Delete this saved game?'))return;try{await api('games/'+game._id,undefined,'DELETE');setGame(null);setPreview('');await refresh();}catch(e){setError(e.message);}}

  return <div className="studio-page game-builder" data-focus={focus}><Heading title="Game Builder">Describe a small 2D game. Build it, play it, then refine the rules.</Heading>

    <div className="game-layout"><form className="panel game-controls" onSubmit={generate}>

      <div className="game-intent" aria-label="Generation action"><button type="button" disabled={busy} aria-pressed={intent==='create'} onClick={()=>setIntent('create')}>New game</button><button type="button" disabled={busy||!game} aria-pressed={intent==='revise'} onClick={()=>setIntent('revise')}>Edit current game</button></div>
      <label className="field">{intent==='revise'?'What would you like to change?':'New game idea'}<textarea required rows={5} maxLength={4000} value={prompt} onChange={e=>setPrompt(e.target.value)} disabled={busy} placeholder="A space dodging game with touch controls, three lives and a score counter…"/></label>

      {intent==='create'&&<div className="game-examples" aria-label="Example game ideas">{examples.map((s,i)=><button key={s} type="button" disabled={busy} onClick={()=>setPrompt(s)}>{['Snake','Memory cards','Pong'][i]}</button>)}</div>}

      <label className="field">Coding model<ModelSelect id="game-model" value={model} onChange={setModel}/></label>

      <button className="primary" disabled={busy||!ctx.ready||!prompt.trim()}>{busy?'Building and reviewing…':intent==='revise'?'Update current game':'Generate new game'}</button>

      {busy&&<button type="button" onClick={()=>controller.current?.abort()}>Stop request</button>}



      <p className="tiny">Auto prioritizes a primary reasoning model over chat’s speed/cost routing. Each game receives a second code-review pass and saves to your Library. Play-test the result; generated code can still need fixes. No multiplayer or backend services.</p>

      {game&&<button type="button" disabled={busy} onClick={()=>{sequence.current++;setIntent('create');setGame(null);setPreview('');setPrompt('');}}>Start a new game</button>}

      <label className="field">Saved games<select value={game?._id||''} disabled={busy} onChange={e=>e.target.value&&open(e.target.value)}><option value="">Choose a game</option>{saved.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>

    </form><section className="game-workspace" aria-label="Game preview">

      <div className="game-actions"><strong>{busy?(intent==='revise'?'Updating your game…':'Creating a new game…'):gameTitle(game)}</strong><div>

        <button onClick={()=>setFocus(v=>!v)}>{focus?"Show editor":"Focus mode"}</button>
        <button disabled={!game||busy} onClick={play}><Play size={16}/> {preview?'Restart':'Play'}</button>

        <button disabled={!preview} onClick={()=>setPreview('')}><Square size={16}/> Stop</button>

        <button disabled={!preview} onClick={()=>canvas.current?.requestFullscreen().catch(()=>setError('Full screen is unavailable in this browser.'))}><Maximize size={16}/> Full screen</button>

      </div></div>

      {error&&<div className="notice" role="alert">{error}</div>}
      {busy&&<p role="status" className="notice">Generating and reviewing code. Your previous saved game stays unchanged until this succeeds. <button onClick={()=>controller.current?.abort()}>Cancel generation</button></p>}
      {runtimeError&&<div className="notice" role="alert">The game could not run: {runtimeError} <button onClick={()=>{setFocus(false);setIntent('revise');setPrompt('Fix this runtime error and preserve the requested game: '+runtimeError);setRuntimeError('');}}>Prepare a fix</button></div>}
      <div className="game-stage" data-device={device} ref={canvas}>{preview?<iframe key={run} title="Generated game — isolated preview" onLoad={e=>e.currentTarget.focus({preventScroll:true})} sandbox="allow-scripts" allow="camera 'none'; microphone 'none'; geolocation 'none'; payment 'none'; usb 'none'; clipboard-read 'none'; clipboard-write 'none'" referrerPolicy="no-referrer" srcDoc={preview}/>:<div className="game-empty"><Illustration name="games" compact/><h2>{busy?'Building and reviewing the rules…':game?'Your game is ready to try.':'Your next game starts with an idea.'}</h2><p>{game?'Choose Play to run it in an isolated preview.':'Start with Snake, Pong or a memory game, or describe your own.'}</p></div>}</div>

      <div className="game-bottom"><div className="game-devices" aria-label="Preview size">{['desktop','mobile'].map(x=><button key={x} aria-pressed={device===x} onClick={()=>setDevice(x)}>{x==='desktop'?'Desktop':'Mobile'}</button>)}</div><div>

        <button disabled={!game||busy} onClick={()=>download('prismai-game.html',prepareGame(game.html),'text/html')}><Download size={16}/> Download HTML</button>

        <button disabled={!game?.versions?.length||busy} onClick={undo}><RotateCcw size={16}/> Undo last update</button>

        <button disabled={!game||busy} onClick={remove}><Trash2 size={16}/> Delete</button>

      </div></div><p className="tiny">Preview code runs separately from your account. Network resource requests are blocked. Stop removes the running preview; focus the game to use keyboard controls.</p>

    </section></div></div>;

}

