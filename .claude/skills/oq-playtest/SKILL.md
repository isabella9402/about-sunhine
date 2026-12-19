---
name: oq-playtest
description: Chơi thử Office Quest tự động bằng Playwright trên khung iPhone để kiểm giao diện và luồng chơi. Dùng sau khi đổi UI hoặc để tái hiện bug.
---
# Playtest tự động

Chạy dev server: `npx vite --port 5173 --bypass-lock` (nền), dừng bằng `pkill -f "vite --port 5173"`.
Playwright và Chromium có sẵn: `require('playwright')`, `chromium.launch()` không cần tham số. Script để ở scratchpad.

```js
const { chromium, devices } = require('playwright');
const b = await chromium.launch();
const p = await (await b.newContext({ ...devices['iPhone 13'] })).newPage();
const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.goto('http://localhost:5173/'); await p.waitForTimeout(1500);
// dựng trạng thái nhanh bằng store
await p.evaluate(() => window.__game.setState({ screen: 'play', day: 9, panel: 'notebook' }));
```

Mẹo:
- `window.__game` = zustand store (getState/setState: `startEvening(id)`, `resetAll()`, `screen`, `day`, `completed`, `vocab`, `srs`, `evening`...). `window.__office` = cảnh Phaser (chỉ có sau khi vào màn chơi).
- Lấy nội dung trong trang: `await import('/src/content/index.ts')` (MISSIONS, EVENING, VOCAB...). Đáp án bị xáo trộn: tìm theo chữ.
- Selector `text=...` khớp không phân biệt hoa thường và khớp một phần → dùng `button:has-text("...")` khi dễ trùng.
- Ảnh để chính mình xem: deviceScaleFactor mặc định của thiết bị là được; xem ảnh bằng công cụ đọc ảnh và mô tả lại.
- Luôn in `errs` (lỗi trang) ở cuối.

Kiểm iPhone: không tràn ngang, nút ≥ 44px, nút sticky không che nội dung, bàn phím không che ô nhập, chữ không vỡ từng từ một dòng.
