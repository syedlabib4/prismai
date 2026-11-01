// Fit only on a development split; evaluate on separate held-out labels.
function validate(rows){if(!Array.isArray(rows)||rows.length<2||rows.some(r=>!Number.isFinite(r.score)||r.score<0||r.score>1||![0,1].includes(r.label)))throw Error('Require score in [0,1] and binary correctness labels.');}
function fit(rows){validate(rows);const sorted=[...rows].sort((a,b)=>a.score-b.score),groups=[];
  for(const row of sorted){const last=groups.at(-1);if(last&&last.hi===row.score){last.sum+=row.label;last.n++}else groups.push({lo:row.score,hi:row.score,sum:row.label,n:1})}
  const blocks=[];for(const group of groups){blocks.push(group);while(blocks.length>1){const right=blocks.at(-1),left=blocks.at(-2);if(left.sum/left.n<=right.sum/right.n)break;blocks.splice(-2,2,{lo:left.lo,hi:right.hi,sum:left.sum+right.sum,n:left.n+right.n})}}
  return {method:'isotonic regression (PAVA)',trainedExamples:rows.length,blocks:blocks.map(b=>({...b,probability:b.sum/b.n}))};
}
function predict(model,score){if(!Number.isFinite(score)||score<0||score>1||!model.blocks?.length)throw Error('Invalid calibration input.');const block=model.blocks.find(b=>score<=b.hi)||model.blocks.at(-1);return block.probability;}
function metrics(rows,bins=10){validate(rows);const brier=rows.reduce((sum,r)=>sum+(r.score-r.label)**2,0)/rows.length;let ece=0;const reliability=[];for(let i=0;i<bins;i++){const members=rows.filter(r=>Math.min(bins-1,Math.floor(r.score*bins))===i);if(!members.length)continue;const confidence=members.reduce((s,r)=>s+r.score,0)/members.length,accuracy=members.reduce((s,r)=>s+r.label,0)/members.length;ece+=members.length/rows.length*Math.abs(confidence-accuracy);reliability.push({lower:i/bins,upper:(i+1)/bins,count:members.length,confidence,accuracy})}return {count:rows.length,brier,ece,bins:reliability};}
module.exports={fit,predict,metrics};
