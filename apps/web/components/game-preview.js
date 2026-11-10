// Executable game source is isolated in an opaque-origin iframe, never in React.
export function prepareGame(source) {
  source=String(source).replace(/\r\n?/g,'\n');
  if (source.includes('const cols = 20, rows = 20;') && source.includes("overlay.classList.remove('hidden')")) {
    source=source.replace('    paused = false;\n    gameOver = false;', '    paused = true;\n    gameOver = false;')
      .replace("pauseBtn.textContent = 'Pause';", "pauseBtn.textContent = 'Start';")
      .replace('    if (gameOver) return;\n    let nd;', "    if (gameOver) return;\n    if(e.key.startsWith('Arrow')){e.preventDefault();paused=false;pauseBtn.textContent='Pause';}\n    let nd;")
      .replace("      e.preventDefault();\n      const d = btn.dataset.dir;", "      e.preventDefault();\n      if(gameOver)return;paused=false;pauseBtn.textContent='Pause';\n      const d = btn.dataset.dir;");
  }
  if (source.includes('const GRID = 20;') && source.includes('const initGame = () => {') && source.includes('const loop = (ts) => {')) {
    source = source.replace('const GRID = 20;', 'const GRID = 20; let prismFrameId=null;')
      .replace('const initGame = () => {', 'const initGame = () => { if(prismFrameId!==null)cancelAnimationFrame(prismFrameId);')
      .replaceAll('requestAnimationFrame(loop)', 'prismFrameId=requestAnimationFrame(loop)');
  }
  // Repair the exact legacy generator defects without rewriting unrelated games.
  source = source.replace('ctx.fillText(v,r*cellSize+cellSize/2,c*cellSize+cellSize/2)', 'ctx.fillText(v,c*cellSize+cellSize/2,r*cellSize+cellSize/2)')
    .replace('const x=Math.floor((e.clientX-rect.left)/cellSize);const y=Math.floor((e.clientY-rect.top)/cellSize);return y*3+x;', 'const x=Math.floor((e.clientX-rect.left-canvas.clientLeft)*canvas.width/canvas.clientWidth/cellSize);const y=Math.floor((e.clientY-rect.top-canvas.clientTop)*canvas.height/canvas.clientHeight/cellSize);if(x<0||x>2||y<0||y>2)return -1;return y*3+x;')
    .replace('function update(){const result=checkWin();', "function update(){if(state!=='playing')return;const result=checkWin();")
    .replace("function markCell(idx){if(idx<0||idx>8||board[idx])return;", "function markCell(idx){if(state!=='playing'||paused||idx<0||idx>8||board[idx])return;")
    .replace("window.addEventListener('resize',resizeCanvas)","window.addEventListener('resize',()=>{resizeCanvas();draw();})");
  source = source.replace("window.addEventListener('keydown',e=>{switch(e.key){case'ArrowUp':setDir('up');break;case'ArrowDown':setDir('down');break;case'ArrowLeft':setDir('left');break;case'ArrowRight':setDir('right');break;}});}","window.addEventListener('keydown',e=>{if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key))e.preventDefault();switch(e.key){case'ArrowUp':setDir('up');break;case'ArrowDown':setDir('down');break;case'ArrowLeft':setDir('left');break;case'ArrowRight':setDir('right');break;}});");
  if (source.includes("if((dir==='up'||dir==='down')&&nd==='up'||nd==='down'")) source=source.replace(/function setDir\(nd\)\{[^}]*\}/, "function setDir(nd){if(!['up','down','left','right'].includes(nd))return;if((dir==='up'&&nd==='down')||(dir==='down'&&nd==='up')||(dir==='left'&&nd==='right')||(dir==='right'&&nd==='left'))return;dir=nd;}");
  const doc = new DOMParser().parseFromString(source, 'text/html');
  doc.querySelectorAll('iframe,frame,frameset,object,embed,base,meta,link,form,foreignObject,script[src]').forEach(n=>n.remove());
  const nonce = Array.from(crypto.getRandomValues(new Uint8Array(18)),v=>v.toString(16).padStart(2,'0')).join('');
  for (const node of doc.querySelectorAll('*')) {
    for (const attr of [...node.attributes]) {
      if (/^on/i.test(attr.name) || ['srcdoc','action','formaction','target','ping','nonce'].includes(attr.name)) node.removeAttribute(attr.name);
      if (['href','src','xlink:href','poster'].includes(attr.name) && !/^(?:#|data:image\/(?:png|jpeg|webp);base64,)/i.test(attr.value)) node.removeAttribute(attr.name);
    }
  }
  for (const script of doc.querySelectorAll('script')) {
    if (script.type && script.type !== 'text/javascript') script.remove();
    else script.setAttribute('nonce',nonce);
  }
  const sizing = doc.createElement('style');
  // Author display:flex/grid rules must not defeat semantic hidden states.
  sizing.textContent = 'html[data-prism-fullscreen=true],html[data-prism-fullscreen=true] body{width:100%;min-height:100dvh;margin:0;box-sizing:border-box}html[data-prism-fullscreen=true] #gameContainer{max-width:none;width:100%;min-height:100dvh;display:flex;flex-direction:column;align-items:center;justify-content:center}html[data-prism-fullscreen=true] #gameContainer canvas{width:min(calc(100vw - 32px),calc(100dvh - 220px));height:auto}html[data-prism-fullscreen=true] #game[role=grid]{max-width:none;width:min(calc(100vw - 32px),calc(100dvh - 200px))}';
  const bridge = doc.createElement('script'); bridge.setAttribute('nonce',nonce);
  sizing.textContent += 'body{font-family:system-ui,sans-serif!important}button:not(.cell):not([role=gridcell]){min-height:44px;border:1px solid #42638f!important;border-radius:10px!important;background:#172d4a!important;color:#f0f6ff!important;font:600 14px system-ui!important;padding:10px 16px!important;cursor:pointer}button:focus-visible{outline:3px solid #65b5ff!important;outline-offset:3px}#controls{margin:6px 0!important}#instructions{font-size:13px;margin:4px 0!important}#instructions p{margin:4px!important}#touchControls{gap:6px;margin:8px 0!important}.dirBtn{width:44px!important;height:44px!important;font-size:20px!important;padding:0!important}h1{font-size:clamp(20px,3vw,28px)!important;margin:8px 0!important}canvas{border-radius:12px}';
  bridge.textContent = "window.addEventListener('error',e=>parent.postMessage({type:'prism-game-error',message:String(e.message).slice(0,180)},'*'));window.addEventListener('message',e=>{if(e.source===parent&&e.data&&e.data.type==='prism-preview-size'){document.documentElement.dataset.prismFullscreen=String(e.data.fullscreen===true);requestAnimationFrame(()=>window.dispatchEvent(new Event('resize')));}});window.addEventListener('load',()=>{const c=document.querySelector('canvas');if(!c)return;const resize=()=>{const r=c.getBoundingClientRect();const other=Math.max(0,document.body.scrollHeight-r.height);const ratio=c.width/c.height;const w=Math.max(120,Math.min(innerWidth-32,(innerHeight-other-24)*ratio));c.style.width=w+'px';c.style.height=w/ratio+'px';};resize();window.addEventListener('resize',resize);});";
  sizing.textContent += '[hidden]{display:none!important}#overlay[role=dialog]:not(.hidden):not([hidden]){display:flex!important}#controls button[data-dir]{display:inline-flex!important;align-items:center;justify-content:center}';
  bridge.textContent += "const prismMovementKeys=['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' ','w','a','s','d'];const prismDismiss=()=>{const n=document.getElementById('instructions');if(n)n.hidden=true;};window.addEventListener('keydown',e=>{if(prismMovementKeys.includes(e.key)&&!['INPUT','TEXTAREA','SELECT'].includes(e.target.tagName)){e.preventDefault();prismDismiss();}},{capture:true});document.addEventListener('pointerdown',e=>{if(e.target.closest('canvas,[data-dir],.cell,[role=gridcell]'))prismDismiss();},{capture:true});window.addEventListener('message',e=>{if(e.source!==parent||e.data?.type!=='prism-game-key'||!prismMovementKeys.includes(e.data.key))return;document.dispatchEvent(new KeyboardEvent(e.data.up?'keyup':'keydown',{key:e.data.key,code:e.data.code,bubbles:true,cancelable:true,repeat:!!e.data.repeat}));});";
  doc.head.append(sizing,bridge);
  const policy = doc.createElement('meta'); policy.httpEquiv='Content-Security-Policy';
  policy.content=`default-src 'none'; script-src 'nonce-${nonce}'; style-src 'unsafe-inline'; img-src data:; media-src 'none'; connect-src 'none'; font-src 'none'; frame-src 'none'; worker-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'`;
  const viewport=doc.createElement('meta');viewport.name='viewport';viewport.content='width=device-width,initial-scale=1';
  doc.head.prepend(policy,viewport);
  return '<!doctype html>'+doc.documentElement.outerHTML;
}
