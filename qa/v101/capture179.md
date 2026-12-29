# CAP179 · Color Grading v5 và Hue Curves v3 · QA_PENDING

Nền `4c1071b`. [Ledger](ledger179.json) giữ SHA, tham số đọc từ panel, dự báo trước holdout, sai số, so sánh graph cũ, danh sách preset đổi và receipt tải PNG. 29 PNG native dùng lại và 10 PNG mới gồm 7 chart, 3 ảnh kiểm độc lập. Có 38 phép so vì cặp Riso Print dùng cả PNG đầu vào và đầu ra. Ảnh so 1:1 ở kho local, theo thứ tự Effect.app · CAP178 · CAP179. Cột rộng 480 px, bỏ vùng watermark theo ROI từng receipt. Riso giới hạn y < 400. MAE RGB và sai lệch kênh tối đa tính bằng mã 8-bit.

## Kết quả solo

| Ca | MAE cũ → mới | Max mới | Phạm vi |
|---|---:|---:|---|
| [Pivot giao nhau](../../.private/cap179/grade179-cross.png) | 10,197 → 0,206 | 1 | PASS với Shadows EV −1 |
| [Heatwave](../../.private/cap179/grade139-heat.png) | 25,854 → 0,346 | 7 | NEAR ở đuôi sai số, 152 pixel lệch trên 5 |
| [Heatwave Sat 0, ảnh thật](../../.private/cap179/grade139-satPhoto.png) | 47,888 → 0,285 | 1 | PASS |
| [Global và Highlights CAP178](../../.private/cap179/grade178-photo.png) | 1,203 → 0,235 | 1 | PASS |
| [Wheel, EV, Sat và pivot giao nhau, ảnh kiểm mới](../../.private/cap179/grade179-photo.png) | 16,322 → 0,262 | 2 | PASS thị giác |
| [HSV xoay và lọc](../../.private/cap179/hue179-rotateHSV.png) | 6,993 → 0,238 | 8 | NEAR ở đuôi sai số, 8 pixel lệch trên 5 |
| [HSV Amount 0,65, ảnh kiểm mới](../../.private/cap179/hue179-HSVWheelPhoto.png) | 1,755 → 0,238 | 1 | PASS thị giác |
| [OKLab Y2K Flash Amount 0,55, ảnh kiểm mới](../../.private/cap179/hue179-OKLABPhoto.png) | 13,153 → 0,128 | 2 | PASS thị giác |
| [Torn Photo, cùng radio OKLab](../../.private/cap179/gate149-torn.png) | 9,382 → 0,181 | 1 | PASS trên chart |
| [Riso Print, đúng prefix HSV](../../.private/cap179/riso-prefix.png) | 1,919 → 0,262 | 3 | Chỉ layer #1, còn 16 pixel lệch trên 2 |

- **Color Grading** giữ giá trị pivot đã nhập. Khi hai biên giao nhau, v5 giữ ưu tiên biên trước, thu hẹp vùng ở giữa về 0. Tại gray128 với ShadowLight 1,5 và LightHighlight 0, trọng số suy từ PNG khoảng 0,98. Sắp xếp cho 0,308, chuẩn hoá các trọng số dương cho 0,591, biên có thứ tự cho 1. EV tác động lên nguồn trước tint. Saturation của vùng và Global áp lên cả chroma nguồn lẫn các wheel. Giữ chiếu gamut âm, giới hạn sáng và Strength trong miền tuyến tính. Ảnh kiểm kết hợp hai pivot 1,25/0,5, Falloff 1,8 và ba wheel.
- **Hue Curves** dùng HSV trên RGB tuyến tính, khôi phục độ chói theo trọng số 709 trước gain. OKLab đặt gốc hue ở đỏ. Curve theo chu kỳ, tiếp tuyến trung bình điều hòa và tra bảng liên tục. Hue Softness tác động Hue và Sat, Luma Softness tác động Luminance. Ca chỉ có curve Luminance đổi Hue Softness cho cùng preview, không xuất PNG dư. Thử ngược trên curve xoay và kiểm ảnh. Amount nội suy trong ánh sáng tuyến tính sau giới hạn kênh. Giữ dự báo gamut CAP178, chart Sat65 còn MAE 0,114 và Sat35 còn 0,236. Hàm lọc và ngưỡng chuyển gần trung tính là xấp xỉ thực nghiệm.
- **Inspector** lưu riêng Hue ° và Radius để tránh mất góc khi lượng tử hoá HEX. Sửa HEX xóa tọa độ cũ của đúng wheel. Hai đầu 0°/360° liên kết khi curve đóng. Giữ khả năng đọc curve cũ có hai đầu khác nhau. Đồ thị lấy dữ liệu từ hàm nội suy dùng khi render. Đã kiểm nhập radius 0,01 và hue 175°, Undo, lưu/mở, sửa HEX, pivot, knot, hai Softness, Strength, Amount, Add/Reset và xuất hai PNG chỉnh tay.
- **Mapping** phục hồi 23 cặp polar ở 16 slot từ panel, có kiểm HEX thuận. Khôi phục radio OKLab đã đọc ở Torn Photo, Y2K Flash, Old Editorial, Handheld Portra. Bốn slot HSV vẫn HSV. Khi nạp riêng slot factory, Heatwave và Fight Club trùng RGBA với Raster nhập từ panel. Knot lưu theo geometry cũ của Torn và Y2K còn chênh nhỏ so với panel. MAE factory solo lần lượt 0,183 và 0,128, max 1 và 2. Không sửa knot hoặc bù màu theo preset.

## Giới hạn và hồi quy

Đã khóa source graph, tone và ba dự báo RGBA trước ảnh kiểm. Ba ảnh dùng nguồn khác chart, có nguồn đã dùng ở wave khác. Chưa chứng nhận native toàn stack, mọi tổ hợp slider, màu Show Zones, Classic, Preserve Lightness OFF và các điều khiển mở rộng của Raster. Không tuyên bố pixel-exact với Effect.app.

35 slot gồm 33 đang bật trong 28 preset. 27 preset áp mới thay đổi trên cả 3 fixture, danh sách tại `consumers.freshChanges`. Y2K Street giữ nguyên, Bvel Wave tắt layer. 40 graph × 3 input cũ giữ đúng 120/120 RGBA sau mở lại. Graph mới cũng roundtrip đúng. Giữ các look bảo vệ và danh tính, revision, stock của 89/89 slot texture. 9 cặp PNG tải thật web/offline trùng RGBA với nhau và preview. Chuỗi #5 → #0 → #1 → #1 → #6 khớp trên ba đường thực thi. #0 và #1 dùng CPU, #5 và #6 chạy CPU, WASM hoặc WebGL2 tương ứng.

94 test riêng biệt. Lượt đầu 93 đạt, ca CAP174 tái dựng Inspector chỉ qua HEX nên thiếu tọa độ polar. Đã sửa phép dựng để nhập cả góc và bán kính, kiểm range, step, HEX và giữ nguyên assert graph/RGBA. Chạy lại tệp CAP174 đạt 4/4. Không đổi golden. Chưa chạy full QA và chưa xác nhận CI cho patch local.

Thời gian cộng dồn các lượt capture thành công 102,794 s, thêm 7,444 s dừng trước download do số knot ban đầu. Replay 4,299 s, đối chiếu 4 slot thật 0,454 s, build 7,713 s, Inspector 7,242 s, consumer 34,510 s, PNG 31,976 s, test 122,52 s và chạy lại 0,586 s. HTML 98.105.965 byte, web 96.217.227 byte.

## Chạy lại với kho QA local

Dùng snapshot `app/src` từ `4c1071b` tại `.private/cap179/app/src`, giữ đúng các receipt gốc và `.private/cap179/frozen.json` tương ứng `native.prediction` trong ledger. Sau khi build, chạy tuần tự.

```sh
node qa/v101/replay179.mjs --photos
node qa/v101/fields174.mjs --tone179
node qa/v101/consumers175.mjs --tone179
node tests/export162.js --tone179
node --test --test-concurrency=1 tests/capture{139,149,173,174,176,177,178,179}.test.js tests/v{4,5,6,9}.test.js tests/operators106.test.js
```
