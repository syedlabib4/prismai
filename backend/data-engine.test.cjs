const {test}=require('node:test'),assert=require('node:assert/strict'),d=require('../dist/data-engine.js');
test('employee analytics selects salary grouped by department, not ID totals',()=>{const h=['ID','Name','Age','Department','Salary_PKR'],r=[['1','A','24','IT','50,000'],['2','B','30','IT','60000'],['3','C','27','HR','40000']];const p=d.profile(h,r),s=d.defaults(p);assert.equal(p[0].type,'identifier');assert.equal(s.measure,4);assert.equal(s.group,3);assert.equal(s.aggregate,'mean');assert.deepEqual(d.aggregate(r,3,4,'mean').groups.map(g=>g.value),[55000,40000]);});
test('categorical data supports counts and missing numeric values are not zero',()=>{assert.equal(d.defaults(d.profile(['Category'],[['A'],['B']])).aggregate,'count');assert.equal(d.numeric(''),null);assert.equal(d.numeric('bad'),null);assert.equal(d.numeric('PKR 1,200'),1200);assert.equal(d.aggregate([['A',''],['A','10']],0,1,'mean').groups[0].value,10);});
test('date groups, medians and exclusions preserve all valid records',()=>{
 const r=[['2024-01-01','-10'],['2024-01-22','30'],['2024-02-02','bad'],['2025-01-01','0']];
 const a=d.aggregate(r,0,1,'median','month');assert.equal(a.excluded,1);assert.deepEqual(a.groups.map(g=>[g.label,g.value,g.count]),[['2024-01',10,2],['2025-01',0,1]]);
 assert.equal(d.aggregate(r,0,-1,'count','year').groups[0].value,3);
 assert.equal(d.numeric('Infinity'),null);
});
