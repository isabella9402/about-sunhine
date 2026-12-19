---
name: oq-content
description: Cách viết và sửa nội dung Office Quest (mission JSON, sự kiện, Slack, lớp tối, từ vựng, thẻ tiếng Hàn) đúng khung, đúng quy tắc học và đời thật. Dùng trước khi tạo hoặc sửa bất kỳ file nào trong src/content.
---
# Viết nội dung Office Quest

## Khung mission (`src/content/missions/stageN/sN-dDD-slug.json`)
Copy khung từ một bài cùng stage. Trường chính: `id, stage, day, kind (main|side|review), type, channel, title, title_vi, npc, location, vocab[], xp, start, nodes[]`.
Node: `id, npcLine, npcLine_vi, guide_vi, choices[]` hoặc `end`. Choice: `text, text_vi, score, rep, explain_vi, react, react_vi, better, better_vi, next, retry`.
Lớp tối MC: thêm `ko` (Hangul), `ko_vi`, `ko_chunks[{ko, rr, vi, note_vi?}]` (ghép chunk bằng 1 dấu cách phải ra đúng `ko`).
Thêm bài mới → thêm id vào `days.json` (mỗi ngày tối đa thêm 1, trước bài cuối ngày).

## Điểm
≥ 20 great · 8–19 ok · < 8 sai (thường `"retry": true`). Câu đúng phải được bộ chấm viết (writingCoach) cho "great".

## Quy tắc học (có test tự động)
- Đáp án đúng **không** thường là câu dài nhất (≤ 45% nút), đôi khi là câu ngắn nhất; không bao giờ dài hơn đối thủ dài nhất ≥ 1,2 lần.
- Đa số nút có 3 lựa chọn. Độ dài: stage 1–2: 6–14 từ; 3–5: 10–20; 6–10: 15–20 (tối đa ~28).
- ~30% nút có 1 đáp án mắc lỗi thật của người Việt (mạo từ, thì, "discuss about", "informations", "Can you explain me", "I am agree", "same same"...), `explain_vi` trích đúng cụm sai + quy tắc ngắn, `better` là câu đã sửa. Tối đa 2/bài.
- Từ vựng: dùng lại id sẵn có; thêm mới phải có IPA.

## Quy tắc nội dung
- Đời thật công ty IT outsourcing Việt Nam (Jira, Slack, BrSE, CR, UAT, OT, thưởng Tết, handover...). Mỗi bài ≥ 1 câu đùa nhẹ đúng tính cách.
- Tiếng Anh: không dấu tiếng Việt (trừ Tomás, café, pâté), chính tả Mỹ.
- Mọi câu tiếng Anh có bản dịch tiếng Việt tự nhiên (anh/chị/em, tên riêng; tránh "của bạn" với đồng nghiệp).
- Bank (CEO) & Copter (PA): cặp đôi bí mật, chỉ gợi ý tinh tế, **không thêm/bớt/sửa** nhánh gossip và câu 😉 của họ.
- Dùng NPC có sẵn, đúng vai (xem `npcs.json`; J-Hope là Engineering Manager từ stage 6).
- Giữ đồ thị hợp lệ: mọi node tới được, `next` đúng id, có kết thúc.

## Chi phí giọng
Mỗi câu tiếng Anh/Hàn thêm hoặc đổi = 1 clip phải tạo lại → chỉ đổi đúng câu cần đổi.

## Kiểm tra
`npx tsc -b && npx vitest run` — chỉ được lỗi test thiếu clip giọng cho tới khi tạo giọng xong.
