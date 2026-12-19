---
name: oq-voice
description: Quy trình tạo giọng đọc (clip mp3) cho Office Quest sau khi nội dung đổi. Dùng khi test báo thiếu clip, khi đổi giọng NPC trong voices.json, hoặc trước khi release.
---
# Tạo giọng đọc

**Hỏi chủ game trước**: tự chạy trên máy Windows (nhanh ~2,5 lần, ~50 clip/phút) hay để Claude chạy trên cloud (~20 clip/phút). Đếm số clip thiếu trước khi hỏi:
```bash
python3 - <<'PY'
import sys,os; sys.path.insert(0,'scripts'); import gen_audio as g
it=g.collect(); print(sum(not os.path.exists(f'public/audio/{k}.mp3') for k in it), 'clip tiếng Anh thiếu')
PY
```

## Chủ game tự chạy (PowerShell)
Commit nội dung lên nhánh feature trước, rồi gửi chủ game đúng khối lệnh trong `docs/HUONG-DAN-TU-LAM.md` mục 1. Khi chủ game báo "xong": `git pull --ff-only`, chạy toàn bộ test.

## Claude chạy trên cloud
- Tiếng Anh (Kokoro): `python3 scripts/gen_audio.py --model-dir <thư mục có kokoro-v1.0.onnx + voices-v1.0.bin>` (tải từ github.com/thewh1teagle/kokoro-onnx releases model-files-v1.0; cần `pip install kokoro-onnx==0.6.1 misaki==0.7.4 soundfile num2words spacy` + en_core_web_sm 3.8.0, ffmpeg).
- Tiếng Hàn (Supertonic): `HF_HUB_DISABLE_XET=1 python scripts/gen_audio_ko.py` (`pip install supertonic soundfile`).
- Chạy nền với timeout dài; nhiều clip thì commit WIP lên nhánh feature (không lên main).

## Quy tắc
- **Không bao giờ** chạy `--prune` và không xoá clip cũ (bản cũ trong cache điện thoại vẫn cần).
- Không chạy cùng lúc ở hai máy (đụng file manifest).
- Đổi hỗn hợp giọng trong `src/content/voices.json` → tăng phiên bản (`tomas@3` → `tomas@4`), kiểm độ rõ bằng nhận dạng giọng nói nếu có thể, gửi file mẫu để chủ game nghe trước.
- Xong khi: `npx vitest run` đạt 100% (kể cả test clip).
