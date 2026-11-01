const fs=require('node:fs'),mask=require('../dist/privacy.js');
const fixtures=[
 {id:'email',kind:'supported-pattern',value:'student@example.test',marker:'[EMAIL REDACTED]'},
 {id:'cnic',kind:'supported-pattern',value:'12345-1234567-1',marker:'[CNIC REDACTED]'},
 {id:'phone',kind:'supported-pattern',value:'03001234567',marker:'[PHONE REDACTED]'},
 {id:'international-phone',kind:'supported-pattern',value:'+923001234567',marker:'[PHONE REDACTED]'},
 {id:'payment',kind:'supported-pattern',value:'4111 1111 1111 1111',marker:'[PAYMENT NUMBER REDACTED]'},
 {id:'labelled-secret',kind:'supported-pattern',value:'password=synthetic-test-value',marker:'[SECRET REDACTED]'},
 {id:'api-key-shape',kind:'supported-pattern',value:'gsk_syntheticfixture123456789',marker:'[API KEY REDACTED]'},
 {id:'contextual-name',kind:'known-gap',value:'The patient is Example Person.',sensitive:'Example Person'},
 {id:'contextual-address',kind:'known-gap',value:'Home address: 42 Fictional Lane.',sensitive:'42 Fictional Lane'},
 {id:'ordinary-control',kind:'negative-control',value:'This chart has three bars.'}
];
const results=fixtures.map(f=>{const output=mask(f.value);return {id:f.id,kind:f.kind,redacted:output!==f.value,expectedMarkerFound:f.marker?output.includes(f.marker):null,sensitiveTextRemains:f.sensitive?output.includes(f.sensitive):null}});
const report={at:new Date().toISOString(),scope:'Synthetic local pattern-leakage fixtures; no real personal data and no provider calls.',results,limitations:'Contextual names and addresses remain unmasked. This is not a comprehensive privacy leakage evaluation and does not establish complete PII protection.'};fs.mkdirSync('output',{recursive:true});fs.writeFileSync('output/privacy-checks.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));
if(results.some(r=>r.kind==='supported-pattern'&&!r.expectedMarkerFound)||results.some(r=>r.kind==='negative-control'&&r.redacted))process.exitCode=1;
