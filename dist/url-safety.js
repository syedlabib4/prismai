(function(){
  function unsafeURL(value){
    value=String(value).normalize('NFKC').replace(/\p{Cf}/gu,'');
    try{
      for(let i=0;i<2;i++)value=decodeURIComponent(value);
      const url=new URL(value),host=url.hostname.toLowerCase().replace(/\.$/,'');
      if(!['http:','https:'].includes(url.protocol)||url.username||url.password||value.includes('\\'))return true;
      if(host==='localhost'||/\.(?:localhost|local|internal)$/.test(host))return true;
      if(host.startsWith('[')&&/^(?:::|f[cd]|fe[89ab]|ff|2001:db8)/i.test(host.slice(1,-1)))return true;
      if(/^\d+\.\d+\.\d+\.\d+$/.test(host)){
        const [a,b,c]=host.split('.').map(Number);
        if(a===0||a===10||a===127||a>=224||a===169&&b===254||a===172&&b>=16&&b<=31||a===192&&b===168||a===100&&b>=64&&b<=127)return true;
        if(a===192&&b===0&&(c===0||c===2)||a===198&&(b===18||b===19||b===51&&c===100)||a===203&&b===0&&c===113)return true;
      }
      if(host.split('.').some(x=>x.startsWith('xn--')))return true;
      if(['bit.ly','tinyurl.com','t.co','goo.gl','is.gd'].includes(host))return true;
      if(/(?:javascript|data|file|vbscript)\s*:/i.test(value))return true;
      return /\.(?:exe|bat|cmd|ps1|scr|msi|sh)(?:[?#/]|$)/i.test(url.pathname);
    }catch{return true;}
  }
  function blockedLink(text){
    let value=String(text).normalize('NFKC').replace(/\p{Cf}/gu,'');
    try{for(let i=0;i<2;i++)value=decodeURIComponent(value);}catch{}
    const urls=value.match(/(?:https?:\/\/|(?:javascript|data|file|vbscript):|www\.)[^\s<>"']+/gi)||[];
    return urls.some(raw=>{const url=raw.replace(/[.,;!]+$/,'');return unsafeURL(/^www\./i.test(url)?'https://'+url:url);});
  }
  if(typeof module!=='undefined')module.exports={unsafeURL,blockedLink};
})();
