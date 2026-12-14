"""Tạo sẵn file giọng đọc (MP3) cho mọi câu tiếng Anh trong game bằng Kokoro TTS.

Cách dùng:
  pip install kokoro-onnx soundfile
  # tải kokoro-v1.0.onnx và voices-v1.0.bin từ
  # https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0
  python scripts/gen_audio.py --model-dir <thư mục chứa 2 file trên>

Tên file = băm FNV-1a 32-bit của "voice|text" (giống hàm audioKey trong src/speech/tts.ts),
nên chỉ những câu mới hoặc đã sửa mới phải tạo lại. Cần có ffmpeg để nén MP3.
"""
import argparse, glob, json, os, re, subprocess, sys, tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
C = os.path.join(ROOT, 'src', 'content')
OUT = os.path.join(ROOT, 'public', 'audio')
MANIFEST = os.path.join(C, 'audio-manifest.json')


def fnv1a(s: str) -> str:
    h = 0x811C9DC5
    for b in s.encode('utf-8'):
        h ^= b
        h = (h * 0x01000193) & 0xFFFFFFFF
    return format(h, '08x')


def key(voice: str, text: str) -> str:
    return fnv1a(f'{voice}|{text}')


# Chỉ dùng khi đọc: sửa cách phát âm tên riêng / viết tắt. Không ảnh hưởng tên file.
SPOKEN = [
    (r'\bRM\b', 'R.M.'), (r'\bJ-Hope\b', 'J Hope'), (r'\bV\b', 'Vee'), (r'\bQA\b', 'Q.A.'),
    (r'\bPRs?\b', lambda m: 'P.R.' + ('s' if m.group(0).endswith('s') else '')),
    (r'\bLGTM\b', 'L.G.T.M.'), (r'\bUI/UX\b', 'U.I. U.X.'), (r'\bJIRA-101\b', 'Jira one oh one'),
    (r'\bBUG-202\b', 'bug two oh two'), (r'fix/login-typo', 'fix slash login typo'), (r'\bpho\b', 'fuh'),
    (r'\bFW:', 'Forwarded:'), (r'\bHR\b', 'H.R.'), (r'\bIT\b', 'I.T.'), (r'\bAPI\b', 'A.P.I.'),
    (r'\b2FA\b', 'two F.A.'), (r'\bOS\b', 'O.S.'), (r'\bCSS\b', 'C.S.S.'), (r'\bVPN\b', 'V.P.N.'),
]


def spoken(text: str) -> str:
    t = text.replace('\n', ' ')
    for pat, rep in SPOKEN:
        t = re.sub(pat, rep, t)
    return t


def collect():
    voices = json.load(open(os.path.join(C, 'voices.json'), encoding='utf-8'))
    npc_voice = voices['npc']
    items = {}

    def add(voice, text):
        if text and text.strip():
            items[key(voice, text)] = (voice, text)

    for p in glob.glob(os.path.join(C, 'missions', '**', '*.json'), recursive=True):
        m = json.load(open(p, encoding='utf-8'))
        nv = npc_voice[m['npc']]
        for n in m['nodes']:
            add(nv, n['npcLine'])
            for c in n.get('choices', []):
                add(voices['player'], c['text'])
                if c.get('better'):
                    add(voices['player'], c['better'])
    for n in json.load(open(os.path.join(C, 'npcs.json'), encoding='utf-8')):
        add(npc_voice[n['id']], n['lockedLine'])
        add(npc_voice[n['id']], n['doneLine'])
    for v in json.load(open(os.path.join(C, 'vocab.json'), encoding='utf-8')):
        add(voices['narrator'], v['term'])
        add(voices['narrator'], v['example'])
        for c in v.get('collocations', []):
            add(voices['narrator'], c)
    for d in json.load(open(os.path.join(C, 'days.json'), encoding='utf-8')):
        add(voices['narrator'], ' '.join(d['email']['body']))
    return items


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--model-dir', required=True)
    ap.add_argument('--bitrate', default='56k')
    a = ap.parse_args()
    from kokoro_onnx import Kokoro
    import soundfile as sf

    items = collect()
    os.makedirs(OUT, exist_ok=True)
    todo = {k: v for k, v in items.items() if not os.path.exists(os.path.join(OUT, k + '.mp3'))}
    print(f'{len(items)} clips, {len(todo)} to generate', flush=True)
    k = Kokoro(os.path.join(a.model_dir, 'kokoro-v1.0.onnx'), os.path.join(a.model_dir, 'voices-v1.0.bin'))
    for i, (h, (voice, text)) in enumerate(sorted(todo.items())):
        samples, sr = k.create(spoken(text), voice=voice, speed=1.0, lang='en-gb' if voice.startswith('b') else 'en-us')
        with tempfile.NamedTemporaryFile(suffix='.wav') as w:
            sf.write(w.name, samples, sr)
            subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', w.name, '-ac', '1', '-b:a', a.bitrate,
                            os.path.join(OUT, h + '.mp3')], check=True)
        if i % 25 == 0:
            print(f'{i + 1}/{len(todo)}', flush=True)
    # xóa file không còn dùng, ghi manifest
    for f in glob.glob(os.path.join(OUT, '*.mp3')):
        if os.path.basename(f)[:-4] not in items:
            os.remove(f)
    json.dump(sorted(items), open(MANIFEST, 'w'), indent=0)
    print('done', len(items))


if __name__ == '__main__':
    sys.exit(main())
