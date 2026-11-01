// Data labels are escaped before they enter SVG/HTML; generated markup is local.
window.prismChart=function(values,labels,type){
 const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const number=n=>new Intl.NumberFormat('en',{maximumFractionDigits:2}).format(n);
 const colors=['#7460d5','#2e9f88','#db9341','#c26992','#4b88c5','#8b68ad','#479bb0','#9b8541','#aa6660','#536bc1','#608347','#bd7b52'];
 if(!values.length)return '<p>No numeric observations.</p>';
 if(type==='pie'&&values.some(v=>v<0))type='bar';
 if(type==='pie'){
  const total=values.reduce((a,b)=>a+b,0);if(total<=0)return '<p>A pie chart requires a positive total.</p>';
  let angle=-Math.PI/2,paths='';
  values.forEach((v,i)=>{if(!v)return;const next=angle+v/total*Math.PI*2,color=colors[i%colors.length],title=esc(`${labels[i]}: ${number(v)} (${(v/total*100).toFixed(1)}%)`);
   paths+=v===total?`<circle cx="180" cy="180" r="140" fill="${color}"><title>${title}</title></circle>`:`<path d="M180 180 L${180+140*Math.cos(angle)} ${180+140*Math.sin(angle)} A140 140 0 ${next-angle>Math.PI?1:0} 1 ${180+140*Math.cos(next)} ${180+140*Math.sin(next)} Z" fill="${color}" stroke="white" stroke-width="2"><title>${title}</title></path>`;angle=next;});
  return `<div class="pie-layout"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 360" role="img" aria-label="Pie chart with ${values.length} categories">${paths}<circle cx="180" cy="180" r="83" fill="white"/><text x="180" y="173" text-anchor="middle" fill="#7a8292" font-size="13">Total</text><text x="180" y="200" text-anchor="middle" fill="#202732" font-size="22" font-weight="600">${number(total)}</text></svg><div class="pie-legend">${values.map((v,i)=>`<div><span class="legend-dot" style="background:${colors[i%colors.length]}"></span><span>${esc(labels[i])}</span><strong>${number(v)}</strong><span>${(v/total*100).toFixed(1)}%</span></div>`).join('')}</div></div>`;
 }
 const width=Math.max(760,values.length*70+110),height=420,left=85,right=25,top=45,bottom=100,plotH=height-top-bottom,plotW=width-left-right;
 const rawMin=Math.min(0,...values),rawMax=Math.max(0,...values),span=rawMax-rawMin||1,power=10**Math.floor(Math.log10(span/5)),ratio=span/5/power,step=(ratio<=1?1:ratio<=2?2:ratio<=5?5:10)*power,min=Math.floor(rawMin/step)*step,max=Math.max(min+step,Math.ceil(rawMax/step)*step),range=max-min;
 const y=v=>top+(max-v)/range*plotH,x=i=>left+(i+.5)*plotW/values.length,barW=Math.min(48,plotW/values.length*.65);
 let parts='';for(let i=0;i<=Math.round(range/step);i++){const value=min+i*step,py=y(value);parts+=`<line x1="${left}" y1="${py}" x2="${width-right}" y2="${py}" stroke="#ebeaf2"/><text x="${left-12}" y="${py+4}" text-anchor="end" font-size="12" fill="#7a8292">${number(value)}</text>`;}
 parts+=`<line x1="${left}" y1="${y(0)}" x2="${width-right}" y2="${y(0)}" stroke="#c5bfd9"/>`;
 if(type==='line')parts+=`<path d="${values.map((v,i)=>(i?'L':'M')+x(i)+' '+y(v)).join(' ')}" fill="none" stroke="#7460d5" stroke-width="3" stroke-linejoin="round"/>`;
 values.forEach((v,i)=>{const title=esc(labels[i]+': '+number(v));parts+=type==='line'?`<circle cx="${x(i)}" cy="${y(v)}" r="5" fill="#7460d5" stroke="white" stroke-width="2"><title>${title}</title></circle>`:`<rect x="${x(i)-barW/2}" y="${Math.min(y(v),y(0))}" width="${barW}" height="${Math.max(1,Math.abs(y(v)-y(0)))}" rx="4" fill="${v<0?'#c26992':'#8874d8'}"><title>${title}</title></rect>`;
 parts+=`<text x="${x(i)}" y="${v>=0?y(v)-12:y(v)+18}" text-anchor="middle" font-size="11" fill="#514967">${number(v)}</text><text transform="translate(${x(i)},${height-bottom+23}) rotate(-35)" text-anchor="end" font-size="12" fill="#697080">${esc(labels[i])}</text>`;});
 return `<div class="chart-scroll"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" style="min-width:${width}px;width:100%;height:420px;background:white;font-family:Arial,sans-serif" role="img" aria-label="${type} chart, all ${values.length} observations">${parts}</svg></div>`;
};
window.prismFormattedText=function(text){
 const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const inline=s=>esc(s).replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>');const lines=String(text).split('\n');let out='',table=[];
 const flush=()=>{if(!table.length)return;const rows=table.filter(l=>!/^\s*\|?[\s:|-]+\|?\s*$/.test(l)).map(l=>l.trim().replace(/^\||\|$/g,'').split('|'));out+='<div class="table-scroll"><table>'+rows.map((cells,i)=>'<tr>'+cells.map(c=>`<${i?'td':'th'}>${inline(c.trim())}</${i?'td':'th'}>`).join('')+'</tr>').join('')+'</table></div>';table=[]};
 for(const line of lines){if(/^\s*\|.*\|\s*$/.test(line)){table.push(line);continue}flush();if(!line.trim())continue;out+=/^#{1,4}\s/.test(line)?`<h3>${inline(line.replace(/^#{1,4}\s+/,''))}</h3>`:`<p>${inline(line)}</p>`}flush();return '<div class="formatted-insights">'+out+'</div>';
};
