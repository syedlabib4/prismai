export function desktopLoading(tab, { template, origin, dark, retry }) {
  const doc = tab.document;
  doc.title = 'Preparing your desktop · PrismAI';
  doc.documentElement.lang = 'en';
  doc.head.replaceChildren();
  const viewport = doc.createElement('meta');
  viewport.name = 'viewport'; viewport.content = 'width=device-width, initial-scale=1';
  const icon = doc.createElement('link'); icon.rel = 'icon'; icon.href = origin + '/favicon.svg';
  const style = doc.createElement('style');
  style.textContent = `
    :root{color-scheme:light;--bg:#f6f8fc;--surface:#fff;--ink:#19273e;--muted:#52647d;--border:#dce5f2;--blue:#2563eb}
    :root[data-dark=true]{color-scheme:dark;--bg:#080f1e;--surface:#101c30;--ink:#edf3ff;--muted:#a7b8d1;--border:#283b59;--blue:#76acff}
    *{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.6 system-ui,sans-serif;min-height:100svh;display:grid;place-items:center;padding:24px}
    main{width:min(100%,480px);text-align:center}header{display:flex;align-items:center;justify-content:center;gap:10px;font-size:23px;font-weight:700;letter-spacing:-.7px;margin-bottom:48px}header img{width:36px;height:36px}
    .monitor{width:100px;height:72px;border:2px solid var(--border);border-radius:12px;margin:0 auto 32px;background:var(--surface);position:relative;display:grid;place-items:center}.monitor:after{content:'';position:absolute;bottom:-12px;width:38px;border-bottom:3px solid var(--border)}
    .spinner{width:26px;height:26px;border:2px solid var(--border);border-top-color:var(--blue);border-radius:50%;animation:spin 1s linear infinite}h1{font-size:clamp(24px,5vw,30px);letter-spacing:-.8px;line-height:1.25;margin:0 0 14px}p{color:var(--muted);margin:0}#detail{margin-top:24px;font-size:14px}button{margin-top:24px;min-height:44px;border:0;border-radius:10px;background:#2563eb;color:white;padding:10px 24px;font:600 15px system-ui;cursor:pointer}button:focus-visible{outline:3px solid var(--blue);outline-offset:4px}footer{margin-top:40px;color:var(--muted);font-size:13px}
    @keyframes spin{to{transform:rotate(360deg)}}@media(prefers-reduced-motion:reduce){.spinner{animation:none}}
  `;
  doc.documentElement.dataset.dark = String(dark);
  doc.head.append(viewport, icon, style);
  doc.body.replaceChildren();
  const main = doc.createElement('main');
  const header = doc.createElement('header');
  const logo = doc.createElement('img'); logo.src = origin + '/favicon.svg'; logo.alt = '';
  header.append(logo, 'PrismAI');
  const monitor = doc.createElement('div'); monitor.className = 'monitor'; monitor.setAttribute('aria-hidden','true');
  const spinner = doc.createElement('div'); spinner.className = 'spinner'; monitor.append(spinner);
  const status = doc.createElement('section'); status.setAttribute('role','status'); status.setAttribute('aria-live','polite');
  const title = doc.createElement('h1'); title.textContent = 'Preparing your desktop';
  const description = doc.createElement('p'); description.textContent = `Your ${template === 'alpine' ? 'Alpine' : 'Ubuntu'} workspace will open here when it’s ready.`;
  const detail = doc.createElement('p'); detail.id = 'detail'; detail.textContent = 'Connecting to your workspace…';
  status.append(title, description, detail);
  const footer = doc.createElement('footer'); footer.textContent = 'Keep this tab open while we get things ready.';
  main.append(header, monitor, status, footer); doc.body.append(main);
  const timer = setTimeout(() => {if (!tab.closed) detail.textContent = 'Still getting things ready. Keep this tab open.';}, 15000);
  return {
    clear() { clearTimeout(timer); },
    error(message) {
      clearTimeout(timer);
      if (tab.closed) return;
      doc.title = 'Desktop could not start · PrismAI';
      spinner.remove(); monitor.textContent = '!';
      title.textContent = 'We couldn’t start your desktop';
      description.textContent = message;
      detail.textContent = 'Return to PrismAI or try launching again.';
      footer.remove();
      const button = doc.createElement('button'); button.textContent = 'Try again';
      button.addEventListener('click', () => { retry(); tab.close(); }, {once:true});
      main.append(button);
    },
  };
}
