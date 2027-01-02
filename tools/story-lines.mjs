// node tools/story-lines.mjs <file.json> — everything that is spoken in the game, in story order:
// the characters' lines and the narration (who: '해설'). tools/narrate.py and tools/build-voices.py read the file.
import fs from 'node:fs';
import { STORY } from '../src/story.js';

const NARRATOR = '해설';
export function storyLines() {
  const lines = new Map();
  const add = (who, text) => { if (text) lines.set(`${who}|${text}`, { who, text }); };
  // the same commands that exec() in src/main.js runs
  function script(list) {
    for (const c of list || []) {
      if (typeof c === 'string') add(NARRATOR, c);
      else if (Array.isArray(c)) add(c[0], c[1]);
      else {
        if (c.sfx) add(NARRATOR, c.text);
        if (c.black) add(c.who || NARRATOR, c.black);
        if (c.chapter) add(NARRATOR, `${c.chapter} ${c.title}`);
        if (c.end) add(NARRATOR, c.end.sub);
        for (const option of c.choice || []) script(option.then);
        if (c.deduce) {
          for (const option of c.deduce.options || []) script(option.reply);
          for (const reply of [c.deduce.right, c.deduce.wrong, ...Object.values(c.deduce.wrongFor || {})]) script(reply);
        }
        script(c.then);
        script(c.else);
      }
    }
  }
  for (const sc of Object.values(STORY.scenes)) {
    script(sc.onEnter);
    for (const spot of sc.hotspots || []) script(spot.script);
    script(sc.complete?.script);
  }
  return [...lines.values()];
}

if (import.meta.url === new URL(process.argv[1], 'file:').href) {
  const lines = storyLines();
  fs.writeFileSync(process.argv[2], JSON.stringify(lines, null, 1) + '\n');
  console.log(`${lines.length} lines, ${lines.filter((l) => l.who === NARRATOR).length} of them narration`);
}
