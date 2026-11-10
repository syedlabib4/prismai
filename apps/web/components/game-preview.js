// Executable game source is isolated in an opaque-origin iframe, never in React.
export function prepareGame(source) {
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
  const policy = doc.createElement('meta'); policy.httpEquiv='Content-Security-Policy';
  policy.content=`default-src 'none'; script-src 'nonce-${nonce}'; style-src 'unsafe-inline'; img-src data:; media-src 'none'; connect-src 'none'; font-src 'none'; frame-src 'none'; worker-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'`;
  const viewport=doc.createElement('meta');viewport.name='viewport';viewport.content='width=device-width,initial-scale=1';
  doc.head.prepend(policy,viewport);
  return '<!doctype html>'+doc.documentElement.outerHTML;
}
