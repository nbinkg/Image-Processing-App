# CAP173 · Pastel 30-ui4 — Texture Blur #65

[Ledger](ledger173.json) · [89 slot texture](assets173.csv) · [Bảng đối chứng 1:1](../../.private/cap173/comparison.png) · [Baseline 77694a4, CI #79](https://github.com/nbinkg/Image-Processing-App/actions/runs/52480315540)

**PASS thị giác solo** ở thiết lập đã đo. Bản mới của Pastel dùng Scan v6 cho đúng một slot. Cả ba lớp cần scan trong Pastel dùng chung JPEG có sẵn. **Chưa có native nguyên preset trong phép thử này.**

## Bằng chứng lấy mẫu

- Khi tắt Influence và Boost, 9 loại mẫu gồm điểm, vạch, cạnh theo hai trục, đường chéo và các mức nền khác nhau. Mỗi mẫu dịch tới 20 vị trí. Khi căn tâm, từng khối 7×7 trùng cả 20 lần ở Strength .054. Bật Boost .60 vẫn lặp lại. Chưa thấy thay đổi theo pha pixel đủ giải thích hai vai vạch.
- Để tách các điểm chồng lên nhau, tăng Strength tới giới hạn .50 trên chart xung thưa 480×640, Boost và Influence bằng 0. Mỗi xung đơn cho 300 cực đại. Trong 4 lần lặp có đúng 1 chênh lệch một mã tại (−2,−8) tương đối. Việc chọn vị trí đỉnh bị ảnh hưởng khi hai pixel bằng nhau. Không khẳng định mọi tọa độ nhất thiết bất biến từng bit.
- Vị trí các đỉnh phù hợp bước góc vàng, bán kính tăng nhanh ở tâm rồi chậm dần. Gán các đỉnh của xung đầu theo góc và khoảng cách, ước lượng hệ số 0,00600585. V6 dùng z ban đầu 1, mỗi bước z ← z + 1/z, độ dịch tối đa theo bán kính của từng mẫu bằng (z−1) × .006 × chiều cao × Strength trước khi nhân với trường texture. Bán kính theo căn bậc hai ở cùng 300 góc có sai số vị trí cực đại 1,416 px, mô hình này 0,722 px. Đây là mô hình độc lập từ đầu ra. Không dùng ảnh native khi render.
- V5 chọn 48/96/256 điểm theo bán kính. Sai lệch ở những mẫu cắt qua nét sáng bị khuếch đại sau khi áp Highlight Boost. Giữ nguyên nội suy màu có alpha, trọng số từng kênh, curve và Tile v5. V6 dự báo được cả chiều bất đối xứng đảo nhau giữa hai hướng. Tại xung thưa, vạch và cạnh không dùng texture, sai số lớn nhất 1 mã. Các điểm còn lệch lớn chỉ xuất hiện trong bộ này khi texture có ảnh hưởng. Chưa cô lập được nguồn của từng điểm đó.

| Vạch trắng, B .60 I 0, từ −3 đến +3 px | Native | V5 trừ native | V6 trừ native |
|---|---|---|---|
| Dọc, quét ngang | 5 135 165 168 171 124 6 | −2 +22 +2 −2 −3 −16 −1 | 0 +1 0 0 0 0 0 |
| Ngang, quét dọc | 6 129 157 167 164 140 5 | 0 +16 −1 +7 −21 −31 −1 | 0 +1 0 0 0 0 0 |

## Đối chứng

Normal 100%, không mask, 0:00.0, seed UNKNOWN, full crop, RGB 8 bit trên vùng không watermark. 480×320 giữ y < 216, 480×640 giữ y < 500. Tile 1, Strength .054 trừ xung rộng, Boost .60, Influence .90 trừ chẩn đoán. Curve (%) (59.38, 1.79) và (67.41, 100). SHA JPEG d0328a92…2fa4e0, 1920×1420, 623.647 byte, SHA RGBA 53ba3db0…7d39fa.

Các bảng ảnh bên dưới lần lượt là Effect.app, v5 với đúng scan và v6. MAE là chênh trung bình RGB. Mỗi pixel tính một lần nếu ít nhất một kênh chênh trên 20.

| Ca | MAE v5 → v6 | Max | Pixel >20 |
|---|---:|---:|---:|
| [Điểm B0 I0](../../.private/cap173/point0-disc.png) | .3832 → .0005 | 8 → 1 | 0 → 0 |
| [Điểm B.60 I0](../../.private/cap173/point60-disc.png) | 1.7181 → .0328 | 58 → 1 | 2389 → 0 |
| [Xung rộng B0 I0](../../.private/cap173/wide-disc.png) | 1.6645 → .0019 | 13 → 1 | 0 → 0 |
| [CAP170 B0 I0](../../.private/cap173/zero-disc.png) | .2376 → .0001 | 8 → 1 | 0 → 0 |
| [CAP169 B.60 I0](../../.private/cap173/boost-disc.png) | 1.4634 → .0322 | 42 → 1 | 3369 → 0 |
| [CAP167 B0 I.90](../../.private/cap173/probe-disc.png) | .0255 → .0142 | 18 → 15 | 0 → 0 |
| [Vạch factory](../../.private/cap173/line-disc.png) | .3794 → .1369 | 47 → 33 | 509 → 49 |
| [Chart factory](../../.private/cap173/chart-disc.png) | .0421 → .0177 | 38 → 27 | 101 → 7 |
| [Ảnh cũ](../../.private/cap173/photo-disc.png) | .0504 → .0153 | 13 → 4 | 0 → 0 |
| [Ảnh mới](../../.private/cap173/holdout-disc.png) | .0780 → .0231 | 8 → 2 | 0 → 0 |

[So với factory CAP172 dùng Scratches](../../.private/cap173/holdout-factory.png). Trên ảnh thật mới, MAE của factory cũ là 3.9117, max 93. V6 khôi phục độ mờ trên kính, đường viền bộ đồ và nền đất. Soi 1:1 không thấy khác biệt đáng kể với native. Sai số còn lại trên vạch mảnh rải rác, không còn dạng vai lệch lặp lại. Ảnh độc lập lấy từ [NASA AS11-40-5903](https://eol.jsc.nasa.gov/SearchPhotos/photo.pl?frame=5903&mission=AS11&roll=40), crop (475,0,3450,4600) thành 480×640 sau khi khóa v6. Không tinh chỉnh sau đối chứng. Tổng 6 PNG dùng lại, 4 mới. Các file native nằm ngoài Git.

## Hồi quy và bản giao

- **89/89 slot phụ thuộc texture đã được tích hợp trong phạm vi đã duyệt.** Chỉ đổi s108252eb76d4. Lớp #65 mới dùng revision 6 khi chọn scan đã xác minh, Tile và RadiusBasis Height. Không đổi Add chung, Archived hay các marker đã lưu. Giữ nguyên 88 slot còn lại và không tạo JPEG mới. Các bảng factory cũ đã kiểm RGBA với source 77694a4 ở cả bốn input.
- [So sánh tải thật](../../.private/cap173/delivery.png) có native bên trái và PNG tải từ web bên phải. Ở 480×640, y < 500, max RGB 2, alpha khớp, RGBA toàn PNG web trùng buffer v6. [10 lượt xuất](../../.private/cap173/downloads.json) gồm solo, nguyên Pastel local và ba đường #5 → #65 → #6. Cả 5 cặp web/offline khớp file và RGBA. #65 chạy CPU, #5 và #6 thực thi CPU, WASM hoặc WebGL2 theo lựa chọn, ba graph mixed khớp RGBA. Trên ảnh này, lần đo solo web của #65 là 1,49 giây. V6 lấy 300 mẫu mỗi pixel có blur. Chưa benchmark độ trễ ở độ phân giải lớn.
- [Hồi quy 73 graph](../../.private/cap173/regression.json) × 3 fixture giữ nguyên 219 kết quả RGBA khi mở graph cũ. Áp mới chỉ Pastel thay đổi. Add, Reset, Undo, Save/Open, gắn lại asset, crop, mask, batch và PNG đã kiểm. Preflight alpha 0–255 giữ đúng RGBA trước Canvas so với PNG, giữ alpha và RGB nhân alpha sau Canvas. Không đòi RGB ẩn của Canvas bằng RGB gốc.
- [CORE](runs/cap173-1798533986-full/core.json) khớp build. Gate local đủ 27 bước, Rust 10/10, Node lần đầu 344/345. Assertion CAP165 còn yêu cầu material giả trên factory mới. Đã tách kiểm tra mã material lịch sử và scan v6 hiện hành, chạy lại đúng test đó 1/1 trên cùng source lock. Không đổi golden. Các bước sau đều qua, gồm qa:full một lần. 10 field và 14 option #65 đều LOCAL_PASS. Danh sách trạng thái 894 field và 359 option trùng CAP172, gồm chênh lệch Node với Chrome ở nhóm glyph/Canvas ngoài phạm vi. [CI #79](https://github.com/nbinkg/Image-Processing-App/actions/runs/52480315540) đã xanh trên baseline, chưa chạy cho patch local.
- [Raster.html](../../Raster.html) 98.082.085 byte, tăng 701 byte. JPEG xuất hiện một lần trong web và một lần trong offline. SHA-256 artifact 84d05c4d465d84b74a4e365874792642f65f56c0ebd9755e3939c952226a1a8b. Không nhúng native.
- Thời gian thực đo từ lúc bắt đầu đến khi tải xong là 49 phút 01 giây. Bốn capture mất 46,78 giây, replay 22,51 giây, 11 scoped tests 119,51 giây, consumer 106 giây, tích hợp 33 phút 42 giây gồm lần tiếp tục, xuất cuối 57,55 giây.
- Tái lập test độc lập bằng `node --test tests/capture173.test.js`. Với manifest và PNG local dùng `node scripts/capture/closure173.js`. Snapshot app/src tại 77694a4 trong `.private/cap173/head/` dùng cho `node tests/consumers132.js --stock173`. Sau build và khi có ảnh holdout dùng `node tests/export162.js --stock173`. Không cần thư mục private để build.
