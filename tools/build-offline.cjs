// Lists every file the game needs so the service worker (sw.js) can save them for offline play.
// Each file gets a short fingerprint of its contents. When a file changes, its fingerprint changes,
// and phones that installed the game download the new copy the next time they open it online.
// Run after changing, adding or renaming any game file:  node tools/build-offline.cjs
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const root = path.join(__dirname, '..');
const skip = new Set(['assets/raw', 'assets/portrait_prompts.md', 'assets/crop_portrait.ps1']);
const files = ['index.html', 'style.css', 'manifest.webmanifest'];
function walk(dir) {
  for (const name of fs.readdirSync(path.join(root, dir))) {
    const rel = `${dir}/${name}`;
    if (skip.has(rel) || rel.endsWith('.md')) continue;
    if (fs.statSync(path.join(root, rel)).isDirectory()) walk(rel);
    else files.push(rel);
  }
}
walk('src');
walk('assets');
// line endings are ignored so a checkout with CRLF gives the same fingerprint as the published LF file
const fingerprint = (rel) => {
  let buf = fs.readFileSync(path.join(root, rel));
  if (/\.(html|css|js|cjs|json|webmanifest|md|svg|txt)$/.test(rel)) buf = Buffer.from(buf.toString('utf8').replace(/\r\n/g, '\n'));
  return crypto.createHash('sha1').update(buf).digest('hex').slice(0, 10);
};
const version = fs.readFileSync(path.join(root,'index.html'),'utf8').match(/<meta name="game-version" content="(\d+)">/)[1];
const out = { version, files: {} };
out.files['./'] = fingerprint('index.html'); // the start page is index.html
for (const f of files) out.files[f] = fingerprint(f);
out.revision = crypto.createHash('sha256').update(JSON.stringify(out.files)).digest('hex').slice(0,16);
fs.writeFileSync(path.join(root, 'precache.json'), JSON.stringify(out, null, 1) + '\n');
console.log(`precache.json: ${Object.keys(out.files).length} files`);
