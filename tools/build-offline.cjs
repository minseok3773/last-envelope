// Lists every file the game needs so the service worker (sw.js) can save them for offline play.
// Run after adding or renaming assets:  node tools/build-offline.cjs
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const skip = new Set(['assets/raw', 'assets/portrait_prompts.md', 'assets/crop_portrait.ps1']);
const files = ['./', 'index.html', 'style.css', 'manifest.webmanifest'];
function walk(dir) {
  for (const name of fs.readdirSync(path.join(root, dir))) {
    const rel = `${dir}/${name}`;
    if (skip.has(rel)) continue;
    if (fs.statSync(path.join(root, rel)).isDirectory()) walk(rel);
    else files.push(rel);
  }
}
walk('src');
walk('assets');
fs.writeFileSync(path.join(root, 'precache.json'), JSON.stringify(files, null, 1) + '\n');
console.log(`precache.json: ${files.length} files`);
