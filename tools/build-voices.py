#!/usr/bin/env python3
"""Cut voice recordings into one small mp3 per spoken line and list them in src/voices.js.

  python3 tools/build-voices.py <folder>

The folder holds
  lines.json    [{who, text}]                every spoken line, from tools/story-lines.mjs
  gens.json     {id: {prompt, voice, words}} long takes, lines separated by blank lines
                                             words: [{text, start, end}] times inside the take
  cuts.json     {id: [{text, a, b}]}         checked cuts for takes that came without word times
  singles.json  [{file, who, text}]          recordings of a single line
  raw/          the recordings; narration from tools/narrate.py is in raw/narration
Only lines.json is required. Recordings made earlier stay as long as their line is in the story.
"""
import json, os, re, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np

SRC = sys.argv[1]
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'assets', 'voice')
CAST = {
    'OK0uK5007TUhjq0TotXf': ['민석'],
    'C8g5GHAteN580D3rLdGy': ['순용'],
    'qs6dlWdvlGVAsMmTmeqM': ['유경'],
    'icRU13gAURNa5D70ddF8': ['윤주', '서윤주'],
    's1zHgoHpEhVIL2F23FtP': ['은별'],
    'gRtSM2OzAwMxsMnVAAv9': ['현식'],
}
# recorded too high for the character: play this much lower at the same speed
LOWER = {'현식': .84, '지연': .92}
LOUDNESS, NARRATION = -17, -18  # LUFS: the people come before the narrator
SR = 16000


def voice_id(who, text):  # same as voiceId in src/voice.js
    h, k = 0x811C9DC5, 0x1234567
    for c in f'{who}|{text}':
        h = (h ^ ord(c)) * 0x01000193 & 0xFFFFFFFF
        k = (k ^ ord(c)) * 0x5BD1E995 & 0xFFFFFFFF
    return f'{h:08x}{k:08x}'


def levels(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'],
                         capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32)
    n = len(x) // 160
    return 20 * np.log10(np.sqrt((x[:n * 160].reshape(n, 160) ** 2).mean(1)) + 1e-6)  # one value per 10 ms


def trim(db, a, b):
    """Leave out the silence before and after the speech between a and b (seconds)."""
    part = db[int(a * 100):int(b * 100)]
    loud = np.where(part > np.percentile(db, 90) - 34)[0]
    if not len(loud):
        return a, b
    return max(a, a + loud[0] / 100 - .06), min(b, a + loud[-1] / 100 + .16)


def cut_take(db, lines, words):
    if words and words[0]['text'].startswith('['):
        words = words[1:]
    counts = [len(re.sub(r'\[.*?\]', '', l).split()) for l in lines]
    if sum(counts) != len(words):
        raise SystemExit(f'word count differs: {sum(counts)} and {len(words)}')
    edges, at = [0.0], 0
    for n in counts[:-1]:
        at += n
        # the quietest moment between the last word of one line and the first of the next
        lo = int((words[at - 1]['start'] + words[at - 1]['end']) / 2 * 100)
        hi = int((words[at]['start'] + .12) * 100)
        smooth = np.convolve(db, np.ones(9) / 9, 'same')
        edges.append((lo + int(np.argmin(smooth[lo:hi]))) / 100)
    edges.append(len(db) / 100)
    return [trim(db, a, b) for a, b in zip(edges, edges[1:])]


def main():
    def load(name, empty):
        path = os.path.join(SRC, name)
        return json.load(open(path, encoding='utf8')) if os.path.exists(path) else empty
    story = {(l['who'], l['text']) for l in load('lines.json', None)}
    jobs, bad = {}, []
    checked = load('cuts.json', {})
    for gen, take in load('gens.json', {}).items():
        path = os.path.join(SRC, 'raw', gen + '.mp3')
        lines = [l.strip() for l in take['prompt'].split('\n\n') if l.strip()]
        db = levels(path)
        if take['words']:
            cuts = cut_take(db, lines, take['words'])
        elif [c['text'] for c in checked.get(gen, [])] == lines:
            cuts = [trim(db, max(0, c['a'] - .15), c['b'] + .15) for c in checked[gen]]
        else:
            print('no word times and no cuts, left out:', gen)
            continue
        for line, (a, b) in zip(lines, cuts):
            text = re.sub(r'\[.*?\]\s*', '', line)
            speed = len(re.findall(r'[가-힣0-9]', text)) / max(.01, b - a)
            hits = [w for w in CAST[take['voice']] if (w, text) in story]
            if not hits:
                bad.append(('not in the story', text))
            if not 1.2 < speed < 9.5:
                bad.append((f'{speed:.1f} syllables a second', text))
            for who in hits:
                for t in (text, '(떠오르는 목소리) ' + text):  # the same words, remembered later
                    if (who, t) in story:
                        jobs[voice_id(who, t)] = (path, a, b, 1, LOUDNESS)
    for one in load('singles.json', []):
        path = os.path.join(SRC, 'raw', one['file'])
        if (one['who'], one['text']) not in story:
            bad.append(('not in the story', one['text']))
        db = levels(path)
        jobs[voice_id(one['who'], one['text'])] = (path, *trim(db, 0, len(db) / 100), LOWER.get(one['who'], 1), LOUDNESS)
    for who, text in story:
        path = os.path.join(SRC, 'raw', 'narration', voice_id(who, text) + '.wav')
        if who == '해설' and os.path.exists(path):
            db = levels(path)
            jobs[voice_id(who, text)] = (path, *trim(db, 0, len(db) / 100), 1, NARRATION)

    os.makedirs(OUT, exist_ok=True)

    def encode(item):
        name, (path, a, b, pitch, loudness) = item
        length = b - a
        lower = f'aresample=48000,asetrate={48000 * pitch:.0f},aresample=48000,atempo={1 / pitch:.4f},' if pitch != 1 else ''
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', f'{a:.3f}', '-t', f'{length:.3f}', '-i', path,
                        '-af', f'{lower}loudnorm=I={loudness}:TP=-2:LRA=7,afade=t=in:d=0.02,afade=t=out:st={max(0, length - .06):.3f}:d=0.06',
                        '-ac', '1', '-ar', '24000', '-c:a', 'libmp3lame', '-b:a', '40k', '-map_metadata', '-1',
                        os.path.join(OUT, name + '.mp3')], check=True)

    with ThreadPoolExecutor(4) as pool:
        list(pool.map(encode, jobs.items()))
    spoken = {voice_id(who, text): (who, text) for who, text in story}
    for f in os.listdir(OUT):
        if f.endswith('.mp3') and f[:-4] not in spoken:
            os.remove(os.path.join(OUT, f))
    have = sorted(f[:-4] for f in os.listdir(OUT) if f.endswith('.mp3'))
    with open(os.path.join(ROOT, 'src', 'voices.js'), 'w', encoding='utf8') as f:
        f.write('// Written by tools/build-voices.py: every recorded line in assets/voice.\n')
        f.write("export const VOICES = '" + ' '.join(have) + "'.split(' ');\n")
    size = sum(os.path.getsize(os.path.join(OUT, f)) for f in os.listdir(OUT))
    print(f'{len(have)} of {len(story)} lines recorded, {len(jobs)} of them now, {size / 1e6:.1f} MB')
    for name in sorted(set(spoken) - set(have)):
        print('no recording', *spoken[name])
    for b in bad:
        print('CHECK', *b)


main()
