const fs=require('node:fs'),{fit,predict,metrics}=require('../backend/calibration.cjs');
const input=process.argv[2],output=process.argv[3]||'output/calibration-report.json';
if(!input)throw Error('Usage: node scripts/calibrate.cjs labelled-predictions.json [output.json]. Each row: {id, split, score, label}.');
const rows=JSON.parse(fs.readFileSync(input,'utf8'));if(!Array.isArray(rows)||rows.some(r=>!r.id||!['development','heldout'].includes(r.split)))throw Error('Every row needs a unique id and fixed split.');
if(new Set(rows.map(r=>r.id)).size!==rows.length)throw Error('Duplicate case IDs could leak between splits.');
const development=rows.filter(r=>r.split==='development'),heldout=rows.filter(r=>r.split==='heldout');if(development.length<20||heldout.length<10)throw Error('Need at least 20 development and 10 held-out labels. This minimum is not a claim of research sufficiency.');
const model=fit(development),report={at:new Date().toISOString(),method:model.method,developmentCount:development.length,heldoutBefore:metrics(heldout),heldoutAfter:metrics(heldout.map(r=>({...r,score:predict(model,r.score)}))),model,limitations:'Requires independently reviewed labels and representative data. Does not establish factual truth or generalize automatically to another model/domain.'};
fs.mkdirSync(require('node:path').dirname(output),{recursive:true});fs.writeFileSync(output,JSON.stringify(report,null,2));console.log('Wrote held-out calibration report. No production confidence was changed.');
