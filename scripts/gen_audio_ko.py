"""Tạo sẵn giọng đọc tiếng Hàn (MP3) cho lớp MC song ngữ bằng Supertonic (Supertone, ONNX, chạy trên CPU).

Câu tiếng Hàn lấy từ trường `ko` của bài lớp tối (src/content/evening/**) và bộ thẻ câu MC (src/content/ko-deck.json). File ra: public/audio/ko/<key>.mp3,
key = FNV-1a của "ko|câu" (giống audioKey('ko', câu) trong src/speech/tts.ts); danh sách ở src/content/audio-ko-manifest.json.
Chỉ tạo câu mới hoặc đã sửa. Cần: pip install supertonic soundfile, và ffmpeg.
Lần đầu chạy, gói supertonic tự tải model từ HuggingFace (đặt HF_HUB_DISABLE_XET=1 nếu mạng chặn máy chủ Xet).
"""
import argparse, glob, json, os, subprocess, tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
C = os.path.join(ROOT, 'src', 'content')
OUT = os.path.join(ROOT, 'public', 'audio', 'ko')
MANIFEST = os.path.join(C, 'audio-ko-manifest.json')


def fnv1a(s: str) -> str:
    h = 0x811C9DC5
    for b in s.encode('utf-8'):
        h ^= b
        h = (h * 0x01000193) & 0xFFFFFFFF
    return format(h, '08x')


def lines():
    out = {}
    for p in sorted(glob.glob(os.path.join(C, 'evening', '**', '*.json'), recursive=True)):
        m = json.load(open(p, encoding='utf-8'))
        for n in m['nodes']:
            texts = [n.get('ko')] + [c.get('ko') for c in n.get('choices', [])]
            for t in texts:
                if t:
                    out[fnv1a(f'ko|{t}')] = t
    # bộ thẻ câu MC (src/content/ko-deck.json)
    for c in json.load(open(os.path.join(C, 'ko-deck.json'), encoding='utf-8')):
        out[fnv1a(f"ko|{c['ko']}")] = c['ko']
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--voice', default='F1', help='giọng Supertonic (F1..F5, M1..M5)')
    ap.add_argument('--bitrate', default='56k')
    a = ap.parse_args()
    import soundfile as sf
    from supertonic import TTS

    items = lines()
    os.makedirs(OUT, exist_ok=True)
    todo = {k: t for k, t in items.items() if not os.path.exists(os.path.join(OUT, k + '.mp3'))}
    print(f'{len(items)} Korean clips, {len(todo)} to generate', flush=True)
    if todo:
        tts = TTS(model='supertonic-3')
        style = tts.get_voice_style(a.voice)
        for i, (k, t) in enumerate(todo.items()):
            wav, _ = tts.synthesize(t, voice_style=style, lang='ko')
            with tempfile.TemporaryDirectory() as td:
                wav_path = os.path.join(td, 'a.wav')
                sf.write(wav_path, wav.squeeze(), tts.sample_rate)
                subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', wav_path, '-ac', '1', '-b:a', a.bitrate,
                                os.path.join(OUT, k + '.mp3')], check=True)
            if i % 20 == 0:
                print(f'{i + 1}/{len(todo)}', flush=True)
    json.dump(sorted(items), open(MANIFEST, 'w', encoding='utf-8', newline='\n'), indent=0)
    print('done', len(items))


if __name__ == '__main__':
    main()
