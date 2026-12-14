# 🏢 Kế hoạch game: **"Office Quest: From Intern to PMO Director"**

Game học tiếng Anh chuyên ngành IT. Người chơi vào vai một nhân viên mới ở công ty phần mềm, mỗi ngày đi làm, giao tiếp bằng tiếng Anh với đồng nghiệp, khách hàng và sếp, làm task để lấy điểm, và thăng tiến từ **Intern** lên **Director of Delivery / Head of PMO**, cấp quản lý dự án cao nhất.

---

## 1. Hệ thống cấp bậc (dựa trên thực tế)

### 1.1 Thực tế trong ngành
- **Nhánh kỹ thuật (IC – Individual Contributor):** Intern → Junior → Mid-level → Senior → Staff → Principal → Distinguished. Levels.fyi dùng khung khoảng 6 bậc. Theo các nguồn này, lên cấp dựa vào **phạm vi công việc mình tự chịu trách nhiệm được (scope)**, không phải số năm làm việc.
- **Nhánh quản lý dự án:** Project Coordinator → Junior PM → PM → Senior PM → Program Manager → Portfolio Manager → PMO Director / Director of Delivery.
- **Công ty IT Việt Nam** thường dùng: Intern → Fresher → Junior → Middle → Senior → Team Lead / Tech Lead → PM → Senior PM → Delivery Manager / Head of PMO.
- Ngoài thực tế, nhánh quản lý thường **tách ra từ Senior**: Senior → Lead → PM.

### 1.2 Lộ trình trong game: 10 Stage
Lộ trình kết hợp nhánh kỹ thuật (các stage đầu) và nhánh PM (các stage sau), đúng con đường "Dev → Lead → PM" phổ biến ở công ty outsourcing/product Việt Nam.

| Stage | Chức danh | Thời gian thực tế tham khảo | Phạm vi công việc (scope) | Trình độ tiếng Anh mục tiêu (CEFR) | Bối cảnh giao tiếp chính |
|---|---|---|---|---|---|
| 1 | **Intern** (Thực tập sinh) | 2–6 tháng | Học việc, làm task nhỏ có người hướng dẫn | A2 | Tự giới thiệu, hỏi đường trong văn phòng, nhờ mentor giúp |
| 2 | **Fresher** | 0–1 năm | Task được chia nhỏ sẵn | A2+ | Daily stand-up, đọc ticket Jira, setup môi trường |
| 3 | **Junior Developer** | 1–2 năm | Tự làm được task, cần review | B1 | Code review, báo bug, hỏi requirement |
| 4 | **Middle Developer** | 2–4 năm | Làm trọn một feature | B1+ | Estimate task, demo feature, viết tài liệu |
| 5 | **Senior Developer** | 4–6 năm | Thiết kế module, mentor junior | B2 | Thảo luận kiến trúc, mentor, xử lý sự cố production |
| 6 | **Tech Lead / Team Lead** | 6+ năm | Chịu trách nhiệm cả team (5–8 người) | B2+ | Sprint planning, chia task, 1-on-1, xử lý xung đột |
| 7 | **Project Manager** | — | Một dự án: scope, thời gian, chi phí | C1 | Kick-off với khách hàng, báo cáo trạng thái, quản lý rủi ro |
| 8 | **Senior Project Manager** | — | Dự án lớn/khó, mentor PM khác | C1 | Đàm phán Change Request, xử lý khách khó tính |
| 9 | **Program Manager** | — | Nhiều dự án liên quan | C1+ | Steering committee, báo cáo C-level, ngân sách |
| 10 | **Director of Delivery / Head of PMO** 👑 | — | Toàn bộ danh mục dự án, quy trình công ty | C2 | Trình bày chiến lược, pitching, tuyển dụng, đánh giá năng lực |

> Mỗi Stage có **3 sub-level** (VD: Junior I → II → III). Tổng cộng 30 level, nên người chơi luôn có cảm giác đang tiến lên.

### 1.3 Điều kiện thăng chức (Promotion)
Để lên Stage tiếp theo, người chơi cần:
1. Đủ **XP** của stage hiện tại.
2. Đạt **KPI** tối thiểu (tỉ lệ hoàn thành task ≥ 80%, độ chính xác tiếng Anh ≥ 75%).
3. Qua **Performance Review**: một "boss fight" hội thoại với sếp, có phần nói hoặc viết, chấm điểm theo rubric.
4. (Từ Stage 6 trở lên) Có **Reputation** đủ cao với team và khách hàng.

---

## 2. Vòng lặp gameplay cốt lõi

```
☀️ Sáng: Check-in văn phòng → Đọc email/Slack → Nhận task trong ngày
        ↓
🏢 Trong ngày: Đi quanh văn phòng → Nói chuyện với NPC → Làm mission
        ↓
🌆 Cuối ngày: Daily report → Tổng kết XP, KPI, từ mới → Mở khóa nội dung
        ↓
📅 Cuối tuần: Sprint review / Weekly 1-on-1 → Thưởng tuần
        ↓
📈 Đủ điều kiện → Performance Review → THĂNG CHỨC 🎉
```

- **Một "ngày làm việc" trong game kéo dài 10–15 phút chơi thật**, hợp chơi trên điện thoại lúc nghỉ trưa hoặc đi xe buýt.
- Mỗi ngày có **3–6 mission**: 1 mission chính (bắt buộc), 2–4 mission phụ, đôi khi có 1 **sự kiện bất ngờ** (production down, khách gọi gấp, sếp hỏi đột xuất...).
- **Streak hằng ngày**: đi làm liên tục được thưởng "Attendance Bonus". Nghỉ thì bị HR nhắc nhở nhẹ nhàng (bằng tiếng Anh 😄).

---

## 3. Hệ thống Mission hằng ngày

### 3.1 Các loại mission (cơ chế chơi)
| Loại | Cơ chế | Kỹ năng luyện |
|---|---|---|
| 💬 **Conversation** | Hội thoại phân nhánh với NPC, chọn câu trả lời phù hợp (đúng ngữ pháp và đúng ngữ cảnh/lịch sự) | Speaking (chọn câu), Pragmatics |
| ✉️ **Email / Slack** | Đọc email rồi chọn hoặc sắp xếp câu trả lời. Stage cao thì tự viết, có chấm tự động | Reading, Writing |
| 🎧 **Meeting** | Nghe audio cuộc họp (TTS), trả lời câu hỏi, ghi action item | Listening |
| 🗣️ **Speak Up** | Nói vào mic (Web Speech API), hệ thống so khớp với câu mẫu | Pronunciation, Speaking |
| 🧩 **Vocabulary Sprint** | Ghép thuật ngữ IT với định nghĩa, điền từ vào ticket Jira | Vocabulary |
| 🐛 **Bug Report** | Đọc mô tả lỗi, sắp xếp lại thành bug report chuẩn (Steps / Expected / Actual) | Technical writing |
| 📊 **Presentation** | Sắp xếp slide và chọn câu dẫn dắt phù hợp khi trình bày | Presenting |
| ⚡ **Incident** (sự kiện bất ngờ) | Phải phản hồi nhanh, có đếm giờ | Phản xạ |

### 3.2 Kho tình huống văn phòng (nguồn nội dung mission)
Chia theo nhóm, mỗi tình huống gắn với các stage phù hợp:

**🏠 Đời sống văn phòng (mọi stage)**
- Ngày đầu đi làm: nhận laptop, thẻ ra vào, làm quen đồng nghiệp
- Small talk ở pantry / máy pha cà phê
- Hỏi IT Helpdesk khi quên mật khẩu, VPN lỗi, máy hỏng
- Đặt phòng họp, mời họp qua lịch
- Xin nghỉ phép, báo ốm, xin làm remote
- Team building, sinh nhật đồng nghiệp, tiệc cuối năm
- Đi trễ vì kẹt xe nên phải xin lỗi
- Hỏi HR về lương thưởng, bảo hiểm, chính sách

**👨‍💻 Công việc kỹ thuật (Stage 1–6)**
- Daily stand-up: "Yesterday I… Today I will… Blockers…"
- Đọc và làm rõ ticket/user story
- Pull request & code review: góp ý và nhận góp ý
- Báo bug, tái hiện bug với QA
- Estimate story point
- Deploy lỗi nên phải rollback
- Production incident lúc nửa đêm, viết post-mortem
- Pair programming, onboarding người mới
- Tech talk / chia sẻ kiến thức nội bộ

**🤝 Quản lý & khách hàng (Stage 5–10)**
- Sprint planning, retrospective
- 1-on-1 với cấp dưới, đánh giá hiệu suất
- Xử lý xung đột trong team
- Kick-off meeting với khách hàng nước ngoài
- Báo cáo trạng thái hằng tuần, báo trễ deadline
- Khách đòi thêm tính năng nên phải đàm phán Change Request
- Quản lý rủi ro, escalation
- Phỏng vấn ứng viên
- Steering committee, báo cáo ngân sách
- Pitching dự án mới, viết proposal
- Xây dựng quy trình PMO, đào tạo PM

> **Mục tiêu nội dung:** khoảng 150 tình huống gốc. Mỗi tình huống có biến thể (NPC khác, độ khó khác), đủ cho khoảng 300+ ngày chơi không lặp.

### 3.3 Ví dụ một mission
> **Stage 3 – Junior Dev | Mission: "The Unclear Ticket"**
> Ticket JIRA-142: *"Fix the login thing."*
> Bạn phải nhắn Slack hỏi lại PO (Sarah):
> - A) "What login thing? This ticket is bad." ❌ *(thiếu lịch sự, Reputation −)*
> - B) "Hi Sarah, could you clarify which login issue JIRA-142 refers to? Is it the timeout on mobile?" ✅ *(+30 XP, Reputation +)*
> - C) "Hello, I not understand the ticket." ❌ *(sai ngữ pháp, xem giải thích)*
>
> Sau khi chọn: hiện **giải thích tiếng Việt**, câu mẫu, và 3 từ khóa (*clarify, refer to, timeout*) được lưu vào sổ từ vựng.

---

## 4. Hệ thống chỉ số & phần thưởng

| Chỉ số | Ý nghĩa |
|---|---|
| **XP** | Điểm kinh nghiệm, dùng để lên level |
| **KPI** | % hoàn thành task + độ chính xác, cần cho thăng chức |
| **Reputation** | Uy tín với Team / Sếp / Khách hàng (3 thanh riêng). Ảnh hưởng hội thoại và mở khóa sự kiện |
| **Energy** ☕ | Giới hạn số mission mỗi ngày. Hồi lại bằng "coffee break" (mini-game từ vựng) |
| **Salary** 💰 | Tiền ảo, nhận theo stage. Dùng để trang trí bàn làm việc, mua outfit, mua "power-up" (gợi ý, dịch) |

**Phần thưởng khác:**
- 🏅 Badge/thành tựu: "Bug Hunter", "Meeting Master", "Night Owl" (xử lý incident), "Polyglot"...
- 🪑 **Bàn làm việc nâng cấp theo stage**: Intern ngồi bàn chung, Senior có màn hình đôi, PM có phòng kính, Director có phòng riêng view thành phố.
- 📖 **Sổ từ vựng cá nhân (Vocabulary Notebook)**: ôn tập theo **Spaced Repetition (SRS)**. Từ sai sẽ quay lại trong mission sau.

---

## 5. Thế giới & nhân vật (bối cảnh văn phòng IT)

### 5.1 Bản đồ văn phòng
Văn phòng công ty phần mềm hiện đại, các khu vực mở dần theo stage:
- 🚪 Lễ tân & cổng thẻ từ
- 💻 Open space (khu dev), có Kanban board trên tường
- ☕ Pantry, máy pha cà phê, bàn bi lắc
- 🧪 Khu QA/Tester
- 🛠️ Phòng IT Helpdesk / Server room
- 🗓️ Phòng họp nhỏ (stand-up) và phòng họp lớn (client call)
- 👔 Phòng HR
- 🏢 Phòng PM / phòng Director (mở ở stage cao)
- 🌃 Rooftop (sự kiện đặc biệt, tiệc cuối năm)

### 5.2 Dàn NPC
| NPC | Vai trò | Giọng/văn phong |
|---|---|---|
| **Linh** | Mentor, Senior Dev | Thân thiện, giải thích kỹ |
| **Mike** | Tech Lead người Úc | Nói nhanh, dùng nhiều idiom |
| **Sarah** | Product Owner | Rõ ràng, chú trọng business |
| **Hana** | QA người Nhật | Lịch sự, chi tiết |
| **Raj** | DevOps người Ấn | Giọng Ấn (luyện nghe đa giọng) |
| **Ms. Thompson** | HR Manager | Trang trọng |
| **David** | Khách hàng Mỹ, khó tính | Đòi hỏi cao |
| **Mr. Klaus** | Khách hàng Đức | Thẳng thắn, đúng giờ |
| **The CEO** | Boss cuối | Xuất hiện ở Performance Review lớn |

> NPC có **nhiều giọng tiếng Anh** (Mỹ, Anh, Úc, Ấn, Nhật...) để người chơi luyện nghe như môi trường outsourcing thật.

### 5.3 Phong cách đồ họa
- **Mẫu so sánh:** [`mockups/art-styles.html`](mockups/art-styles.html) vẽ cùng một cảnh bằng **A. Pixel nhìn từ trên xuống** và **B. Isometric 2.5D**, kèm HUD và hộp thoại.
- ✅ **Đã chốt: A. Pixel nhìn từ trên xuống**: rẻ, nhiều asset có sẵn, Phaser và Tiled hỗ trợ trực tiếp, dễ nhìn trên điện thoại. Isometric có thể làm ở bản 2.0 nếu game có người chơi, vì nội dung mission tách riêng nên không phải viết lại.
- Chữ trong hội thoại dùng font thường dễ đọc. Font pixel chỉ dùng cho tên NPC và nhãn.
- Màn hội thoại: **visual novel**, gồm chân dung NPC, khung thoại và các lựa chọn bên dưới.
- Có chu kỳ sáng, trưa, tối trong ngày làm việc. Văn phòng thay đổi theo mùa và lễ (Tết, Halloween...).

---

## 6. Thiết kế học tiếng Anh (Learning Design)

### 6.0 Quy tắc ngôn ngữ: tiếng Việt để hướng dẫn, tiếng Anh để học
Người chơi là người Việt, nên game tách **2 lớp ngôn ngữ**:

| Lớp | Ngôn ngữ | Gồm những gì |
|---|---|---|
| **Lớp nội dung (Mission)** | **100% tiếng Anh IT, ở mọi stage** | Lời thoại NPC, lựa chọn trả lời, email, Slack, ticket Jira, tài liệu, audio cuộc họp, tên task |
| **Lớp hướng dẫn (Guide)** | **Tiếng Việt lúc đầu, giảm dần** | Tutorial, hộp 💡 Hướng dẫn, giải thích đúng/sai, menu, cài đặt, nút 🇻🇳 Dịch |

Lớp hướng dẫn tiếng Việt giảm dần theo stage:

| Giai đoạn | Lớp hướng dẫn |
|---|---|
| Tutorial + Stage 1–2 | Tiếng Việt **luôn hiện**: hộp 💡 ở mỗi màn, giải thích chi tiết sau mỗi lựa chọn, menu tiếng Việt |
| Stage 3–5 | Tiếng Việt **chỉ hiện khi bấm 💡** (tốn chút Energy). Giải thích sau lựa chọn thì song ngữ |
| Stage 6–8 | Giải thích bằng tiếng Anh đơn giản. Tiếng Việt chỉ còn trong sổ từ vựng |
| Stage 9–10 | Hoàn toàn tiếng Anh, như môi trường công ty nước ngoài |

- Nội dung mission **không bao giờ dịch sẵn**. Muốn xem nghĩa thì người chơi phải chủ động bấm 🇻🇳 Dịch. Mỗi lần dịch được ghi lại, và câu hoặc từ đó được đưa vào sổ ôn tập (SRS).
- Người chơi có thể bật lại hướng dẫn tiếng Việt trong Cài đặt bất cứ lúc nào.
- Trong dữ liệu, mỗi mission có trường `guide_vi` (hướng dẫn) và `explain_vi` (giải thích), tách riêng khỏi nội dung tiếng Anh.

- **Mỗi stage có một "syllabus"**: khoảng 80–120 từ/cụm từ IT và 10–15 mẫu câu giao tiếp, 3–5 điểm ngữ pháp trọng tâm.
  - Intern/Fresher: thì hiện tại, câu hỏi lịch sự (*Could you…?*), từ vựng văn phòng cơ bản.
  - Junior/Middle: thì quá khứ và tương lai trong stand-up, câu điều kiện khi debug, thuật ngữ Git/Agile.
  - Senior/Lead: câu bị động trong tài liệu, ngôn ngữ đưa feedback (*I'd suggest…*), mô tả kiến trúc.
  - PM trở lên: ngôn ngữ đàm phán, ngoại giao (*hedging*), trình bày số liệu, viết email trang trọng.
- **Phản hồi tức thì:** đúng hay sai đều có giải thích song ngữ, có câu mẫu "native-like" và nút 🔊 nghe phát âm.
- **Độ khó thích ứng:** người chơi sai nhiều thì mission sau có gợi ý, chơi tốt thì bỏ gợi ý và thêm đếm giờ.
- **Chế độ hỗ trợ:** bật/tắt phụ đề tiếng Việt, tốc độ đọc audio 0.75x / 1x.
- **Bài test đầu game (Placement Test)**: 5 phút, cho phép người giỏi bắt đầu thẳng từ Junior.

---

## 7. Kỹ thuật (Web chạy trên PC & điện thoại)

### 7.1 Tech stack đề xuất
| Hạng mục | Lựa chọn | Lý do |
|---|---|---|
| Ngôn ngữ | **TypeScript** | An toàn kiểu cho data mission lớn |
| Build | **Vite** | Nhanh, nhẹ |
| UI (menu, hội thoại, email, dashboard) | **React** + CSS thuần (prototype; có thể chuyển Tailwind sau) | Làm UI dạng app nhanh, responsive dễ |
| Bản đồ văn phòng | **Phaser 3** (nhúng trong React). Pixel art hiện vẽ bằng code (`src/game/art.ts`), có thể thay bằng asset pack sau | Engine 2D cho web, có sẵn tilemap, camera, touch input |
| State | **Zustand** | Đơn giản |
| Lưu tiến trình | **localStorage / IndexedDB** (MVP) → **Supabase** (đăng nhập, sync đa thiết bị, bảng xếp hạng) | Bắt đầu không cần server |
| Âm thanh/giọng | **Web Speech API** (TTS + nhận diện giọng nói), sau này thay bằng audio thu sẵn hoặc TTS chất lượng cao | Miễn phí, có sẵn trong trình duyệt |
| Chấm bài viết tự do (Stage cao) | Gọi LLM API qua backend nhỏ (Supabase Edge Function) | Chấm ngữ pháp, giọng văn, gợi ý sửa |
| Map editor | **Tiled** | Vẽ văn phòng dạng tilemap |
| Mobile | **PWA** (cài lên màn hình chính, chơi offline) | Không cần lên App Store |
| Deploy | **GitHub Pages / Vercel / Netlify** | Miễn phí |

### 7.2 Responsive / đa thiết bị
- **Mobile-first**: dọc (portrait) cho màn hội thoại/email, ngang hoặc dọc đều chơi được cho bản đồ.
- Điều khiển: **chạm để di chuyển (tap-to-move)** trên điện thoại; **WASD/chuột** trên PC.
- Nút bấm ≥ 44px, font ≥ 16px, hỗ trợ dark mode.
- Mục tiêu hiệu năng: tải lần đầu < 3s trên 4G, 60fps trên điện thoại tầm trung.

### 7.3 Nội dung tách khỏi code (data-driven)
Mọi mission, hội thoại và từ vựng viết bằng **JSON/YAML**, để thêm nội dung không cần sửa code:

```jsonc
// content/missions/stage3/unclear-ticket.json
{
  "id": "s3-unclear-ticket",
  "stage": 3,
  "type": "conversation",
  "location": "open_space",
  "npc": "sarah",
  "tags": ["jira", "clarifying", "politeness"],
  "vocab": ["clarify", "refer to", "timeout"],
  "nodes": [
    {
      "id": "start",
      "npcLine": null,
      "prompt": "Ticket JIRA-142 says: 'Fix the login thing.' Message Sarah.",
      "guide_vi": "Ticket viết quá mơ hồ. Hãy nhắn Sarah hỏi lại một cách lịch sự.",
      "choices": [
        { "text": "Hi Sarah, could you clarify which login issue JIRA-142 refers to?", "score": 30, "rep": { "team": 2 }, "next": "good" },
        { "text": "What login thing? This ticket is bad.", "score": 5, "rep": { "team": -3 }, "feedback": "too_rude", "explain_vi": "Câu này thiếu lịch sự với đồng nghiệp.", "next": "rude" },
        { "text": "Hello, I not understand the ticket.", "score": 0, "feedback": "grammar_do_support", "next": "retry" }
      ]
    }
  ]
}
```

### 7.4 Cấu trúc thư mục dự kiến
```
/src
  /game        ← Phaser: scene văn phòng, nhân vật, va chạm
  /ui          ← React: Dialogue, Inbox, Slack, Dashboard, Notebook
  /systems     ← XP, KPI, Reputation, DayCycle, SRS, Promotion
  /store       ← Zustand + persistence
  /speech      ← TTS / Speech recognition wrapper
/content
  /stages      ← định nghĩa stage, syllabus
  /missions    ← mission theo stage
  /npcs        ← hồ sơ NPC
  /vocab       ← từ điển IT (EN–VI, phiên âm, ví dụ)
/public/assets ← tileset, sprite, chân dung, âm thanh
```

---

## 8. Lộ trình phát triển (Roadmap)

| Giai đoạn | Thời gian | Nội dung | Kết quả |
|---|---|---|---|
| **0. Pre-production** | Tuần 1 | Chốt GDD (tài liệu này), moodboard đồ họa, wireframe UI mobile/PC, viết 10 mission mẫu | Tài liệu và prototype giấy |
| **1. Prototype** | Tuần 2–3 | Setup Vite + React + Phaser, 1 phòng văn phòng, di chuyển nhân vật, hệ thống hội thoại đọc từ JSON | Đi lại và nói chuyện với 1 NPC |
| **2. Core loop (MVP)** | Tuần 4–7 | Day cycle, task list, XP/level, lưu tiến trình, Inbox/Slack, Vocabulary Notebook; **Stage 1–3** với khoảng 40 mission | **MVP chơi được**, deploy PWA |
| **3. Kiểm thử MVP** | Tuần 8 | Cho 10–20 người chơi thử, đo retention, độ khó, lỗi trên điện thoại | Danh sách cải tiến |
| **4. Mở rộng nội dung** | Tuần 9–14 | Stage 4–6, Meeting (listening), Speak Up (mic), Performance Review, Reputation, sự kiện bất ngờ, SRS | Bản Beta |
| **5. Nhánh PM** | Tuần 15–20 | Stage 7–10, NPC khách hàng, đàm phán, chấm bài viết bằng AI, phòng Director, ending | Bản 1.0 đầy đủ 10 stage |
| **6. Live ops** | Sau ra mắt | Đăng nhập + sync (Supabase), bảng xếp hạng, sự kiện theo mùa, gói nội dung mới | Duy trì người chơi |

### Tiến độ
- ✅ **Giai đoạn 1 (Prototype) xong:** văn phòng pixel, di chuyển bằng phím và chạm, hội thoại đọc từ JSON, Day 1 với 5 mission, XP/level, sổ từ vựng, lưu tiến trình, PWA. Chi tiết xem `README.md`.
- ✅ **Stage 1 hoàn chỉnh:** Day 1–5, mission Slack/email (💻 Laptop), ôn từ vựng SRS, Performance Review thăng chức lên Fresher.
- ⏭️ Tiếp theo: Stage 2 (Fresher), mission nghe (meeting audio), luyện nói (Speak Up). (Kế hoạch cũ: Day 2–5 cho Stage 1 (daily stand-up, đọc ticket Jira, email, small talk), mission dạng email/Slack, ôn từ vựng SRS, Performance Review để lên Fresher.)

### Phạm vi MVP (ưu tiên làm trước)
- ✅ 1 bản đồ văn phòng (open space, pantry, phòng họp)
- ✅ 5 NPC
- ✅ Stage 1–3 (Intern → Junior), khoảng 40 mission: conversation, email, vocabulary
- ✅ XP, level, thăng chức, streak
- ✅ Sổ từ vựng
- ✅ Chạy tốt trên Chrome/Safari mobile và PC, cài được dạng PWA
- ⏳ Để sau: mic, AI chấm bài, đăng nhập, bảng xếp hạng

---

## 9. Đo lường thành công (KPI của game)
- **D1 / D7 / D30 retention**: mục tiêu 40% / 20% / 10%
- Thời gian chơi trung bình mỗi ngày: 10–15 phút
- Tỉ lệ hoàn thành "ngày làm việc": ≥ 70%
- Số từ vựng mỗi người học được sau 30 ngày: ≥ 300
- Tỉ lệ người chơi lên được Junior (Stage 3) trong 2 tuần đầu

---

## 10. Rủi ro & cách xử lý
| Rủi ro | Cách xử lý |
|---|---|
| Viết nội dung tốn thời gian nhất | Data-driven JSON và template mission. Dùng AI hỗ trợ soạn nháp, người duyệt lại độ chính xác |
| Nhận diện giọng nói không ổn định trên iOS | Để Speak Up là tùy chọn, luôn có phương án chọn đáp án thay thế |
| Đồ họa tốn công | Bắt đầu bằng asset pack có license (pixel office tileset), thay dần |
| Người chơi chán vì lặp | Biến thể tình huống, sự kiện ngẫu nhiên, câu chuyện xuyên suốt (VD: dự án lớn ở Stage 7 quyết định ending) |
| Sai sót tiếng Anh trong nội dung | Có checklist review, nhờ người giỏi tiếng Anh hoặc làm IT thật duyệt |

---

## 11. Bước tiếp theo ngay
1. Duyệt tên game và danh sách 10 stage.
2. Chọn phong cách đồ họa (pixel top-down hay isometric).
3. Viết 10 mission mẫu cho Stage 1 theo format JSON ở mục 7.3.
4. Khởi tạo project (Vite + React + TS + Phaser + Tailwind) và làm prototype phòng văn phòng đầu tiên.

---

### Nguồn tham khảo cấp bậc
- Software engineering levels: [Tech Interview Handbook](https://techinterviewhandbook.org/engineering-levels), [Exponent – SWE levels](https://www.tryexponent.com/blog/learn-software-engineering-levels-to-advance-your-career), [ShiftMag – Staff, Principal, Distinguished](https://shiftmag.dev/staff-principal-distinguished-engineering-career-levels-explained-3565/), [Full Scale – Engineer titles hierarchy](https://fullscale.io/blog/software-engineer-titles-hierarchy/), [Medium – Trainee to Senior](https://medium.com/career-paths/roadmap-from-trainee-to-senior-level-position-2c86f7601f67)
- Project management career path: [Coursera – PM job leveling](https://www.coursera.org/resources/job-leveling-matrix-for-project-management-career-pathways), [Northeastern – PM career path](https://graduate.northeastern.edu/knowledge-hub/project-management-career-path/), [PMI – Career ladder](https://www.pmi.org/learning/library/review-process-career-ladder-2711), [GWU – PM career paths](https://business.gwu.edu/node/9401)
