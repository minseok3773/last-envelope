#!/usr/bin/env python3
"""Read the narration aloud with Supertonic 3, on this computer and free of charge.

  node tools/story-lines.mjs <folder>/lines.json
  python3 tools/narrate.py <model> <folder> [part/parts]     e.g. 1/3, 2/3, 3/3 in three windows
  python3 tools/build-voices.py <folder>

<model> is the folder with the Supertonic 3 files converted for sherpa-onnx (*.onnx, tts.json,
unicode_indexer.bin, voice.bin). Needs the Python packages sherpa-onnx, numpy and soundfile.
Writes <folder>/raw/narration/<voice id>.wav and skips the lines that are already there.
"""
import json, os, re, sys
import numpy as np

VOICE, STEPS = 4, 12  # voice 0-4: women F1-F5, 5-9: men M1-M5
PACE = 5.8            # syllables a second between the rests, a little calmer than the characters (6.5)


def voice_id(who, text):  # same as voiceId in src/voice.js
    h, k = 0x811C9DC5, 0x1234567
    for c in f'{who}|{text}':
        h = (h ^ ord(c)) * 0x01000193 & 0xFFFFFFFF
        k = (k ^ ord(c)) * 0x5BD1E995 & 0xFFFFFFFF
    return f'{h:08x}{k:08x}'


def number(n):  # 184 -> 백팔십사
    out = ''
    for unit, name in ((1000, '천'), (100, '백'), (10, '십'), (1, '')):
        d, n = divmod(n, unit)
        if d:
            out += ('' if d == 1 and name else '일이삼사오육칠팔구'[d - 1]) + name
    return out or '영'


def spoken(text):
    """What the reader says: numbers in words, no quotation marks, a short rest at a line break."""
    text = re.sub(r'^제(\d+)([장부]) (.*)$', r'제\1\2. \3.', text)  # chapter titles
    text = re.sub(r'(\d+)(센티미터|킬로그램)', r'\1 \2', text)
    text = re.sub(r'\d+', lambda m: number(int(m[0])), text)
    text = re.sub(r'^—\s*', '', text)
    text = re.sub(r'’,\s*‘', ', ', text)
    text = re.sub(r'[‘’“”]', '', text)
    text = re.sub(r'([^.?!,…\s])\s*\n+', r'\1, ', text)
    text = text.replace(':', ',')
    return re.sub(r'\s+', ' ', text).strip()


def pace(x, rate, text):
    """Syllables a second, leaving out silence and rests of 120 ms or longer."""
    step = rate // 100
    n = len(x) // step
    db = 20 * np.log10(np.sqrt((x[:n * step].reshape(n, step) ** 2).mean(1)) + 1e-6)
    loud = np.where(db > np.percentile(db, 90) - 34)[0]
    gaps = np.diff(loud) - 1
    return len(re.findall('[가-힣]', text)) * 100 / (loud[-1] - loud[0] + 1 - gaps[gaps >= 12].sum())


def main():
    import sherpa_onnx as so
    import soundfile as sf
    model, folder = sys.argv[1:3]
    part, parts = map(int, (sys.argv[3] if len(sys.argv) > 3 else '1/1').split('/'))
    out = os.path.join(folder, 'raw', 'narration')
    os.makedirs(out, exist_ok=True)
    at = lambda name: os.path.join(model, name)
    tts = so.OfflineTts(so.OfflineTtsConfig(model=so.OfflineTtsModelConfig(
        supertonic=so.OfflineTtsSupertonicModelConfig(
            duration_predictor=at('duration_predictor.onnx'), text_encoder=at('text_encoder.onnx'),
            vector_estimator=at('vector_estimator.onnx'), vocoder=at('vocoder.onnx'),
            tts_json=at('tts.json'), unicode_indexer=at('unicode_indexer.bin'), voice_style=at('voice.bin')),
        num_threads=max(1, (os.cpu_count() or 1) // parts))))

    def read(text, speed):
        how = so.GenerationConfig()
        how.sid, how.speed, how.num_steps, how.extra = VOICE, speed, STEPS, {'lang': 'ko'}
        audio = tts.generate(text, how)
        x = np.array(audio.samples, np.float32)
        return x, audio.sample_rate, pace(x, audio.sample_rate, text)

    lines = [l['text'] for l in json.load(open(os.path.join(folder, 'lines.json'), encoding='utf8')) if l['who'] == '해설']
    for text in lines[part - 1::parts]:
        path = os.path.join(out, voice_id('해설', text) + '.wav')
        if os.path.exists(path):
            continue
        say = spoken(text)
        # Short sentences come out hurried. Measure each reading and repeat it at a better speed.
        short = len(re.findall('[가-힣]', say)) < 15
        goal = 5 if re.match(r'제.+[장부]\. ', say) else PACE
        speed, best = .9 if short else .97, None
        for _ in range(3):
            x, rate, heard = read(say, speed)
            off = abs(heard / goal - 1)
            if best is None or off < best[0]:
                best = off, x, rate, heard, speed
            if off < .07:
                break
            speed = min(1.2, max(.7, speed * goal / heard))
        sf.write(path, best[1], best[2])
        print(f'{best[3]:.1f} syllables/s at speed {best[4]:.2f}', text.replace('\n', ' / '), flush=True)


if __name__ == '__main__':
    main()
