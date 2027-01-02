// 모든 재료를 한 파일(손지구본.html)에 담는다. 사용법: npm install && npm run build
import { build } from 'esbuild';
import { gzipSync } from 'node:zlib';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url), iso = require('i18n-iso-countries');
iso.registerLocale(require('i18n-iso-countries/langs/ko.json'));

const MODEL = 'hand_landmarker.task';
if (!existsSync(MODEL)) {
  const r = await fetch('https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task');
  if (!r.ok) throw new Error('손 인식 모델을 받지 못했습니다: ' + r.status);
  writeFileSync(MODEL, Buffer.from(await r.arrayBuffer()));
}
const ko = {};
for (const n of Object.keys(iso.getNumericCodes())) ko[n] = iso.getName(n, 'ko');
Object.assign(ko, { '410': '대한민국', '408': '북한' });
const { outputFiles } = await build({
  entryPoints: ['src/app.js'], bundle: true, minify: true, write: false, format: 'iife', target: 'es2022', charset: 'utf8',
  plugins: [{ name: 'ko', setup(b) {
    b.onResolve({ filter: /^korean-names$/ }, () => ({ path: 'ko', namespace: 'ko' }));
    b.onLoad({ filter: /.*/, namespace: 'ko' }, () => ({ contents: JSON.stringify(ko), loader: 'json' }));
  } }],
});
const wasm = 'node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal';
const data = [['mp-js', wasm + '.js'], ['mp-wasm', wasm + '.wasm'], ['mp-model', MODEL]]
  .map(([id, f]) => `<script type="text/plain" id="${id}">${gzipSync(readFileSync(f), { level: 9 }).toString('base64')}</script>`).join('\n');
const page = extra => readFileSync('src/page.html', 'utf8')
  .replace('/*DATA*/', () => data + extra).replace('/*APP*/', () => outputFiles[0].text);
const photos = Object.keys(JSON.parse(readFileSync('src/photos.json', 'utf8')))
  .map(k => `\n<script type="text/plain" id="ph-${k}">${readFileSync(`photos/${k}.webp`).toString('base64')}</script>`).join('');
// 내려받아 여는 파일에는 사진까지 담고, 웹페이지는 사진을 필요할 때 하나씩 불러온다
for (const [name, html] of [['손지구본.html', page(photos)], ['index.html', page('')]]) {
  writeFileSync(name, html); console.log(name, (html.length / 1e6).toFixed(1) + 'MB');
}
