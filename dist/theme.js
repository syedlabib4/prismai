// Apply before styles paint; keep the preference local to this browser.
(function(){
 let mode='system';try{mode=localStorage.getItem('prism-theme')||'system'}catch{}
 const media=matchMedia('(prefers-color-scheme: dark)');
 function apply(){const dark=mode==='dark'||mode==='system'&&media.matches;document.documentElement.dataset.theme=dark?'dark':'light';document.documentElement.style.colorScheme=dark?'dark':'light';document.querySelector('meta[name="theme-color"]')?.setAttribute('content',dark?'#10121c':'#f5f6fa');const button=document.getElementById('theme-toggle');if(button){button.innerHTML=dark?'<span aria-hidden="true">☀</span><span class="theme-label">Light mode</span>':'<span aria-hidden="true">☾</span><span class="theme-label">Dark mode</span>';button.setAttribute('aria-label',dark?'Switch to light theme':'Switch to dark theme');button.setAttribute('aria-pressed',String(dark))}window.dispatchEvent(new CustomEvent('prism-theme-change',{detail:{dark}}))}
 window.prismTheme={apply,set(value){mode=value;try{localStorage.setItem('prism-theme',mode)}catch{}apply()}};
 media.addEventListener('change',apply);apply();
 document.addEventListener('DOMContentLoaded',()=>{const button=document.createElement('button');button.id='theme-toggle';button.type='button';button.onclick=()=>window.prismTheme.set(document.documentElement.dataset.theme==='dark'?'light':'dark');document.querySelector('.header-right')?.prepend(button);apply()});
})();
