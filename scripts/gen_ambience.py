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
    "Guys, the deploy is done!", "Who ate my sandwich?", "Hahaha, stop it!", "Hahaha!", "Ha! Classic.", "Oh my god, no!",
    "Yes! It finally works!", "Hey, hey, come look at this.", "Wait, wait, wait.", "No no no, don't merge that!",
    "Did you see the new designs?", "Okay team, quick sync!", "Who wants pizza?", "Seriously? Again?",
    "That's hilarious.", "I'm literally dying.", "Can someone help me with Docker?", "Happy birthday, Minh!",
    "Oh, nice one!", "Ten minutes, I promise.", "Let's go, let's go!", "Who's got the HDMI cable?",
    "Hello? Can you hear me?", "Sorry, you're on mute.", "Okay, I'm sharing now.", "The QA found another bug.",
    "Ugh, merge conflicts.", "Friday release? Are you crazy?", "Look at this meme, hahaha.", "Thank you so much!",
    "Morning! How was the weekend?", "Who booked the meeting room?", "We're live in five!", "Wow, that's fast.",
    "Mm-hmm, yeah, yeah.", "No way, really?", "I'll grab the snacks.", "Okay, okay, I'm coming!",
]
LAUGHS = ["Hahaha!", "Hahaha, stop it!", "Ha! Classic.", "Look at this meme, hahaha.", "I'm literally dying."]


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
    layers = {k: (np.zeros(n), np.zeros(n)) for k in ('near', 'mid', 'far')}
    laugh_idx = [i for i, l in enumerate(LINES) if l in LAUGHS]

    def place(c, layer, gain, start=None):
        start = rng.randrange(n) if start is None else start % n
        pan = rng.uniform(-0.9, 0.9)
        idx = (start + np.arange(len(c))) % n
        L, R = layers[layer]
        np.add.at(L, idx, c * gain * (1 - pan) / 2)
        np.add.at(R, idx, c * gain * (1 + pan) / 2)

    # văn phòng IT đông người: ~10 người nói cùng lúc, gần thì nghe rõ hơn, xa thì lẫn vào nhau
    for _ in range(int(a.seconds * 1.2)):
        place(clips[rng.randrange(len(clips))], 'near', rng.uniform(0.35, 0.6))
    for _ in range(int(a.seconds * 2.2)):
        place(clips[rng.randrange(len(clips))], 'mid', rng.uniform(0.25, 0.45))
    for _ in range(int(a.seconds * 3.5)):
        place(clips[rng.randrange(len(clips))], 'far', rng.uniform(0.2, 0.4))
    # thỉnh thoảng cả nhóm cười rộ lên
    for _ in range(a.seconds // 8):
        t0 = rng.randrange(n)
        for j in range(rng.randint(3, 5)):
            place(clips[rng.choice(laugh_idx)], rng.choice(['near', 'mid']), rng.uniform(0.35, 0.55), t0 + rng.randrange(SR // 2) + j * SR // 5)
    # vang phòng: tích chập vòng với nhiễu tắt dần (FFT vốn là tích chập vòng → không hở chỗ nối)
    t = np.arange(int(SR * 0.7)) / SR
    ir = np.random.default_rng(1).standard_normal(len(t)) * np.exp(-t / 0.2)
    ir[0] = 3.0
    irp = np.zeros(n)
    irp[: len(ir)] = ir / np.abs(ir).sum() * 4
    spec_ir = np.fft.rfft(irp)
    cut = {'near': 4200, 'mid': 2600, 'far': 1400}
    wet_mix = {'near': 0.3, 'mid': 0.45, 'far': 0.6}
    out = []
    for ch in (0, 1):
        acc = np.zeros(n)
        for k, chans in layers.items():
            x = chans[ch]
            wet = np.fft.irfft(np.fft.rfft(x) * spec_ir, n)
            acc += lowpass((1 - wet_mix[k]) * x + wet_mix[k] * wet, cut[k])
        out.append(acc)
    st = np.stack(out, 1)
    # tiếng nền phòng (điều hòa)
    hum = lowpass(np.random.default_rng(2).standard_normal(n), 250) * 0.02
    st += hum[:, None]
    # chuẩn hóa độ to: RMS khoảng -18 dBFS, nén đỉnh mềm để không vỡ tiếng
    st *= 10 ** (-18 / 20) / np.sqrt(np.mean(st ** 2))
    st = np.tanh(st * 1.4) / 1.4
    st *= 0.89 / np.max(np.abs(st))
    os.makedirs(OUT, exist_ok=True)
    import soundfile as sf
    with tempfile.NamedTemporaryFile(suffix='.wav') as w:
        sf.write(w.name, st.astype(np.float32), SR)
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', w.name, '-ac', '2', '-b:a', '80k',
                        os.path.join(OUT, 'office-murmur.mp3')], check=True)
    print('done', os.path.join(OUT, 'office-murmur.mp3'))


if __name__ == '__main__':
    main()
