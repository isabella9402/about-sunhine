# 🏢 Office Quest: học tiếng Anh IT

Game pixel art chạy trên web (PC và điện thoại). Bạn vào vai thực tập sinh ở công ty phần mềm, đi làm mỗi ngày, giao tiếp **100% bằng tiếng Anh chuyên ngành IT**, có **hướng dẫn tiếng Việt** ở giai đoạn đầu, và thăng tiến từ **Intern** lên **Director of Delivery**.

🎮 **Chơi ngay:** https://isabella9402.github.io/about-sunhine/

Thiết kế chi tiết xem ở [`PLAN.md`](PLAN.md). Mẫu so sánh phong cách đồ họa: [`mockups/art-styles.html`](mockups/art-styles.html).

## Chạy thử

```bash
npm install
npm run dev        # mở http://localhost:5173 (điện thoại cùng mạng wifi: dùng địa chỉ Network)
npm run build      # build ra thư mục dist/
```

## Điều khiển

| | Máy tính | Điện thoại |
|---|---|---|
| Di chuyển | Phím mũi tên / W A S D | Chạm vào sàn |
| Nói chuyện | Space / E / Enter | Chạm vào nhân vật, hoặc nút 💬 Talk |
| Chọn câu trả lời | Phím 1 2 3 | Chạm |

## Nội dung hiện có: Stage 1 (Intern), 5 ngày

| Ngày | Chủ đề | Mission |
|---|---|---|
| 1 | Ngày đầu đi làm | Gặp mentor, nhận laptop (HR), cài VPN (IT), cà phê với Tech Lead, báo cáo cuối ngày |
| 2 | Daily stand-up | Báo cáo Yesterday/Today/Blockers, nhận ticket đầu tiên (Slack), đi ăn trưa |
| 3 | Pull request đầu tiên | Hỏi về Git, xử lý góp ý code review (Slack), góp ý thiết kế |
| 4 | Săn lỗi | QA báo bug, trả lời email khách hàng, đổi mật khẩu |
| 5 | Demo và đánh giá | Demo ở sprint review, **Performance Review → thăng chức Fresher** |

Tổng cộng 16 mission và 66 từ vựng IT. Tin nhắn Slack/email nằm trong 💻 Laptop, từ vựng được ôn theo lịch lặp lại ngắt quãng (☕ Ôn tập trong 📖).

## Tính năng

- Văn phòng pixel gồm HR, open space, IT Helpdesk, pantry, phòng họp và sảnh vào; 9 nhân vật (RM, Jin, Suga, J-Hope, Jimin, V, Jungkook, Bank, Copter).
- 5 mission hội thoại (4 chính, 1 phụ). Đáp án được xáo trộn mỗi lần, có giải thích tiếng Việt và câu mẫu tốt hơn.
- Email buổi sáng, tutorial tiếng Việt, đồng hồ trong ngày, màn tổng kết cuối ngày.
- XP và level (Intern I → III), uy tín với Team / Boss, sổ từ vựng (24 từ), đọc câu bằng giọng đọc của trình duyệt (mỗi nhân vật một giọng).
- Hướng dẫn tiếng Việt giảm dần theo stage, có thể chỉnh trong ⚙️.
- Tự lưu tiến trình (localStorage), cài được như app (PWA).

## Tài liệu

- `docs/CHI-DAN-TAO-GAME.md`: chỉ dẫn làm game đến stage cuối (nguyên tắc, cấu trúc, quy trình).
- `docs/STUDIO.md`: đội agent phát triển game (pm, game-designer, ui-ux, dev, qa, fun-qa) và skill.
- `docs/HUONG-DAN-TU-LAM.md`: tự tạo giọng đọc, deploy, chơi thử trên máy Windows.

## Cấu trúc

```
src/
  content/   ← nội dung game (JSON): missions/, npcs, vocab, stages, days
  game/      ← Phaser: art.ts (pixel art vẽ bằng code), map.ts, OfficeScene.ts
  ui/        ← React: HUD, hộp thoại, task, sổ từ vựng, cài đặt, các màn hình
  systems/   ← XP/level, mở khóa mission, lớp hướng dẫn tiếng Việt
  store/     ← trạng thái game + lưu tiến trình (zustand)
  speech/    ← đọc tiếng Anh (Web Speech API)
```

**Thêm mission mới:** tạo file JSON trong `src/content/missions/stageN/` theo mẫu có sẵn, rồi thêm id vào `src/content/days.json`. Không cần sửa code.

## Đưa lên web

Workflow `.github/workflows/deploy.yml` tự build và đưa lên GitHub Pages khi push vào `main`. Cần bật một lần trong **Settings → Pages → Source: GitHub Actions**.

## Asset gốc

File asset tải về (nhân vật, nội thất…) nằm ở repo **riêng tư** `about-sunhine-assets`,
vì nhiều bộ có giấy phép cấm đăng lại file gốc. Repo này chỉ chứa những sprite game thực sự dùng.
Đừng upload file asset gốc vào repo này (repo công khai).

## Ghi công

- Sprite nhân vật: bộ "office crew" miễn phí trên itch.io (file gốc ở repo asset riêng tư),
  xuất sang `public/sprites/crew/` bằng `python3 scripts/build_crew.py ../about-sunhine-assets`.
