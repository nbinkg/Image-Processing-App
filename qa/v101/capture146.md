# CAP146 · Monochrome #14

**Đã bật v2 cho Add, Reset chủ động và factory hiện hành.** Chỉ thay đầu ra khi Normalize bật, tổng trọng số khác 0 và Tint khác trắng. Không chỉnh recipe, không thay renderer. Gate A cần sửa nên không mở Exposure. HEAD trước patch `33b2ec6`.

[Bảng ảnh 1:1](../../.private/cap146/compare.png) · [Ledger và SHA](ledger146.json) · [Trung vị 21 ô màu](../../.private/cap146/results.json)

## Bằng chứng

Ba lần cô lập Monochrome trong đúng preset trên Chrome QA, tắt tất cả layer khác. Wrapper Normal 100%, không mask, Normalize bật. Panel không cung cấp frame hoặc seed, lưu UNKNOWN. So PNG đã giải mã trực tiếp với bản web và offline, không resize. Các tọa độ dùng khoảng nửa mở. Chart 480×320 đo y < 216, ảnh thật 480×640 đo y < 500, đủ chiều ngang. Giữ nguyên watermark gốc.

| Solo và receipt | R / G / B | Tint | MAE RGB trước → sau | Kết luận |
|---|---|---|---|---|
| [Grunge 140-ui3](../../.private/capture/tone146-grunge/manifest.json) | −0,245 / 0,278 / −0,932 | #ff00e6 | 31,118 → 0 | FAIL → ROI_EXACT |
| [Cotton Halftone 56-ui4](../../.private/capture/tone146-cotton/manifest.json) | 0,683 / 1,155 / 0,199 | #ffffff | 0 → 0 | ROI_EXACT giữ nguyên |
| [Photo Booth ui3](../../.private/capture/tone146-photo/manifest.json) | 0,197 / 0,453 / 0,897 | #ffcc94 | 15,889 → 0,0053 | PASS thị giác, tối đa 1 mã |

Mỗi ô lấy trung vị theo kênh trong 25×25 pixel ở giữa. Cả hai chart khớp toàn bộ 103.680 pixel RGBA trong ROI, gồm cả ramp 0–255. Ảnh thật còn 3.811/240.000 pixel lệch, không thấy khác biệt đáng kể ở áo, da, bầu trời và vùng tối khi xem 1:1. Chưa có bằng chứng cho toàn preset, Normalize tắt, mẫu số 0 hoặc Archived.

## Nguyên nhân và quyết định

Trọng số, màu và wrapper của hai chart khớp mapping. Với Grunge, tổng có dấu là −0,899. Ô đỏ cho kênh R=69, còn chia tổng trị tuyệt đối sẽ cho số âm rồi về 0. Cotton cho ba mức xám 86/145/25 trên RGB. Giữ phép chuẩn hóa có dấu.

Raster cũ nhân độ sáng với Tint. Với Grunge, kênh G vì thế luôn bằng 0, kể cả ở trắng. Đổi thứ tự clamp và nhân vẫn không thể tạo G=64 tại xám 128 và G=255 tại trắng. Native cũng đưa ô xanh dương bão hòa về trắng. [Monochrome v2](../../app/src/tone.js) tính M từ tổng RGB có trọng số chia cho 255 lần tổng trọng số, giới hạn M trong [0,1]. Kênh k dùng `255 × M^(2 − tint[k]/255)`. Đây là mô hình suy ra từ ảnh, không khẳng định cách hãng triển khai. Xám 128 từ (128,0,115) thành (128,64,120). Trắng không còn bị nhuộm hồng. Đã khóa SHA tone.js trước khi lấy ảnh thật với cả ba trọng số và tint khác. Không fit lại sau đó.

[Registry](../../app/src/graph.js) giữ nguyên kết quả cho graph thiếu marker, legacy, Archived, Normalize tắt, tổng bằng 0 và Tint trắng. Không nâng project khi mở. Explicit Reset layer hiện hành dùng v2. Một slot #14 tắt cũng đi qua kiểm tra contract. Trong 20 slot bật có 14 bộ setting, 19 liên kết hãng và một original. Trên hai fixture, sáu factory đổi hình có chủ đích gồm Grunge, Photo Booth, Y2K Blue, A Kind of Blue, Marathon và Modulation Dither. 14 còn lại giữ RGBA gồm Pinkish Off-white. Nhóm trùng Cotton chỉ được kiểm local, không dùng receipt của Cotton thay cho các panel khác.

## Hồi quy và thời gian

- [20 graph trước patch](../../.private/cap146/union.json) × 2 fixture giữ nguyên cả solo và full khi mở lại. [10 look khóa](../../.private/cap146/regression.json) × 3 giữ nguyên RGBA, gồm Faded Copy, #71, Echo, Pink, Crumpled, Paper Towel và ba Teal.
- 10 test scoped đạt. [Web](../../.private/cap146/web.json) và [offline](../../.private/cap146/offline.json) tải 10 cặp PNG, khớp từng byte RGBA giữa hai bản và preview full. Có sửa Red, Undo, Save/Open, graph thiếu marker, Reset, Add, hai chart và ảnh thật.
- 3 PNG native mới, 0 PNG cùng state tái dùng. Dùng lại chart nền CAP141 và nguồn ảnh CAP130. Tổng thời gian mở panel 13,20 s, phiên xuất 6,83 s, replay cuối 0,51 s, regression union 1,31 s, look khóa 1,90 s, build 1,58 s, Chrome offline/web 4,69/4,88 s. Vite cảnh báo kích thước chunk, build thành công. HTML tăng 503 byte.
- [Node render](../../.private/cap146/timing.json) luân phiên trước/sau, 4 lượt khởi động và 16 lượt đo mỗi nhánh, không tính decode/encode. Trung vị Grunge 3,36 → 4,11 ms, Cotton 3,18 → 3,19 ms, Photo Booth 6,42 → 10,38 ms. Phép lũy thừa có chi phí, chưa đo ở 4K.

## Replay local

```sh
node scripts/capture/measure146.js
node --test --test-concurrency=1 tests/capture{141,142,146}.test.js
npm run build
node tests/mix128-browser.js --mono146
node tests/mix128-browser.js --mono146 --web
```

Replay và Chrome cần receipt trong .private. Unit test và build không cần các PNG riêng. Không thay đổi golden.
