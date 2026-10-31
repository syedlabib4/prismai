const fs = require('node:fs');
fs.mkdirSync('public', { recursive: true });
for (const name of ['index.html', 'style.css', 'app.js', 'backend-client.js']) fs.copyFileSync('dist/' + name, 'public/' + name);
console.log('Built public assets. Server configuration is excluded.');
