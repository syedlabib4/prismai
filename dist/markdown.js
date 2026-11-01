// Model output is untrusted. Parse Markdown, then sanitize before inserting HTML.
window.prismRenderMarkdown=function(value){
 const source=String(value??'');
 if(!window.marked||!window.DOMPurify)return '<div class="prose">'+source.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])).replace(/\n/g,'<br>')+'</div>';
 const parsed=marked.parse(source,{gfm:true,breaks:false,async:false});
 const safe=DOMPurify.sanitize(parsed,{USE_PROFILES:{html:true},FORBID_TAGS:['img','style','iframe','form','input','button','textarea','select','video','audio','source'],FORBID_ATTR:['style','id','name'],ALLOW_DATA_ATTR:false,ALLOW_ARIA_ATTR:false});
 const template=document.createElement('template');template.innerHTML=safe;
 template.content.querySelectorAll('a').forEach(a=>{a.target='_blank';a.rel='noopener noreferrer';a.referrerPolicy='no-referrer'});
 template.content.querySelectorAll('table').forEach(table=>{const wrapper=document.createElement('div');wrapper.className='prose-table';table.replaceWith(wrapper);wrapper.appendChild(table)});
 return '<div class="prose">'+template.innerHTML+'</div>';
};
