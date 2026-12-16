"""Tạo tiếng xì xào văn phòng (walla) từ chính các giọng Kokoro của game, phát lặp liền mạch.

Nhiều người nói chồng lên nhau ở xa: lọc bớt tần số cao (nghe không rõ chữ), thêm vang phòng,
đặt vòng tròn trên trục thời gian nên nối cuối–đầu không bị giật. Chạy:
  python3 scripts/gen_ambience.py --model-dir <thư mục kokoro>
"""
import argparse, json, os, random, subprocess, tempfile
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
C = os.path.join(ROOT, 'src', 'content')
OUT = os.path.join(ROOT, 'public', 'audio', 'ambience')
SR = 24000
LINES = [
    "Did you push the fix?", "Lunch at twelve?", "The build is red again.", "Can you review my PR?",
    "Who broke staging?", "I'll ping you after the call.", "Let's take this offline.", "Is the meeting still on?",
    "It works on my machine.", "Coffee run, anyone?", "I'm blocked on the API.", "The client loved the demo!",
    "Sure, give me five minutes.", "Wait, which branch is that?", "Can you share your screen?", "That's a good point.",
    "I think it's a cache issue.", "We need to talk about the deadline.", "Haha, no way!", "Okay, sounds good.",
    "Did anyone see my charger?", "The printer is jammed again.", "Let me check the logs.", "Who's on call tonight?",
    "I'll write a ticket for that.", "Nice, ship it!", "Hmm, that's weird.", "Are we doing retro today?",
    "Can we move it to Thursday?", "I just merged it.", "Thanks, you saved my life.", "Yeah, I know, I know.",
    "What time is the standup?", "The Wi-Fi is so slow today.", "Bubble tea later?", "Right, exactly.",
    "Let me grab a coffee first.", "No, the other button.", "Okay, let's try again.", "Good morning, everyone!",
]


def lowpass(x, cutoff):
    f = np.fft.rfft(x)
    freqs = np.fft.rfftfreq(len(x), 1 / SR)
    f *= 1 / (1 + (freqs / cutoff) ** 4)  # dốc mềm
    return np.fft.irfft(f, len(x))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--model-dir', required=True)
    ap.add_argument('--seconds', type=int, default=64)
    a = ap.parse_args()
    from kokoro_onnx import Kokoro
    k = Kokoro(os.path.join(a.model_dir, 'kokoro-v1.0.onnx'), os.path.join(a.model_dir, 'voices-v1.0.bin'))
    blends = json.load(open(os.path.join(C, 'voices.json'), encoding='utf-8'))['blends']
    rng = random.Random(42)
    clips = []
    for i, line in enumerate(LINES):
        mix = blends[list(blends)[i % len(blends)]]
        style = sum(k.get_voice_style(n) * w for n, w in mix.items())
        lang = 'en-gb' if all(n.startswith('b') for n in mix) else 'en-us'
        s, sr = k.create(line, voice=style, speed=rng.uniform(0.95, 1.15), lang=lang)
        assert sr == SR
        clips.append(np.asarray(s, dtype=np.float32))
    n = SR * a.seconds
    left, right = np.zeros(n), np.zeros(n)
    # ~6 người nói cùng lúc ở các khoảng cách khác nhau; đặt vòng tròn để vòng lặp liền mạch
    for _ in range(int(a.seconds * 1.6)):
        c = clips[rng.randrange(len(clips))]
        start = rng.randrange(n)
        gain = rng.uniform(0.08, 0.3)
        pan = rng.uniform(-0.8, 0.8)
        idx = (start + np.arange(len(c))) % n
        np.add.at(left, idx, c * gain * (1 - pan) / 2)
        np.add.at(right, idx, c * gain * (1 + pan) / 2)
    # vang phòng: tích chập vòng với nhiễu tắt dần (FFT vốn là tích chập vòng → không hở chỗ nối)
    t = np.arange(int(SR * 0.7)) / SR
    ir = np.random.default_rng(1).standard_normal(len(t)) * np.exp(-t / 0.18)
    ir[0] = 3.0
    irp = np.zeros(n)
    irp[: len(ir)] = ir / np.abs(ir).sum() * 4
    out = []
    for ch in (left, right):
        wet = np.fft.irfft(np.fft.rfft(ch) * np.fft.rfft(irp), n)
        mix = 0.55 * ch + 0.45 * wet
        mix = lowpass(mix, 1700)  # ở xa: nghe tiếng người nhưng không rõ chữ
        out.append(mix)
    st = np.stack(out, 1)
    # tiếng nền phòng (điều hòa) rất nhỏ
    hum = lowpass(np.random.default_rng(2).standard_normal(n), 250) * 0.01
    st += hum[:, None]
    st *= 0.2 / np.max(np.abs(st))  # khoảng -14 dBFS: chỉ là nền
    os.makedirs(OUT, exist_ok=True)
    import soundfile as sf
    with tempfile.NamedTemporaryFile(suffix='.wav') as w:
        sf.write(w.name, st.astype(np.float32), SR)
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', w.name, '-ac', '2', '-b:a', '64k',
                        os.path.join(OUT, 'office-murmur.mp3')], check=True)
    print('done', os.path.join(OUT, 'office-murmur.mp3'))


if __name__ == '__main__':
    main()
