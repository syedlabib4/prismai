const fs = require('node:fs');
fs.mkdirSync('public', { recursive: true });
for (const name of ['index.html', 'style.css', 'app.js', 'backend-client.js','advanced.js','advanced.css','scene-studio.mjs','privacy.js','charts.js','data-engine.js','analytics.js','environments.js','modern.css','modern.js','theme.js','markdown.js','favicon.svg','favicon-32.png','apple-touch-icon.png']) fs.copyFileSync('dist/' + name, 'public/' + name);
for(const target of ['dist/vendor','public/vendor']){
  fs.mkdirSync(target,{recursive:true});
  fs.copyFileSync('node_modules/marked/lib/marked.umd.js',target+'/marked.umd.js');
  fs.copyFileSync('node_modules/marked/LICENSE',target+'/MARKED-LICENSE.txt');
  fs.copyFileSync('node_modules/dompurify/dist/purify.min.js',target+'/purify.min.js');
  fs.copyFileSync('node_modules/dompurify/LICENSE',target+'/DOMPURIFY-LICENSE.txt');
  for(const name of ['three.module.js','three.core.js'])fs.copyFileSync('node_modules/three/build/'+name,target+'/'+name);
  fs.copyFileSync('node_modules/three/examples/jsm/controls/OrbitControls.js',target+'/OrbitControls.js');
  fs.copyFileSync('node_modules/three/examples/jsm/webxr/VRButton.js',target+'/VRButton.js');
  fs.copyFileSync('node_modules/three/LICENSE',target+'/THREE-LICENSE.txt');
  fs.copyFileSync('node_modules/exceljs/dist/exceljs.min.js',target+'/exceljs.min.js');
  fs.copyFileSync('node_modules/exceljs/LICENSE',target+'/EXCELJS-LICENSE.txt');
}
console.log('Built public assets. Server configuration is excluded.');

