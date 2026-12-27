# CAP144 · VHS #28 hiện hành

**HOLD.** Bản `86d0fe9` giữ nguyên engine và graph. Lần đo này xác minh được panel, phản ứng trên vùng xám và các điểm lệch ở preview. Điều kiện ổn định toàn preview không đạt. Không lấy PNG native, không chọn frame khác, không tạo candidate hay mở holdout.

[Bảng 1:1, preview](../../.private/cap144/preview.png) · [Ledger](ledger144.json) · [Dữ liệu A/B/A](../../.private/capture/vhs144/aba.json) · [Lát cắt và sai số](../../.private/cap144/results.json)

## Cách kiểm

Cô lập Messy Desktop 90-ui1, slot `s8c3c22f9e947`. NTSC và cả hai Scatter tắt. Layer VHS hiện hành, Normal 100%, không mask. Chrome QA giữ 0:00.2, seed native UNKNOWN. Các giá trị trùng 17 trường số gồm opacity trong mapping lịch sử ở 0:01.5. Không ghép hai frame. Resolution 320, Saturation 1,35, Color Blend 0,2, Softness 0,4, Sharpening 1,44. Distortion, Color Fringing, Wobble, Tape Crease, Tracking Noise, Vertical Jump, Sparkle, Flicker, Grain và Color Shift đều 0. Bleed và Dropout là hai giá trị 0 của graph Raster, không có readback riêng trên panel này.

Dùng lại cạnh 64→192 và dải tần CAP141, thêm ramp, vạch mảnh và các cạnh màu trong [chart](../../.private/capture/vhs144/raster-holdout.png) 480×320. Có cả đỏ 255 ↔ lục 76, đỏ 255 ↔ xám 76 và đỏ 255 ↔ lục 130. Hai cặp sau gần đồng luma theo Rec.601. Lục 76 không đồng luma với đỏ 255. Cạnh dịu hai chiều tránh phần lớn clipping. Quan sát các dải phía trên y=216. Ảnh preview CSS rộng 481 do vị trí lẻ, hai bên cùng Chrome, cùng vị trí và kích thước canvas 480×320. Đo ở vùng trong, bỏ viền ngoài. Không resize ảnh. Bảng hiện lần quan sát đầu tiên của mỗi trạng thái, cột trái Effect.app và phải Raster trình bày qua cùng Chrome.

| Phép thử | Kết quả |
|---|---|
| Color Delay 2 → 8 → 2, chỉ đổi một control | PASS readback, hash toàn state A trở lại đúng giá trị ban đầu |
| Preview cố định tại mỗi mốc | FAIL. Năm lần mỗi mốc, 15 hash khác nhau kể cả ngoài watermark |
| Cạnh xám, ramp, vạch xám và dải tần khi đổi Delay | PASS hành vi preview. Y′ không đổi trong cả 15 lần và ở Raster |
| Độ sáng vạch, profile cạnh và tần số cao | FAIL preview. Sai khác đã có ở A trước khi thay Delay |
| Đáp ứng màu | NEAR về hướng lan sang phải. Độ rộng và đỉnh khác rõ, HOLD cơ chế |
| PNG native, holdout và 9 preset full | HOLD. 0 PNG mới, 0 PNG cũ đúng state. Không quét Color Blend |

Trong mỗi nhóm cùng setting, so với lần đầu có 19.391–23.808 pixel đổi tại x=1..479, y=47..160, đỉnh 13–21 mức. Không có căn cứ quy cho seed, video hay một nguồn nhiễu cụ thể. Hiện tượng ở preview chưa chứng minh file xuất cũng biến động.

## Khoanh vùng một giả thuyết

Ưu tiên lấy mẫu ngang trước Color Delay. Raster `tape()` tại `app/src/spatial.js` lấy tâm ô theo floor, pitch 1,5 px. Với Softness 0,4 thì bán kính hai tap bên là 0,6 px. Khi Ringing 0, hệ số trái / tâm / phải tính từ Sharpening 1,44 là −0,47 / 1,94 / −0,47 trước nội suy. Giá trị sau lọc lặp trên các pixel rơi vào cùng ô. Ở x=60 / 121 / 182, vị trí vạch thay đổi pha trên lưới này. Hai cụm cách nhau 240 px cho kết quả lặp.

| Quan sát trên vùng xám ổn định | Effect.app | Raster |
|---|---|---|
| Đỉnh ba vạch, nền 96 | 142 / 114 / 142 | 130 / 101 / 165 |
| Cạnh x=238..242 | 57 / 54 / 128 / 202 / 199 | 54 / 43 / 128 / 202 / 192 |
| Phản ứng khi đổi Delay | 0 | 0 |

Raster làm vạch giữa gần chìm vào nền và hai vạch ngoài lệch độ sáng. Lỗi pha đã thấy khi không có chroma. Chưa tách được trọng số lọc và nội suy của native chỉ bằng một state. Chỉnh Delay không giải quyết được phần xám.

Đo phản ứng R−G bằng trung bình B trừ trung bình hai A, mỗi mốc 5 preview. Trên cạnh dịu y=100..107, đỉnh tuyệt đối native 9,93 và Raster 19. Vùng đạt ít nhất nửa đỉnh ở x=239..256 và x=243..251. Chiều ngược lại có đỉnh 10,75 và 21. Đây là bề rộng vùng phản ứng, không phải độ dịch thực của toàn viền. Tại x=224..271 trên cạnh dịu, chênh tuyệt đối trung bình A→B theo R/G/B là 2,19 / 1,58 / 0,47 ở native và 2,63 / 0,94 / 0,38 ở Raster. Theo Y′709 / R−Y′ / B−Y′ là 0,70 / 2,85 / 0,62 và 0,09 / 2,71 / 0,46. Y′709 là thước đo chung trên preview, chưa xác minh không gian xử lý của hãng. Offset tap Raster tăng đúng 9 px theo code, chỉ trộn 20%.

**Điều kiện để mở lại.** Cần phép đo có thể lặp ở cùng frame và state. Khi đủ điều kiện, lấy cặp PNG native Delay 2 và 8 cùng chart. Để tách giả thuyết lấy mẫu ngang, ưu tiên một đối chứng xám giữ Resolution và Softness rồi đưa riêng Sharpening về 0. Chưa có cơ sở chọn thuật toán thay thế hay đổi revision.

## Hồi quy local

10 test scoped đạt. 9 consumer kiểm mapping, graph round-trip và Reset. Không chạy union vì không có thay đổi engine. [10 graph bảo vệ](../../.private/cap144/regression.json) mở lại trên 3 fixture, 30/30 hash khớp CAP142, gồm Kitsch, Static Grain, Echo, Pink, Crumpled, Paper Towel, ba Teal và Faded. [Web](../../.private/cap144/web.json) và [offline](../../.private/cap144/offline.json) tải thực 7 cặp PNG, khớp canvas và nhau sau giải mã. Có A/B/Undo, mở lại B, Reset, Add và Faded Copy ảnh thật khớp CAP143. HTML build lại cùng SHA-256.

Đo A/B/A 9,34 s, replay chẩn đoán 0,70 s, hồi quy 1,94 s, build 1,59 s, Chrome offline 4,61 s và web 4,73 s. Các số này đo từng lệnh, không phải latency một frame. Không chạy CI.

Replay local dùng bộ .private đã thu, không gọi Effect.app.

```sh
node scripts/capture/measure144.js
node --test --test-concurrency=1 tests/capture{141,142,144}.test.js
node --test --test-name-pattern='VHS saturation' tests/v10.test.js
npm run build
node tests/mix128-browser.js --vhs144
node tests/mix128-browser.js --vhs144 --web
```
