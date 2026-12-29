# CAP172 · Layer Mix 75-ui1

[Ledger](ledger172.json) · [89 slot](assets172.csv) · [CI #78 trên baseline 3f6547f](https://github.com/nbinkg/Image-Processing-App/actions/runs/52467519738). Ảnh gốc, manifest và bảng so 1:1 nằm trong thư mục QA riêng. Không phát hành kèm app.

## Phạm vi nghiệm thu

**PASS thị giác solo** trên chart và hai ảnh thật đã thử. Chỉ factory mới của Polaroid 600 đổi từ Deckle v2 sang Scan v9. **88/89 slot** có đối chứng được duyệt. Pastel 30-ui4 vẫn HOLD. Không có PNG đối chứng nguyên stack Polaroid 600 trong phép thử này.

| Cùng input và thiết lập, ngoài watermark | Sai số RGB trung bình trên nền đen | Đỉnh trên nền đen / trắng | So 1:1 |
|---|---:|---:|---|
| Chart Key OFF / cyan D0 | 0,02073 | 2 / 2 | [D0](../../.private/cap172/key172-d0-cyan0.png) |
| Chart cyan D1 | 0,02100 | 2 / 2 | [D1](../../.private/cap172/key172-d1-cyan1.png) |
| Chart factory D0 / D0,5 / D1 | 0,01961 / 0,01918 / 0,01894 | 2 / 2 | [D0](../../.private/cap172/key169-despill0.png) · [D0,5](../../.private/cap172/half170-half.png) · [D1](../../.private/cap172/stock168-75-75-ui1-chart.png) |
| Chart factory T 0,17 S 0,50 D0 | 0,06465 | 2 / 2 | [Chuyển mềm](../../.private/cap172/key170-cross.png) |
| Chân dung CAP170/171 D0 / D1 | 0,04557 / 0,04511 | 2 / 2 | [D0](../../.private/cap172/key171-75-despill0.png) · [D1](../../.private/cap172/blind170-75-photo.png) |
| Ảnh thật mới, factory D1 | 0,04509 | 2 / 2 | [Buffer](../../.private/cap172/key172-photo-factory1.png) |

Mỗi bảng đặt native trái, Raster phải, nền đen trên và trắng dưới. Không thấy khác biệt đáng kể ở vùng ảnh, mép giấy, viền xanh hay cạnh bán trong suốt. Đỉnh alpha lệch 1 mã. Bảng trên dùng buffer CPU. Việc tải và giải mã PNG được đo riêng.

## Cơ chế đã kiểm

- 480×320 với y < 216 hoặc 480×640 với y < 500. Toàn khung, 0:00.0, seed UNKNOWN, Normal 100%, không mask. Scan 1137×1383, Fill 0,78, xoay 0°, Mix 1, Normal, RGB Natural qua (58,88%, 45,79%), Matte Alpha không đảo. T 0,27 và S 0,09 trừ ca chuyển mềm. SHA file 2658abebb5e6be236745897c4ebce88fc6821eaad166d1f11ffe736cc5a7dc59, decoded RGBA 49e1b582f61bdc9ca713c00655e2a6c141a5fef549d3d275879052428a8c8108. Giữ nguyên decoder RGBA thẳng và sampler của stock.
- CAP171 xác nhận đo khoảng cách màu trước Curve. CAP172 kiểm riêng Despill. Preview factory trùng CAP168. Nhập #00ffff và kiểm D0/D1/D0, mỗi lần ba hash ổn định và readback HEX lúc xuất. D0 trùng cả file với Key OFF, D1 đổi 62.351/68.480 pixel đục, không đổi alpha. Cyan giữ nguyên scan ở D0 nên ảnh độc lập dùng key factory D1 để kiểm cả vùng ảnh lộ ra. Key factory hiển thị #73ff00. Đây vẫn là giá trị đã làm tròn. Không đồng nhất với việc nhập lại HEX.
- Dự đoán trước PNG là góc thay đổi +83,266° so với key hiển thị. Xoay vector cũ chỉ dự báo hướng. V9 dùng độ dài chiếu dương của chroma scan lên trục key trong CbCr với Y601 encoded. Trừ thành phần này theo Despill **trước** RGB Curve. Độ phủ lấy từ smoothstep của khoảng cách tới key trước khi trừ. Alpha khung cắt kết quả một lần. Cùng phép chiếu nhưng trừ sau Curve làm 60.696 pixel cyan D1 lệch trên 20 mã, đỉnh 32. Trừ trước Curve còn 0 pixel trên 2. Không dùng hệ số xanh fit sẵn.
- [Đo góc](../../scripts/capture/axis172.js) trên pixel đục giữ trọn scan, không clip và có kênh đổi ít nhất 8 mã. Đảo LUT gần đúng chỉ trong QA. Cyan 863 điểm, hướng dự đoán 108,644° và đo 108,638°, biên độ trung bình 22,967 và 22,884. Factory chart 432 điểm, 25,378° và 25,400°, biên độ 8,552 và 8,495. Chân dung cũ 902 điểm, 25,378° và 25,422°, biên độ 15,530 và 15,422.
- Khóa công thức trước khi lấy [ảnh NASA Apollo 17](https://commons.wikimedia.org/wiki/File:The_Earth_seen_from_Apollo_17.jpg). Không tìm thấy SHA gốc hay input mới trong manifest cũ. Cắt (375,1) 2250×3000 từ JPEG rồi tạo fixture PNG 480×640. Native D1/D0/D1 khôi phục đúng preview. Runner dừng vì tên earth172 chưa có trong danh sách. Đã xác minh đúng một tệp mới theo danh sách trước tải, thời gian tạo, nguồn, kích thước, SHA và state sau tải trên tab gốc. Không bấm Export lại.
- Không suy rộng sang màu khóa bất kỳ, scan khác, Blend If khác, nguồn bán trong suốt hay toàn dải slider. Dữ liệu xác nhận mô hình trên các ca đã đo, không xác nhận nội bộ Effect.app.

## Chẩn đoán tùy chọn #1

[Replay HSV](../../scripts/capture/hue172.js) dùng lại 2 PNG prefix 6/7 Riso Print, 480×640, y < 400, Amount 0,67. Knots lưu và tọa độ panel làm tròn được so riêng. Với knots lưu, clamp rồi làm tròn trung gian ties-even hoặc half-up cùng MAE 1,92277. Clamp float hoặc giữ float đến sau mix cùng 1,91979. Tọa độ panel lần lượt 1,92212 và 1,91902. Cả bốn vẫn lệch tối đa 34. Không có kênh vượt biên hoặc half tie phân biệt được ở target HSV này. Kiểm nội bộ Amount 1 không softness và đường neutral 256 mức. Không suy ra quy tắc làm tròn native. #1 HOLD, #3 giữ nguyên giới hạn CAP171. Không đổi hợp đồng backend.

## Hồi quy và cách kiểm PNG trong suốt

- [Hồi quy](../../.private/cap172/regression.json) với snapshot Git 3f6547f so 73 graph × 3 nguồn. 219/219 project cũ giữ RGBA sau lưu và mở lại. Factory mới chỉ đổi 75-ui1, ba ảnh Polaroid 600 thay đổi có chủ đích. Ba đường Teal, Echo, Faded, Pink và 87 slot khác giữ hợp đồng. Không cập nhật golden.
- Rust 10/10. Lượt Node đầu 341/343, hai assertion cũ CAP129 đòi 61 thay vì 62 binding và 62 thay vì 63 scan. Bổ sung danh tính, SHA và revision mới vào inventory. Chạy lại riêng file CAP129 trên cùng production, 3/3 qua. Tổng 343 test phân biệt đã qua sau sửa, không skip.
- [Gate](runs/cap172-1798529030-full/summary.json) chạy tuần tự. Đã tách Shift vào thư mục riêng cho bước standalone. 663 cặp worker preview/PNG, 894 trường không có ca mất phản ứng hay bất ổn. Hai báo cáo active6 và options6 trùng byte với CAP169, bao gồm 60 và 24 khác biệt Node đã biết. Đây là regression nội bộ.
- Gate dừng ở holdout Tidal vì phép so cũ đọc lại RGB thẳng từ Canvas. Trace bắt buffer trước putImageData trùng SHA với PNG tải thật và Node. Với cùng buffer, hai chế độ đọc Chrome trả hai hash khác nhau, sai 30 kênh bán trong suốt một mã. Không có sai khác alpha, RGB đục hoặc RGB sau nhân alpha. [QA mới](../../tests/preview172.js) buộc khớp từng byte giữa PNG và RGBA thẳng trước khi vẽ, đồng thời buộc Canvas khớp alpha và từng kênh RGB đã nhân alpha ở độ chính xác 8-bit. Không tăng ngưỡng, không đổi decoder hoặc engine để bù. Tiếp tục từ đúng bước dừng trên cùng khóa production. Tidal và Kite đều qua 17/17. Chỉ Receipt còn lệch Node trên hai ảnh này. Polaroid 600 khớp Node ở cả hai.
- [Nguồn khóa](lock.json) và [dữ liệu đóng gói](../../.private/cap172/bundle.json). 41 SHA stock, mỗi SHA đúng một lần ở từng bản. Thêm 539.873 byte PNG, giải mã theo nhu cầu thành 6.289.884 byte. Web 369 tệp, 96.192.646 byte. Raster.html 98.081.384 byte, tăng 721.288 byte.

## Bàn giao

- [Ảnh 1:1 từ file tải thật](../../.private/cap172/delivery.png) · [Chi tiết Chrome](../../.private/cap172/downloads.json) · [CORE](runs/cap172-1798529030-full/core.json). 10 PNG tải thật, 5 cặp web/offline bằng nhau cả file và RGBA. Gồm solo, nguyên graph local, và ba đường #5 → #75 → #6 trên ảnh mới. Solo ở 480×640 với ROI 480×500 lệch tối đa 2 trên cả hai nền, 437 pixel lệch alpha một mã. Không phải PIXEL_EXACT so native.
- **PASS_BACKEND_EXACT trên các ca đã đo**. #5 chạy CPU, WASM hoặc WebGL2 trên Apple M3 Max. #75 chạy CPU. Assertion ban đầu kỳ vọng #6 trở lại WASM/GPU như graph đục. Input ngay trước #6 có alpha bằng 0 và alpha trung gian, nên điều kiện tại pilot.js loại nhánh tăng tốc. Đã sửa assertion để kiểm đúng cả alpha và CPU:6. Chạy lại riêng lượt xuất, xác nhận cả ba đường cho cùng RGBA. Không thay mặc định backend.
- **Gate local hoàn tất sau khi tiếp tục có mục tiêu**. 27 bước theo workflow, giữ lỗi ban đầu ở bước 3 và 20 trong ledger cùng kết quả chạy nối. Không tuyên bố lượt đầu xanh hay CI cho patch chưa commit. Reset, Undo, Save/Open, Add, mixed fallback và PNG kiểm trên web và offline. [Bản offline](../../Raster.html).
- Dùng 7 PNG cũ cho #75 và 2 PNG cũ cho #1. Thu đúng 3 PNG mới cho #75. Từ bắt đầu tới lượt xuất cuối 51 phút 45 giây, gồm thời gian gián đoạn. Replay 10 receipt mất 3,04 giây, so consumer 105 giây, tích hợp 37 phút 59 giây gồm xử lý lỗi và chờ, lượt kiểm 10 PNG cuối 26,37 giây.
- Tái lập với dữ liệu QA local bằng `node scripts/capture/closure172.js`, `node scripts/capture/axis172.js` và `node scripts/capture/hue172.js`. Dùng snapshot Git 3f6547f tại `.private/cap172/head/app/src` cho `node tests/consumers132.js --stock172`. Sau build dùng `node tests/export162.js --stock172`. Test không cần PNG native chạy bằng `node --test tests/capture172.test.js`. Không dùng file xuất native trong runtime.
