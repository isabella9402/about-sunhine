"""Tạo sẵn file giọng đọc (MP3) cho mọi câu tiếng Anh trong game bằng Kokoro TTS.

Cách dùng:
  pip install kokoro-onnx soundfile misaki num2words spacy
  pip install en_core_web_sm (wheel từ github.com/explosion/spacy-models)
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
# Dạng [chữ](/phiên âm/) là cú pháp của misaki để ép cách đọc đúng.
NAMES = {
    'RM': 'ˌɑɹˈɛm', 'Jin': 'ʤˈɪn', 'Suga': 'ʃˈuɡə', 'J-Hope': 'ʤˈA hˈOp', 'Jimin': 'ʤˈimin',
    'Tomás': 'tOmˈɑs', 'Reyes': 'ɹˈAəs', 'Hana': 'hˈɑnə', 'Sato': 'sˈɑtO', 'Mara': 'mˈɑɹə', 'Okafor': 'Okˈɑfɔɹ', 'Linh': 'lˈɪŋ', 'Tran': 'ʧˈɑn',
    'V': 'vˈi', 'Jungkook': 'ʤˈʌŋkˌʊk', 'Bank': 'bˈæŋk', 'Copter': 'kˈɑptəɹ',
    'IT': 'ˌIˈti', 'HR': 'ˌAʧˈɑɹ', 'QA': 'kjˌuˈA', 'PR': 'pˌiˈɑɹ', 'PRs': 'pˌiˈɑɹz',
    'LGTM': 'ˌɛlʤˌitˌiˈɛm', 'VPN': 'vˌipˌiˈɛn', 'API': 'ˌApˌiˈI', 'OS': 'ˌOˈɛs', 'CSS': 'sˌiˌɛsˈɛs',
    '2FA': 'tˈu ˌɛfˈA', 'UI/UX': 'jˌuˈI jˌuˈɛks', 'pho': 'fˈʌ',
}
SPOKEN = [
    (r'\bJIRA-101\b', 'Jira one oh one'), (r'\bBUG-202\b', 'bug two oh two'),
    (r'fix/login-typo', 'fix slash login typo'), (r'\bFW:', 'Forwarded:'),
]
NAME_RE = re.compile(r'(?<![\w-])(' + '|'.join(sorted(map(re.escape, NAMES), key=len, reverse=True)) + r')(?![\w-])')


# emoji và ký tự ghép emoji: không đọc (misaki/espeak sẽ đọc thành "waving hand", "thumbs up"...)
EMOJI_RE = re.compile('[\U0001F000-\U0001FAFF\u2190-\u21FF\u2300-\u23FF\u2460-\u27BF\u2B00-\u2BFF\uFE0F\u200D\u20E3]')


def _clock(m: re.Match) -> str:
    h, mm = m.group(1), m.group(2)
    return h if mm == '00' else f'{h} oh {mm[1]}' if mm[0] == '0' else f'{h} {mm}'


def spoken(text: str) -> str:
    # emoji giữa câu thường thay cho một dấu ngắt: đọc như dấu phẩy; ở đầu/cuối hoặc sát dấu câu thì bỏ
    t = re.sub(EMOJI_RE.pattern + '+', '\x00', text)
    t = re.sub(r'^[\s\x00]+|[\s\x00]+$', '', t)
    t = re.sub(r'\s*\x00[\s\x00]*(?=[.,!?:;)])', '', t)
    t = re.sub(r'([.,!?:;(])\s*\x00[\s\x00]*', r'\1 ', t)
    t = re.sub(r'\s*\x00[\s\x00]*', ', ', t)
    t = re.sub(r"\bP'(?=[A-Z])", 'Pee ', t)                    # P'Bank (kính ngữ Thái) → Pee Bank
    t = re.sub(r'\b(\d{1,2}):(\d{2})\b', _clock, t)             # 6:01 → 6 oh 1, 5:30 → 5 30
    t = re.sub(r'\b(en|vi)\.json\b', lambda m: ' '.join(m.group(1).upper()) + ' dot json', t)
    t = re.sub(r'(\w)\.(json|md|com|io|ts|js)\b', r'\1 dot \2', t)
    # xuống dòng: hết câu nếu dòng trên chưa có dấu câu (danh sách, chữ ký email)
    t = re.sub(r'(?<![.,!?:;])[ \t]*\n\s*', '. ', t.strip())
    t = re.sub(r'\s*\n\s*', ' ', t)
    t = re.sub(r'\s+([.,!?])', r'\1', re.sub(r'[ \t]{2,}', ' ', t)).strip()
    for pat, rep in SPOKEN:
        t = re.sub(pat, rep, t)
    return NAME_RE.sub(lambda m: f'[{m.group(1)}](/{NAMES[m.group(1)]}/)', t)


_g2p = {}


def phonemes(text: str, british: bool) -> str:
    if british not in _g2p:
        import espeakng_loader
        from phonemizer.backend.espeak.wrapper import EspeakWrapper
        EspeakWrapper.set_library(espeakng_loader.get_library_path())
        EspeakWrapper.set_data_path(espeakng_loader.get_data_path())
        from misaki import en, espeak
        _g2p[british] = en.G2P(trf=False, british=british, fallback=espeak.EspeakFallback(british=british))
    return _g2p[british](spoken(text))[0]


def collect(only=None):
    voices = json.load(open(os.path.join(C, 'voices.json'), encoding='utf-8'))
    npc_voice = voices['npc']
    items = {}

    def add(voice, text):
        if text and text.strip():
            items[key(voice, text)] = (voice, text)

    for p in glob.glob(os.path.join(C, 'missions', '**', '*.json'), recursive=True) + glob.glob(os.path.join(C, 'events', '*.json')) + glob.glob(os.path.join(C, 'evening', '**', '*.json'), recursive=True):
        if only and not re.search(only, p):
            continue
        m = json.load(open(p, encoding='utf-8'))
        nv = npc_voice[m['npc']]
        for n in m['nodes']:
            add(nv, n['npcLine'])
            for c in n.get('choices', []):
                add(voices['player'], c['text'])
                if c.get('better'):
                    add(voices['player'], c['better'])
                if c.get('react'):
                    add(nv, c['react'])
    for n in json.load(open(os.path.join(C, 'npcs.json'), encoding='utf-8')):
        add(npc_voice[n['id']], n['lockedLine'])
        add(npc_voice[n['id']], n['doneLine'])
    # câu của người phụ trách review khi người chơi chưa đủ XP (src/systems/missions.ts idleLine)
    extras = json.load(open(os.path.join(C, 'extras.json'), encoding='utf-8'))
    for p in glob.glob(os.path.join(C, 'missions', '**', '*.json'), recursive=True):
        m = json.load(open(p, encoding='utf-8'))
        if m.get('kind') == 'review':
            add(npc_voice[m['npc']], extras['reviewWait']['en'])
    vocab = json.load(open(os.path.join(C, 'vocab.json'), encoding='utf-8'))
    for vp in sorted(glob.glob(os.path.join(C, 'vocab', '*.json'))):
        vocab += json.load(open(vp, encoding='utf-8'))
    for v in vocab:
        add(voices['narrator'], v['term'])
        add(voices['narrator'], v['example'])
        for c in v.get('collocations', []):
            add(voices['narrator'], c)
    npc_by_name = {n['name'].lower(): n['id'] for n in json.load(open(os.path.join(C, 'npcs.json'), encoding='utf-8'))}
    def email_voice(frm):  # giống voiceForSender() trong src/speech/tts.ts
        nid = npc_by_name.get(re.split(r'[(<]', frm)[0].strip().lower())
        return npc_voice[nid] if nid else voices['narrator']
    for d in json.load(open(os.path.join(C, 'days.json'), encoding='utf-8')):
        add(email_voice(d['email']['from']), ' '.join(d['email']['body']))
    return items


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--model-dir', required=True)
    ap.add_argument('--bitrate', default='56k')
    ap.add_argument('--prune', action='store_true', help='xóa clip không còn dùng (mặc định giữ lại cho bản game cũ trong cache)')
    ap.add_argument('--only', help='chỉ tạo clip cho mission có đường dẫn khớp regex này (không xóa clip cũ, không ghi manifest)')
    a = ap.parse_args()
    from kokoro_onnx import Kokoro
    import soundfile as sf

    items = collect(a.only)
    os.makedirs(OUT, exist_ok=True)
    todo = {k: v for k, v in items.items() if not os.path.exists(os.path.join(OUT, k + '.mp3'))}
    print(f'{len(items)} clips, {len(todo)} to generate', flush=True)
    k = Kokoro(os.path.join(a.model_dir, 'kokoro-v1.0.onnx'), os.path.join(a.model_dir, 'voices-v1.0.bin'))
    blends = json.load(open(os.path.join(C, 'voices.json'), encoding='utf-8'))['blends']

    def style(voice):
        mix = blends[voice]
        return sum(k.get_voice_style(n) * w for n, w in mix.items()), all(n.startswith('b') for n in mix)

    for i, (h, (voice, text)) in enumerate(sorted(todo.items())):
        st, british = style(voice)
        try:
            ph = phonemes(text, british)
        except Exception:  # misaki đôi khi lỗi với dấu câu lạ: đọc bản đã bỏ ký hiệu (tên file vẫn theo câu gốc)
            print('fallback:', text[:60], flush=True)
            try:
                ph = phonemes(re.sub(r"[^\w\s.,!?'-]", ' ', text), british)
            except Exception:  # vẫn lỗi: đọc từng câu rồi ghép
                parts = [p for p in re.split(r'(?<=[.!?])\s+', re.sub(r"[^A-Za-z0-9\s.,!?']", ' ', text)) if p.strip()]
                ph = ' '.join(phonemes(p, british) for p in parts)
        # tổng hợp theo từng nhóm câu trọn vẹn (≤ 400 âm vị) để máy không tự cắt giữa câu làm ngắt giọng sai chỗ
        batches, cur = [], ''
        for sent in re.split(r'(?:(?<=[.!?…])|(?<=[.!?…][”"’]))\s+', ph.strip()):
            if cur and len(cur) + len(sent) + 1 > 400:
                batches.append(cur)
                cur = sent
            else:
                cur = f'{cur} {sent}'.strip()
        if cur:
            batches.append(cur)
        import numpy as np
        chunks = []
        for j, b in enumerate(batches):
            sm, sr = k.create(b, voice=st, speed=1.0, is_phonemes=True, sentence_pause=0.3)
            chunks.append(sm)
            if j < len(batches) - 1:
                chunks.append(np.zeros(int(sr * 0.3), dtype=sm.dtype))
        samples = np.concatenate(chunks)
        with tempfile.TemporaryDirectory() as td:
            wav_path = os.path.join(td, 'a.wav')
            sf.write(wav_path, samples, sr)
            subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', wav_path, '-ac', '1', '-b:a', a.bitrate,
                            os.path.join(OUT, h + '.mp3')], check=True)
        if i % 25 == 0:
            print(f'{i + 1}/{len(todo)}', flush=True)
    if a.only:
        print('done (partial)', len(items))
        return
    # giữ lại clip cũ (máy người chơi có thể còn chạy bản game cũ trong cache → vẫn có tiếng);
    # chỉ xóa khi chạy với --prune
    if a.prune:
        for f in glob.glob(os.path.join(OUT, '*.mp3')):
            if os.path.basename(f)[:-4] not in items:
                os.remove(f)
    json.dump(sorted(items), open(MANIFEST, 'w', encoding='utf-8', newline='\n'), indent=0)
    print('done', len(items))


if __name__ == '__main__':
    sys.exit(main())
