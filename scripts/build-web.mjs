import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const out = path.join(root, 'www');

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });

for (const file of ['index.html', 'manifest.json', 'sw.js']) {
  fs.copyFileSync(path.join(root, file), path.join(out, file));
}

for (const dir of ['css', 'js', 'images']) {
  fs.cpSync(path.join(root, dir), path.join(out, dir), { recursive: true });
}

console.log('Built web bundle into www/');
