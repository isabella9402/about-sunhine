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

## Bản prototype hiện có (Day 1, Stage 1)

- Văn phòng pixel gồm HR, open space, IT Helpdesk, pantry, phòng họp và sảnh vào; 9 nhân vật (RM, Jin, Suga, J-Hope, Jimin, V, Jungkook, Bank, Copter).
- 5 mission hội thoại (4 chính, 1 phụ). Đáp án được xáo trộn mỗi lần, có giải thích tiếng Việt và câu mẫu tốt hơn.
- Email buổi sáng, tutorial tiếng Việt, đồng hồ trong ngày, màn tổng kết cuối ngày.
- XP và level (Intern I → III), uy tín với Team / Boss, sổ từ vựng (24 từ), đọc câu bằng giọng đọc của trình duyệt (mỗi nhân vật một giọng).
- Hướng dẫn tiếng Việt giảm dần theo stage, có thể chỉnh trong ⚙️.
- Tự lưu tiến trình (localStorage), cài được như app (PWA).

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
