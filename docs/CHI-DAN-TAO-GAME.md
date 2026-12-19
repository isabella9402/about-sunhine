# 📘 Chỉ dẫn tạo game Office Quest (từ Stage 1 đến Stage cuối)

Tài liệu gốc để bất kỳ ai (người hay AI) tiếp tục làm game mà vẫn giữ đúng tinh thần, chất lượng và quy trình.
Thiết kế ban đầu chi tiết ở `PLAN.md`. Hướng dẫn việc tự làm trên máy Windows ở `docs/HUONG-DAN-TU-LAM.md`. Đội agent và skill ở `docs/STUDIO.md`.

---

## 1. Game là gì

- **Office Quest**: game web (PC + iPhone) học **tiếng Anh giao tiếp ngành IT** cho người Việt.
- Người chơi là một bạn Gen Z vào **Sunshine Software**, công ty phần mềm Việt Nam làm cho khách nước ngoài. Trong **50 ngày, 10 stage**, bạn ấy lên từ **Intern** tới **Director of Delivery**.
- Bản đồ văn phòng pixel-art nhìn từ trên xuống. Đi tới NPC để nói chuyện, mỗi task là một hội thoại nhiều lựa chọn.
- **Chỉ để tự chơi**, không bán. Asset có giấy phép hạn chế phải để ở repo riêng tư `about-sunhine-assets`, không đưa vào repo game (repo công khai).

## 2. Nguyên tắc bất di bất dịch

1. **Đời thật trên hết.** Mọi tình huống, mọi câu thoại phải có thật ở công ty IT outsourcing Việt Nam: Jira, Slack, BrSE, CR, UAT sign-off, lương tháng 13 và thưởng Tết, OT, handover… Mỗi lần thêm nội dung lớn, cho một người hoặc agent "12 năm trong ngành" soát lại xem có thật không.
2. **Đùa xen kẽ.** Mỗi bài có ít nhất một câu đùa nhẹ, đúng tính cách nhân vật, kiểu đời văn phòng: máy in, điều hoà, deploy thứ Sáu…
3. **Bank (CEO) và Copter (PA) là cặp đôi bí mật.** Chỉ gợi ý tinh tế. **Không thêm, bớt hay sửa** các nhánh gossip và câu 😉 của hai người. Hai người **ở cùng một văn phòng**.
4. **Tiếng Anh không có dấu tiếng Việt.** Ngoại lệ: tên riêng như Tomás, café, pâté. Dùng chính tả Mỹ (prioritize, organize).
5. **Mọi câu tiếng Anh đều có bản dịch tiếng Việt tự nhiên**: thoại NPC, đáp án, phản hồi, câu mẫu. Dùng anh/chị/em và tên riêng, tránh "của bạn" với đồng nghiệp và tránh dịch word-by-word.
6. **Phải đủ XP mới được thăng chức.** Performance Review cuối stage là cửa thăng chức.
7. **Đáp án đúng không được đoán ra nhờ độ dài.** Có test tự động kiểm tra (xem mục 6).
8. **Không xoá clip giọng cũ** (không chạy `gen_audio.py --prune`): bản game cũ còn trong bộ nhớ đệm của điện thoại vẫn cần chúng.
9. **Nhẹ máy iPhone**: không thêm hiệu ứng chạy liên tục. Phaser ngủ khi không ở màn chơi, tiếng nền dừng khi ẩn tab.

## 3. Lộ trình 10 stage (5 ngày mỗi stage, khoảng 31 bài mỗi stage)

| Stage | Chức danh | Ngày | CEFR | Trọng tâm giao tiếp | Độ dài đáp án |
|---|---|---|---|---|---|
| 1 | Intern | 1–5 | A2 | Làm quen, nhờ giúp, setup máy | 6–12 từ |
| 2 | Fresher | 6–10 | A2+ | Stand-up, Jira, xin nghỉ, báo lỗi | 8–14 |
| 3 | Junior Developer | 11–15 | B1 | Code review, hỏi requirement, yêu cầu mơ hồ | 10–16 |
| 4 | Middle Developer | 16–20 | B1+ | Estimate, demo, khách khác múi giờ, OT | 12–18 |
| 5 | Senior Developer | 21–25 | B2 | Kiến trúc, mentor, sự cố production, hotfix đêm | 14–20 |
| 6 | Tech Lead | 26–30 | B2+ | Sprint, 1-on-1, UAT, tăng lương | 15–20 (max 28) |
| 7 | Project Manager | 31–35 | C1 | Kick-off, rủi ro, người nghỉ việc, bàn giao | 15–20 (max 28) |
| 8 | Senior PM | 36–40 | C1 | CR, khách khó tính, presales/RFP | 15–20 |
| 9 | Program Manager | 41–45 | C1+ | Steering committee, ngân sách, PIP | 15–20 |
| 10 | Director of Delivery | 46–50 | C2 | Chiến lược, pitching, tuyển dụng, kết game | 15–20 |

- Mỗi ngày gồm stand-up, task chính, task phụ, email đầu ngày, Slack, sự kiện ngẫu nhiên, rồi tan làm và lớp tối.
- Ngày cuối của stage là **Performance Review**. Màn thăng chức có dòng chuyển cảnh thời gian ("6 tháng sau…").
- Hết ngày 50, lịch ôn từ vựng vẫn chạy tiếp theo ngày thật.

### Nhân vật (dùng NPC có sẵn, giữ đúng vai và tính cách)
RM (mentor, senior dev) · Jin (HR) · Suga (IT helpdesk) · J-Hope (tech lead, lên Engineering Manager từ stage 6) · Jimin (frontend) · V (QA) · Jungkook (backend) · Bank (CEO) · Copter (PA của CEO) · Tomás Reyes (QA, giọng gốc Tây Ban Nha) · Hana Sato (intern, giọng Nhật) · Mara Okafor (Product Owner phía khách) · Linh Tran (UX) · Daniel Kim (DevOps) · Celeste Ashford (lớp tối: tiếng Anh thượng lưu) · Han Seo-yeon (lớp tối: MC song ngữ Hàn–Anh).

### Lớp tối (sau giờ làm, điểm và chứng chỉ riêng, không ảnh hưởng thăng chức)
- **Elite English** (Celeste): 12 bài.
- **MC song ngữ Hàn–Anh** (Seo-yeon): 12 bài, kèm bộ **🃏 Thẻ câu MC** (`src/content/ko-deck.json`). Tiếng Hàn viết bằng **Hangul**, kèm phiên âm và bản dịch.
- Học được bất cứ lúc nào: Sổ tay → 🌙 Lớp tối.

## 4. Cấu trúc code

```
src/content/        nội dung JSON (không cần sửa code khi thêm bài)
  missions/stageN/  sN-dDD-slug.json, mỗi file một bài
  days.json         mỗi ngày: danh sách id bài, email đầu ngày, câu giới thiệu ngày mai
  stages.json       10 chức danh + CEFR
  npcs.json         nhân vật · voices.json: giọng từng nhân vật (pha trộn giọng Kokoro)
  vocab.json, vocab/*.json   từ vựng (bắt buộc có IPA)
  events/, slack.json, banter.json, extras.json   sự kiện, Slack, chuyện phiếm
  evening/elite, evening/mc  lớp tối · ko-deck.json: thẻ câu tiếng Hàn
  audio-manifest.json, audio-ko-manifest.json     danh sách clip giọng (script tự ghi)
src/game/     Phaser: bản đồ, NPC đi lại, camera
src/ui/       React: hội thoại, HUD, sổ tay, lớp tối, luyện nói, màn hình
src/systems/  luật game: mở khoá bài, XP/level, chấm câu viết (writingCoach), lớp tối, recap
src/store/    trạng thái và lưu tiến trình (zustand persist, key office-quest-save-v1)
src/speech/   giọng đọc (clip mp3, giọng máy khi thiếu), ghi âm, chấm ngữ điệu
scripts/      gen_audio.py (tiếng Anh, Kokoro), gen_audio_ko.py (tiếng Hàn, Supertonic)
tests/        vitest: nội dung, đồ thị hội thoại, cân độ dài đáp án, chấm câu viết, giọng đọc…
```

Công nghệ: Vite, React 19, TypeScript, Phaser 3, zustand, vitest. Deploy lên GitHub Pages bằng Actions mỗi khi `main` thay đổi.

## 5. Cách viết một bài (mission)

Mỗi bài có 4–6 nút quyết định. Đa số nút có 3 lựa chọn. Khung file (copy từ bài cùng stage):
```json
{ "id": "s4-d18-offshore-timezone", "stage": 4, "day": 18, "kind": "main", "type": "...", "channel": "slack",
  "title": "...", "title_vi": "...", "npc": "mara", "location": "...", "vocab": ["overlap-hours"], "xp": 40,
  "start": "start",
  "nodes": [{ "id": "start", "npcLine": "...", "npcLine_vi": "...", "guide_vi": "...",
    "choices": [{ "text": "...", "text_vi": "...", "score": 25, "rep": {"client": 1},
                  "explain_vi": "...", "react": "...", "react_vi": "...", "better": "...", "better_vi": "...",
                  "next": "n2" }] }] }
```
- **Điểm:** ≥ 20 là great, 8–19 là ok ("Not bad"), < 8 là sai (thường kèm `"retry": true`).
- **Đáp án sai có ích:** khoảng 30% số nút có một đáp án mắc **lỗi thật của người Việt** (mạo từ, thì, "discuss about", "informations", "Can you explain me", "I am agree"…). `explain_vi` trích đúng cụm sai và nêu quy tắc ngắn, `better` đưa câu đã sửa. Tối đa 2 lỗi như vậy mỗi bài.
- **Cân độ dài:** đáp án đúng không được thường là câu dài nhất. Đổi vị trí và độ dài đáp án đúng giữa các nút. Không bao giờ dài hơn đối thủ dài nhất từ 1,2 lần trở lên.
- **Câu đúng phải được bộ chấm viết cho "great"**: tránh viết kiểu "A or B" chung chung.
- **Từ vựng:** dùng lại id có sẵn. Thêm từ mới phải có IPA, nghĩa tiếng Việt và câu ví dụ.
- Thêm id bài vào `days.json`, mỗi ngày thêm tối đa 1 bài mới, đặt trước bài cuối ngày.
- **Chỉ sửa đúng câu cần sửa**: mỗi câu đổi là một clip giọng phải tạo lại.

## 6. Quy trình mỗi đợt

1. **Lên danh sách** (gọn): việc gì, ở file nào. Gom nhiều yêu cầu vào một đợt.
2. **Viết**: một agent viết nội dung theo brief chặt (chỉ sửa file được giao, không commit, không chạy script giọng). Claude tự làm phần code.
3. **Kiểm tra tự động**: `npx tsc -b && npx vitest run`. Trước khi có giọng, chỉ được phép lỗi 3 test kiểm tra đủ clip.
4. **Thử trên trình duyệt** chỗ có đổi giao diện (Playwright, khung iPhone 390×800).
5. **Commit** lên nhánh `claude/stoic-gates-94ke85`.
6. **Tạo giọng** trên máy Windows (xem `HUONG-DAN-TU-LAM.md`), push lên.
7. **Chạy toàn bộ test** (phải đạt 100%) và `npx vite build`.
8. **Deploy (chủ game tự làm)**: `git push origin claude/stoic-gates-94ke85:main`, rồi chờ Actions báo ✅. Claude không tự deploy.
9. **Chơi thử trên iPhone** theo checklist và góp ý. Góp ý sẽ vào đợt sau.

**Việc làm thủ công được** (tạo giọng, deploy, chơi thử, nghe thử giọng mẫu…): Claude phải hỏi trước, chủ game quyết định ai làm.

Muốn tách đợt (deploy riêng): đợt trước chưa lên main thì đợt sau chưa commit, hoặc khi deploy chỉ đưa các commit của đợt trước lên main.

## 7. Giọng đọc

- Tiếng Anh: **Kokoro** (ONNX, CPU). Mỗi nhân vật là một hỗn hợp giọng trong `voices.json`. Đổi hỗn hợp thì phải **tăng số phiên bản** (`tomas@2` → `tomas@3`) để clip được tạo lại.
- Giọng có accent: Tomás = 70% `em_alex` + 30% `am_eric`. Hana = 60% `jf_alpha` + 40% `af_nicole`. Đã kiểm tra bằng máy nhận dạng giọng nói: câu vẫn nghe rõ 100%.
- Tiếng Hàn: **Supertonic** giọng F1.
- Tên file clip là mã băm của "giọng|câu", nên câu không đổi thì không phải tạo lại.
- Thiếu clip thì game dùng giọng máy của thiết bị, nhưng test sẽ báo lỗi, không deploy được.

## 8. Học tập: những gì đã có, đừng làm mất

- Gợi ý tiếng Việt tự tắt dần theo trình độ. "💡 Vì sao?" giải thích sau mỗi câu.
- Chọn lại lần hai chỉ được nửa điểm. Chấm câu viết tự do (writingCoach) bắt lỗi ngữ pháp người Việt hay mắc.
- **Ôn từ (SRS):** chọn nghĩa với từ mới; với từ đã thuộc (★★ trở lên) thì nhìn nghĩa tiếng Việt để **gõ** từ tiếng Anh. Hết ngày 50 lịch vẫn chạy theo ngày thật.
- **Luyện nói:** 🔊 Đọc theo (chấm ngữ điệu, nhịp, rõ chữ) và 🧠 Tự nói (chỉ thấy ý tiếng Việt, tự nói ra tiếng Anh).
- Luyện thêm có trần XP mỗi ngày. Từ mới được rải ra 3 ngày cho khỏi dồn.

## 9. Việc có thể làm tiếp (backlog)

- Dùng lại từ vựng stage trước trong bài stage sau (ôn tự nhiên).
- Thêm accent cho khách hàng mới (Ấn, Úc…) khi có giọng phù hợp.
- Chế độ "phỏng vấn xin việc" sau khi tốt nghiệp game.
- Thống kê lỗi hay sai của người chơi, gợi ý bài ôn đúng chỗ yếu.

Mỗi khi thêm tính năng hay nội dung lớn, **cập nhật file này** (mục 3, 8, 9) để người làm sau nắm được.
