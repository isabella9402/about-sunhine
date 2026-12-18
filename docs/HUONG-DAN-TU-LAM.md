# 🛠️ Hướng dẫn tự làm (máy Windows 11)

Những việc bạn có thể tự làm trên máy mình để rút ngắn thời gian mà vẫn giữ nguyên chất lượng.
Mọi lệnh đều gõ trong **PowerShell** (nhấn phím Windows → gõ `PowerShell` → Enter). Dấu nhắc đúng bắt đầu bằng `PS C:\...>`.

Cách dán lệnh: bấm nút copy ở khung lệnh → chuột phải vào cửa sổ PowerShell (hoặc Ctrl+V) → Enter. Đợi dấu nhắc hiện lại rồi mới dán lệnh tiếp.

---

## 1. Tạo giọng đọc (việc tốn thời gian nhất)

Máy bạn tạo giọng nhanh hơn máy cloud khoảng 2,5 lần (khoảng 50 clip/phút), cùng model và cùng giọng nên chất lượng y hệt.

### Mỗi lần Claude báo "chạy giọng đi"
```powershell
cd $HOME\about-sunhine
$py = "$HOME\oq-tts\Scripts\python.exe"
git pull
& $py scripts\gen_audio.py --model-dir "$HOME\oq-tts\kokoro"
& $py scripts\gen_audio_ko.py
git add public src/content/audio-manifest.json src/content/audio-ko-manifest.json
git commit -m "voice clips"
git push
```
- Dòng `15796 clips, 381 to generate`: số clip cần tạo. Các dòng `25/381`, `50/381`…: tiến độ. Dòng `done …`: xong.
- Script chỉ tạo câu mới hoặc câu đã sửa. Lỡ tắt giữa chừng thì chạy lại, nó làm tiếp phần còn thiếu.
- Push xong thì nhắn Claude **"xong"**. Claude sẽ chạy toàn bộ test.

### Lưu ý quan trọng
- **Không chạy cùng lúc với máy cloud**: hai bên sẽ đụng nhau ở file danh sách clip. Chỉ chạy khi Claude báo.
- **Không chạy `--prune`**: lệnh này xoá clip cũ, mà bản game cũ còn trong bộ nhớ đệm của điện thoại vẫn cần chúng.
- Chạy thử một bài thì thêm `--only tên-bài`. Lệnh thử không ghi danh sách clip, nên **không commit kết quả chạy thử**.

### Sửa các lỗi hay gặp
| Lỗi | Cách sửa |
|---|---|
| `git pull` báo `untracked working tree files would be overwritten` rồi `Aborting` | `git checkout -- src/content/audio-manifest.json` → `git clean -f public/audio` → `git pull` (chỉ xoá clip chưa lưu vào git) |
| `git push` báo `GH007 … private email` | `git config --global user.email "208745120+isabella9402@users.noreply.github.com"` → `git commit --amend --reset-author --no-edit` → `git push` |
| `git push` báo `rejected … fetch first` | `git pull` rồi `git push` lại |
| `… is not recognized` (không tìm thấy lệnh) | Đóng PowerShell, mở lại. Vẫn lỗi thì cài lại phần mềm đó (mục 4) |
| Chữ đỏ khác | Chụp màn hình gửi Claude |

---

## 2. Tự deploy lên web

Chỉ deploy **sau khi Claude báo test đã đạt**.
```powershell
cd $HOME\about-sunhine
git push origin claude/stoic-gates-94ke85:main
```
- Thành công sẽ hiện `xxxxxxx..yyyyyyy  claude/stoic-gates-94ke85 -> main`.
- Theo dõi ở https://github.com/isabella9402/about-sunhine/actions (khoảng 3–5 phút).
  - ✅ xanh: web đã cập nhật. Trên iPhone tải lại trang (kéo xuống) để thấy bản mới.
  - ❌ đỏ: test thất bại, web giữ bản cũ, không hỏng gì. Chụp màn hình gửi Claude.
- Nếu báo `rejected (non-fast-forward)`: nhánh main có thay đổi mà nhánh feature chưa có. Đừng ép push, hãy báo Claude.

---

## 3. Tự chơi thử thay đội QA (tiết kiệm token)

Sau mỗi lần deploy, chơi thử phần mới trên iPhone rồi gửi Claude ảnh chụp kèm 1–2 dòng ghi chú. Như vậy không cần lập đội QA bằng agent.

**Checklist nhanh (10 phút):**
- [ ] Mở game, không bị màn trắng hay màn "😵 Ối…".
- [ ] Làm 1 task: chữ không tràn, bấm đáp án dễ, có giọng đọc, có bản dịch.
- [ ] Đáp án đúng **không** luôn là câu dài nhất.
- [ ] Câu nào nghe không tự nhiên hoặc không giống đời thật: chụp lại.
- [ ] Sổ tay → ☕ Ôn tập: gõ từ được, bàn phím không che ô nhập.
- [ ] Sổ tay → 🎙️ Luyện nói → 🧠 Tự nói: micro chạy, có điểm.
- [ ] Sổ tay → 🌙 Lớp tối → MC → 🃏 Thẻ câu MC: lật thẻ có giọng Hàn.
- [ ] Máy có nóng hoặc tụt pin nhanh không.

**Cách ghi chú hiệu quả:** "Ngày 23, task hotfix, câu 2: đáp án B nghe kỳ, người thật sẽ nói …". Càng cụ thể thì Claude sửa càng nhanh và tốn ít token.

---

## 4. Cài lại từ đầu (khi đổi máy)

```powershell
# 1. Công cụ (ffmpeg cài thủ công vì winget hay bị phần mềm diệt virus chặn)
winget install -e --id Python.Python.3.12
winget install -e --id Git.Git
winget install -e --id GitHub.cli
curl.exe -L -o $HOME\Downloads\ffmpeg.zip https://github.com/GyanD/codexffmpeg/releases/download/9.0.2/ffmpeg-9.0.2-essentials_build.zip
Expand-Archive $HOME\Downloads\ffmpeg.zip -DestinationPath $HOME\ffmpeg -Force
[Environment]::SetEnvironmentVariable('Path', [Environment]::GetEnvironmentVariable('Path','User') + ";$HOME\ffmpeg\ffmpeg-9.0.2-essentials_build\bin", 'User')
```
**Đóng PowerShell, mở lại**, rồi chạy tiếp:
```powershell
# 2. Đăng nhập GitHub (GitHub.com → HTTPS → Login with a web browser → nhập mã trên trình duyệt)
gh auth login
cd ~
gh repo clone isabella9402/about-sunhine
cd about-sunhine
git checkout claude/stoic-gates-94ke85
git config --global user.name "Isabella"
git config --global user.email "208745120+isabella9402@users.noreply.github.com"

# 3. Thư viện tạo giọng
py -3.12 -m venv $HOME\oq-tts
$py = "$HOME\oq-tts\Scripts\python.exe"
& $py -m pip install kokoro-onnx==0.6.1 misaki==0.7.4 soundfile num2words spacy supertonic
& $py -m pip install https://github.com/explosion/spacy-models/releases/download/en_core_web_sm-3.8.0/en_core_web_sm-3.8.0-py3-none-any.whl

# 4. Model giọng (khoảng 330 MB)
mkdir $HOME\oq-tts\kokoro
curl.exe -L -o $HOME\oq-tts\kokoro\kokoro-v1.0.onnx https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/kokoro-v1.0.onnx
curl.exe -L -o $HOME\oq-tts\kokoro\voices-v1.0.bin https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/voices-v1.0.bin
```
Kiểm tra: `ffmpeg -version`, `git --version`, `gh --version`, `py -3.12 --version`. Cả 4 lệnh đều hiện số phiên bản là được.

---

## 5. Chia việc với Claude để tiết kiệm token

**Quy tắc:** việc nào bạn có thể tự làm thủ công, Claude phải **hỏi trước** và để bạn quyết định ai làm. Ví dụ: tạo giọng, deploy, chơi thử, nghe thử giọng mẫu, push/pull.

| Việc | Ai làm | Ghi chú |
|---|---|---|
| Viết nội dung, code, test | Claude | Một agent viết nội dung, Claude làm code. Chỉ sửa đúng câu cần sửa để ít clip phải tạo lại |
| Tạo giọng đọc | **Bạn** | Mục 1 |
| Chạy toàn bộ test | Claude | Sau khi bạn push giọng |
| Deploy | **Bạn** | Mục 2. Claude không tự deploy, chỉ báo "test đạt, sẵn sàng deploy" |
| Chơi thử và góp ý | **Bạn** | Mục 3, thay cho đội QA bằng agent |

Mẹo: gom nhiều yêu cầu vào một tin nhắn, nói rõ "làm gọn" nếu không cần QA, và không cần Claude báo tiến độ giữa chừng.
