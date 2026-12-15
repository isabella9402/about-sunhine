# Bất biến và cách kiểm chứng

Chạy: `npm test` (vitest + fast-check). CI chạy test trước khi deploy.

- **Vét cạn**: miền hữu hạn được kiểm tra toàn bộ, đó là chứng minh cho dữ liệu hiện tại.
- **Vét cạn + quy nạp**: kiểm tra toàn bộ đến một ngưỡng, sau ngưỡng đó giá trị được chứng minh là không đổi.
- **Thuộc tính**: fast-check sinh ngẫu nhiên hàng nghìn đầu vào. Không phải chứng minh, nhưng tự rút gọn phản ví dụ khi có.

## Lỗi đã sửa → test hồi quy

| Lỗi cũ | Test | Cách |
|---|---|---|
| Đáp án tốt luôn ở vị trí A | `answers.test.ts` › shuffledOrder | Thuộc tính |
| Chọn sai vẫn hiện +5 XP | `answers.test.ts` › answerScore | Thuộc tính |
| Ghế chặn cửa phòng họp | `map.test.ts` › every NPC can be talked to | Vét cạn |
| Chữ trên tường chồng nhau | `map.test.ts` › wall decorations | Vét cạn |
| Thăng chức xong nhảy lên Fresher III | `progression.test.ts`, `store.test.ts` › performance review | Vét cạn + thuộc tính |
| Viền vàng dính trên điện thoại | `misc.test.ts` › :hover | Quét CSS |
| iPhone: âm mở khóa dừng nhầm câu thoại | `audio.test.ts` › iOS audio unlock | Thuộc tính (thời điểm) |
| Hộp thoại không đóng (cảnh cũ vẫn nghe sự kiện) | `misc.test.ts` › event bus (chỉ phần hủy đăng ký) | Thuộc tính |
| Giọng máy khi thiếu file thu sẵn | `content.test.ts` › voice clips | Vét cạn |
| Tên file audio TS ≠ Python | `audio.test.ts` › FNV-1a | Vector Python + thuộc tính |
| Bong bóng thoại của Bank bị nút HUD che | `regressions.test.ts` › chatter bubbles vs the HUD | Thuộc tính (5000 lần) |
| RM đứng giữa lối đi | `regressions.test.ts` › NPCs stand where real people stand | Vét cạn |
| Bank/Copter sai ngoại hình, NPC thiếu sprite | `regressions.test.ts` › characters and looks | Vét cạn |
| NPC mới không có câu thoại bong bóng | `humor.test.ts` › every NPC has at least 3 lines | Vét cạn |

## Phản ví dụ mới tìm được (đã sửa)

| Bất biến | Phản ví dụ | Sửa |
|---|---|---|
| Không có ô sàn bị bịt kín | (18,11) (19,11) (23,11) (23,12) trong phòng họp | đổi chỗ ghế |
| Zoom mặc định nằm trong giới hạn | canvas 2305×1633 → zoom mặc định 7 > giới hạn 6, zoom vào lại bị thu nhỏ | giới hạn = max(6, mặc định) |
| NPC đứng tựa vào bàn/quầy/tường, không đứng giữa sàn trống | J-Hope ở (6,21) giữa phòng ăn | dời tới (5,20), cạnh máy bán hàng |
| similarity(a, a) = 1 | `"Good"` chỉ được 0.6 | câu một từ chỉ so từng từ |
| Câu mẫu tốt nhất được chấm "great" | "Yesterday I **set** up…" bị coi là sai thì | bỏ set/read khỏi luật |
| Câu mẫu tốt nhất không bị chê | tóm tắt 1 dòng trong luồng email bị đòi "Hi…/Best regards" | chỉ đòi khi câu mẫu là email đầy đủ |
| Sửa lỗi tự động là lũy đẳng | `i want get` → `I want to get` → `I want to get.` | đếm từ trên câu đã sửa |
| Sửa lỗi tự động là lũy đẳng | `a a error` → `a an error` → `an an error` | luật a→an bỏ qua "an" |
| completeMission lũy đẳng | làm xong một task 2 lần được XP 2 lần | bỏ qua nếu đã xong |
| "Chơi lại ngày" khôi phục đúng đầu ngày | giữ lại reputation, từ vựng, thẻ ôn tập; trừ XP sai sau thăng chức | lưu ảnh chụp đầu ngày |

## Bất biến khác (đều đúng)

- **Hội thoại**: mọi `next` trỏ đến node có thật; không có vòng lặp; mọi node đều tới được; mọi đường đều kết thúc; luôn có đáp án ≥ 20 điểm; đáp án phải chọn lại luôn < 20 điểm. *Vét cạn.*
- **Nội dung**: NPC và từ vựng được tham chiếu đều tồn tại; NPC của task nói chuyện có mặt trên bản đồ; ngày 1..N liên tục, mỗi ngày có task chính; mỗi stage có đúng một buổi review vào ngày cuối; không có từ vựng mồ côi. *Vét cạn.*
- **IPA**: chỉ dùng ký tự IPA; giọng Anh không có âm r sau nguyên âm (ɚ ɝ), giọng Mỹ không có ɒ. *Vét cạn.*
- **Bản đồ**: mọi ô đi được đều tới được từ điểm xuất phát; NPC chỉ chung ô với ghế; ô nói chuyện qua quầy cách đúng một ô quầy. *Vét cạn.*
- **findPath**: đường đi hợp lệ, ngắn nhất, chỉ trả về null khi không có đường; so với một BFS tham chiếu độc lập. *Thuộc tính, 3000 lưới.*
- **levelFromXp**: đơn điệu, bị chặn, nhất quán với `xpToReachLevel` cho mọi xp ≥ 0 và mọi giới hạn stage. *Vét cạn + quy nạp.*
- **resolveAnswerMode**: không bao giờ trả về chế độ chưa mở khóa. *Thuộc tính.*
- **Ôn từ (SRS)**: box nằm trong khoảng; trả lời đúng tăng 1 (có trần), sai về 0; ngày ôn = ngày hiện tại + khoảng cách. *Thuộc tính.*
- **wordCheck**: độ chính xác trong [0, 1]; nghe đúng cả câu = 100%; phần hiển thị không mất chữ. *Thuộc tính.*
- **Bộ chấm viết**: điểm trong [0, 1]; luôn có ưu điểm; câu gợi ý lấy từ kịch bản; câu đã sửa không còn bị sửa nữa; đáp án sai trong kịch bản không bao giờ được "great". *Thuộc tính + vét cạn trên mọi node.*

- **Mở khóa task**: `requires` chỉ trỏ tới task chính có thật, cùng stage, cùng ngày hoặc sớm hơn; đồ thị phụ thuộc không có vòng; buổi review luôn cần làm task khác trước. *Vét cạn.*
- **Ngày làm việc**: mỗi task nằm đúng một ngày, đúng ngày của nó; email buổi sáng do NPC có thật (hoặc bot) gửi. *Vét cạn.*
- **Bong bóng thoại**: không lật thì không chạm HUD hay mép trên bản đồ; lật thì treo dưới chân, không che người nói; HUD càng cao thì càng dễ lật (đơn điệu). *Thuộc tính.*

## Chưa kiểm chứng tự động

- Vòng đời cảnh Phaser (hủy đăng ký khi `shutdown`/`destroy`) và toast che màn hình cuối ngày: chỉ có kiểm thử chơi thật bằng Playwright (`play5`), chưa có unit test.
- Chất lượng giọng đọc và phát âm tên: cần nghe bằng tai.
