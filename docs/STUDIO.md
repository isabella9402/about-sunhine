# 🏢 Studio Office Quest: đội agent phát triển game

Mục tiêu: **phát triển toàn diện web game Office Quest** (nội dung, giao diện, tính năng, chất lượng), gọn và ít tốn token.
Agent nằm ở `.claude/agents/`, skill ở `.claude/skills/`. Mọi phiên Claude Code mở repo này đều dùng được.

## Sơ đồ

```
            Chủ game (bạn) — quyết định: ưu tiên, việc tự làm, deploy
                              │
                          Claude (phiên chính, điều phối)
                              │
     ┌──────────┬─────────────┼─────────────┬──────────┬──────────┐
    pm    game-designer     ui-ux          dev         qa       fun-qa
 kế hoạch   nội dung &     giao diện     logic,      bug &      vui, học,
 & brief    bài học        iPhone        test        hồi quy    độ thật
```

| Agent | Vai | Sửa file? | Model |
|---|---|---|---|
| `pm` | Chia yêu cầu thành đợt, viết brief cho từng vai, liệt kê việc bạn tự làm được, ước lượng chi phí (agent, số clip giọng) | Không | Sonnet (rẻ) |
| `game-designer` | Viết/sửa mission, sự kiện, Slack, lớp tối, từ vựng; cân độ khó, độ dài đáp án, đáp án sai theo lỗi người Việt | Có (chỉ nội dung) | Sonnet |
| `ui-ux` | Giao diện React/CSS mobile-first, kiểm bằng ảnh chụp khung iPhone | Có (UI) | Theo phiên |
| `dev` | Logic game, store, chấm điểm, giọng/ghi âm, hiệu năng, test hồi quy | Có (code + test) | Theo phiên |
| `qa` | QA chức năng: tái hiện bug, mức độ, file nghi ngờ | Không | Sonnet |
| `fun-qa` | Playtester: vui, nhịp chơi, câu đùa, độ thật công sở, cảm giác học có ích | Không | Sonnet |

| Skill | Dùng khi |
|---|---|
| `oq-content` | Viết/sửa bất kỳ nội dung nào trong `src/content` |
| `oq-voice` | Cần tạo giọng đọc (hỏi bạn: tự chạy trên Windows hay để cloud) |
| `oq-release` | Bắt đầu/kết thúc một đợt: kiểm tra → commit → giọng → deploy → CI |
| `oq-playtest` | Chơi thử tự động bằng Playwright trên khung iPhone |
| `oq-review` | Bộ tiêu chí cho QA, fun QA, hiệu quả học, độ thật |

## Cách giao việc (nói với Claude)

- **Đợt mới:** "Cho pm lập kế hoạch: <yêu cầu>". Claude trình kế hoạch + câu hỏi → bạn duyệt → Claude giao cho các vai.
- **Một việc nhỏ:** "Nhờ ui-ux sửa <chỗ>" / "Nhờ dev sửa bug <mô tả>".
- **Soát chất lượng:** "Cho qa và fun-qa soát đợt này" (chỉ khi cần, vì tốn token; thường bạn chơi thử là đủ).
- Thêm "làm gọn" nếu muốn ít agent nhất.

## Luật của studio

1. Việc bạn tự làm được (tạo giọng, deploy, chơi thử, nghe giọng mẫu, duyệt câu) → **hỏi bạn trước**.
2. Không deploy khi bạn chưa bảo. Không PR. Làm trên nhánh `claude/stoic-gates-94ke85`.
3. Mỗi đợt deploy riêng, test 100% trước khi deploy.
4. Giữ nguyên các nguyên tắc ở `docs/CHI-DAN-TAO-GAME.md` (đời thật, đùa xen kẽ, Bank & Copter, không dấu trong tiếng Anh, dịch tự nhiên, không xoá clip cũ).
5. Tiết kiệm token: ít agent nhất có thể, brief chặt, chỉ sửa đúng chỗ, model Sonnet cho việc đọc/viết nội dung và soát.

Lưu ý kỹ thuật: agent con không gọi được agent khác, nên Claude ở phiên chính là người điều phối (pm chỉ lập kế hoạch).
