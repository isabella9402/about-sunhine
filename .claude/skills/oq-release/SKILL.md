---
name: oq-release
description: Quy trình mỗi đợt phát triển và phát hành Office Quest: chia đợt, kiểm tra, commit, tạo giọng, deploy GitHub Pages, kiểm CI. Dùng khi bắt đầu hoặc kết thúc một đợt.
---
# Một đợt (batch) từ đầu đến cuối

1. **Kế hoạch** (pm): việc, vai, file, tiêu chí xong. Đánh dấu việc chủ game tự làm được → hỏi trước.
2. **Làm**: game-designer (nội dung), ui-ux (giao diện), dev (logic) — brief tự đủ, mỗi vai chỉ sửa file được giao, không commit.
3. **Kiểm**: `npx tsc -b && npx vitest run`; UI đổi → Playwright khung iPhone (skill oq-playtest). qa/fun-qa chỉ khi đợt lớn hoặc chủ game yêu cầu (tốn token); nếu không thì nhờ chủ game chơi thử theo checklist ở `docs/HUONG-DAN-TU-LAM.md` mục 3.
4. **Commit** lên nhánh `claude/stoic-gates-94ke85` (không PR). Message tiếng Anh ngắn + trailer Co-Authored-By / Claude-Session theo hướng dẫn phiên. Không đưa model id, email vào commit.
5. **Giọng** (skill oq-voice) nếu có câu mới/đổi.
6. **Toàn bộ test đạt 100%** + `npx vite build`.
7. **Deploy**: chủ game quyết định. Mặc định chủ game tự chạy `git push origin claude/stoic-gates-94ke85:main`; Claude chỉ deploy khi được bảo rõ trong lượt đó.
8. **CI**: theo dõi `gh api 'repos/isabella9402/about-sunhine/actions/runs?branch=main&per_page=1'` tới `completed success`.
9. Báo cáo tiếng Việt ngắn: đã làm gì, số liệu kiểm tra, việc chủ game cần làm, phần chưa làm.

Tách đợt: nếu đợt trước chưa lên main, giữ đợt sau ở commit riêng; khi deploy chỉ đưa commit của đợt trước lên main (cherry-pick vào nhánh tạm rồi fast-forward main).
Không chạy prettier trên file repo. Không đổi lịch sử nhánh người khác.
