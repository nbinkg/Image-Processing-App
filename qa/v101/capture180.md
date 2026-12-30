# CAP180 · RGB Shift, Perspective và Transform Archived

Mốc đối chiếu `654bcac930f192467c84ec1593f04b3a5871c659`. Xem [ledger](ledger180.json) và [replay](replay180.mjs). Chỉ xét từng effect ở trạng thái đã đo. Chưa kết luận cả preset khớp Effect.app.

## So ảnh 1:1

Mỗi ảnh xếp Effect.app, CAP179, CAP180 từ trái sang phải. Chart 480×320 hoặc 480×640, hai nguồn ảnh thật 480×640. Đo y < 216 hoặc y < 500, Normal 100%, không mask. Sai số hiển thị là MAE RGB khi ghép lần lượt trên nền đen và trắng, đơn vị 1/255. Alpha và RGB chưa ghép có số đo riêng trong ledger. Ở viền rất trong, RGB chưa ghép có thể chênh tới 128 dù ảnh hiển thị lệch dưới 2. Không có tuyên bố pixel-exact với hãng.

| Solo | Trước → sau | Max hiển thị sau | Kết luận |
|---|---:|---:|---|
| [RGB Shift, Stretch −1](../../.private/cap180/negative.png) | 7,2201 → 0,0241 | 1 | PASS |
| [RGB Shift, ảnh thật](../../.private/cap180/shiftPhoto.png) | 2,6338 → 0,0087 | 1 | PASS |
| [Perspective, Screen DOF](../../.private/cap180/screen.png) | 127,0531 → 0,0330 | 1,91 | PASS |
| [Perspective, phối hợp ba trục](../../.private/cap180/camPhoto.png) | 56,7040 → 0,0221 | 1 | PASS |
| [Perspective, Depth](../../.private/cap180/depthPhoto.png) | 67,8785 → 0,2389 | 1,49 | PASS |
| [Transform Archived, nền 45%](../../.private/cap180/alphaPortrait.png) | 48,4099 → 0,1811 | 1,91 | PASS |
| [Transform Archived, hai tâm và xoay](../../.private/cap180/transPhoto.png) | 32,7185 → 0,0913 | 1 | PASS |
| [Transform Archived, bốn trục](../../.private/cap180/axesPhoto.png) | 66,3026 → 0,0425 | 1 | PASS |

20 chart, 5 ảnh kiểm theo trạng thái. SHA input và RGBA Raster dự báo được khóa trước khi xuất cả 5 ảnh. 26 lượt tải mới, 25 manifest COMPLETE. Một PNG bị từ chối do guard alpha ở transPortrait. Bản đo lại alphaPortrait cùng SHA và có kiểm opacity 0,45. Dùng lại 4 PNG từ hai cặp prefix Riso Print CAP167/168, y < 184/400 để tránh kéo watermark vào. Sai số RGB trung bình 0,1335/0,1302, max 1.

## Cơ chế và giới hạn

- RGB Shift #40 v2 dùng hệ số trên hai trục tỉ lệ với exp(Stretch) và exp(−Stretch). Trước đây cùng một độ phóng áp cho cả hai. Giữ offset riêng từng kênh và tọa độ tâm Y hướng lên. Các layer Archived #40 không đổi.
- Perspective #52 v2 chiếu tia lên mặt phẳng theo FOV và góc máy, chuẩn hóa theo cạnh ngắn. Depth điều khiển alpha theo độ sâu, trước đây dùng độ sáng ảnh để dời điểm lấy mẫu. Thông số Depth khi đang tắt ở Screen DOF được lưu theo readback. Không sửa màu ảnh.
- Transform #49 v3 chỉ cho nhánh Archived Bilinear đã đối chứng qua Riso Print. Scale dùng 2 mũ giá trị hiển thị. Clip trước dịch tâm input, gập góc theo trục đối xứng, lấy mẫu có trọng số alpha. Giữ đường thu nhỏ đã duyệt của v2. Không đổi Add Transform hiện hành hay chuyển các layer Archived khác. Ngoài các góc và tổ hợp đã đo, đầu vào trong suốt tùy ý và các tiện ích riêng Raster còn thiếu PNG native tương ứng.

## CI #86

[Job trên CAP179](https://github.com/nbinkg/Image-Processing-App/actions/runs/52626118901/job/162852555639) dừng ở npm test. API log chi tiết yêu cầu quyền admin. Tái hiện cục bộ tại tests/capture110.test.js. Fixture dựng lại Torn Photo từ catalog mới đã mang Model OKLab, còn 9c9d1d9 lưu HSV chưa có marker #1. Dựng lại đúng HSV và bỏ dữ liệu polar chưa tồn tại ở mốc cũ trong fixture. Hai hash RGBA đầu b263a0347e77/6dc3b273ac08 trở về de3eacea4c44/6bac223b3490. Không đổi golden hoặc hạ model project hiện hành.

## Kiểm tra tích hợp cục bộ · QA_PENDING

- 26 slot của 22 preset, gồm một slot tắt, cùng 10 look bảo vệ. Mỗi graph kiểm với 3 input. 96/96 ca lưu từ CAP179 mở lại giữ nguyên bytes RGBA. 89/89 binding texture khớp ID, version và SHA. Khi áp mới, Chromatic Light Streaks, Cyberpunk, Y2K Ghost Glow và Screen DOF đổi pixel trên cả ba fixture. Riso Print đổi marker, không đổi pixel ở cả ba fixture. Torn Photo giữ kết quả CAP179 với model đã sửa.
- Chrome kiểm Add hiện hành của 40/52/49, Reset trên các graph đo, 24 cặp ô số và slider khớp min/max/step/default native. Sửa tâm Y, góc Z, Depth Range, Scale và Axis Angle, Undo, Save/Open. Khi tắt Depth có thể chuẩn bị giá trị trước, bật mới đổi ảnh. Axis Angle có thể nhập khi Axes = 0. Hình thức bố trí control riêng của Raster được giữ lại. Chưa xác minh mọi thao tác kéo, mọi tổ hợp slider và mọi ảnh nguồn có alpha.
- 14 ca × 2 bản Chrome. 5 solo giữ đúng hash dự báo đã khóa, 6 preset kiểm nội bộ và 3 chuỗi hỗn hợp. Đã so MIME, kích thước, RGBA sau giải mã PNG tải thật, bộ đệm preview và alpha Canvas. 14/14 cặp web và offline trùng bytes RGBA. Nhánh mới chạy CPU trong chuỗi JS, WASM và WebGL2. Nhánh sau khi xuất hiện alpha cũng về CPU. Không chuyển mặc định.
- npm test 373/373, không skip, 314,62 s. Sau thay đổi hiển thị Depth và Axis Angle chạy lại nhóm liên quan 12/12 trong 3,29 s và Chrome trên bản build cuối. Tổng thời gian các lệnh capture có đồng hồ 157,52 s, gồm một lần bị từ chối, không gồm xác minh Reset. Replay 2,52 s, so consumer 33,46 s, build cuối 7,59 s, Chrome cuối 51,60 s. Đây là số đo từng bước, không tính khoảng tạm dừng phiên. Không chạy lại toàn bộ release gate hay GitHub CI.
- [Raster.html](../../Raster.html) 98.111.797 byte. Dữ liệu raw trong `.private/cap180` và `.private/capture/{rgb,camera,archive}180-*`. Không đóng gói PNG native trong bản phát hành.

### Tái hiện khi có đủ dữ liệu local

Dùng snapshot `app/src` của 654bcac trong `.private/cap180`, giữ nguyên `frozen.json`, manifest và PNG riêng. Hai bài test cuối sử dụng bản build hiện hành và dữ liệu local.

```sh
node qa/v101/replay180.mjs --photo
node --test --test-concurrency=1 tests/capture{110,174,175,180}.test.js
npm test
npm run build
node qa/v101/consumers175.mjs --spatial180
node tests/export162.js --spatial180
```
