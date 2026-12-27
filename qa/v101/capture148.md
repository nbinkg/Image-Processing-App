# CAP148 · Hue/Saturation #4 v2

Baseline `02b26146c64c863a061a451ab23d204819f3cd5a`, patch local. [Ledger và SHA](ledger148.json) · [Ảnh 1:1 local](../../.private/cap148/compare.png). Ba cột theo thứ tự Effect.app, Raster cũ và v2. Từng hàng chỉ bật một layer, Normal 100%, không mask, nguồn đục nguyên khung. Chart 480×320 lấy y < 216, ảnh thật 480×640 lấy y < 500, bỏ watermark. Frame và seed không hiển thị. Đã đọc lại hai checkbox, slider, thứ tự và trạng thái layer. Hai chuỗi ON → OFF → ON khôi phục đúng state và hash, mỗi mốc có ba preview ổn định.

| Slot và trạng thái | MAE RGB cũ → v2 | Pixel lệch trong ROI | Kết luận 1:1 |
|---|---:|---:|---|
| Bronze Vessel 122-ui8 · 20°, 1 · Preserve ON, Invert OFF | 18,822 → 0 | 0/103680 | PASS · ROI_EXACT |
| Cùng slot · Preserve OFF | 53,281 → 0 | 0/103680 | PASS · ROI_EXACT |
| A Kind of Blue 76-ui9 · 0°, 0,86 · Preserve ON, Invert ON | 52,894 → 0,0000064 | 2/103680, tối đa 1 | PASS thị giác |
| Cùng slot · Invert OFF | 0,914 → 0,0000064 | 2/103680, tối đa 1 | PASS thị giác |
| Old Painting 32-ui8 · 27°, 1,09 · Preserve ON, Invert OFF | 12,507 → 0 | 0/240000 | PASS · ROI_EXACT |

## Cơ chế và giới hạn

Trước đây Raster xoay HSV, hiệu chỉnh sáng theo Rec.709 và đảo RGB. Trên Bronze, đỏ gốc cho (194,24,0) thay vì (245,0,55). Trên A Kind, đảo RGB làm đỏ thành cyan nhạt thay vì đỏ hồng. Trên ảnh thật, bản cũ ngả vàng xanh ở da và mái nhà.

Trong `app/src/tone.js`, `axisHue` quay RGB quanh trục xám. Với R, kết quả quay là `m + (R−m)cos(t) + (G−B)sin(t)/√3`, m là trung bình RGB. Hoán vị vòng cho G, B. Dùng Y = 0,299R + 0,587G + 0,114B của **đầu vào**. Với Preserve ON, cộng Saturation × (kênh sau xoay − Y) vào Y hoặc 255−Y khi Invert ON. Với Preserve OFF và Invert OFF, trừ phần chênh đó khỏi Y. Chỉ kẹp khi ghi byte cuối. Bronze OFF ở Sat 1 phân biệt lấy Y sau xoay (67090 pixel sai), kẹp sớm (11811), Y709 (69120) và Y gốc (0). A Kind OFF cho đỏ, lục, lam lần lượt (230,11,11), (21,240,21), (4,4,223).

Đã khóa một dự báo cho ảnh thật trước lượt xuất cuối trong `.private/cap148/freeze.json`. SHA ROI dự báo `f9e85b06…` khớp native. Phép xoay và thay đổi độ bão hòa quanh cùng Y cố định giao hoán nếu không kẹp giữa bước. Ảnh không phân biệt thứ tự nội bộ của hai phép tương đương đó. Không suy rộng Y sang operator khác.

`app/src/graph.js` chọn v2 cho Add, Reset tường minh và factory mới ở ba tổ hợp đã thử. **HOLD** Preserve OFF cùng Invert ON, tiếp tục dùng HSV. Graph chưa đánh version, legacy và Archived giữ hành vi cũ. Chưa kiểm native toàn dải Hue/Sat, alpha, các tương tác slider khác hoặc preset nguyên stack.

## Hồi quy và thời gian

- Dùng lại 4 PNG CAP147, gồm 2 #4 và 2 #3 đối chứng giữ nguyên ROI_EXACT. Thu mới 3 PNG #4. Không xuất riêng Cute Fungus. Receipt trong `.private/capture/{tone147-*,hue148-*}`. Manifest, SHA, 15 ô ảnh trong bảng và vùng PNG tải thực đã được kiểm.
- Tám slot bật thuộc Old Painting, Infrared Pink, A Kind of Blue, Kitsch ×2, Cute Fungus, Bronze Vessel và RGB Hatch. Cả bảy factory mới đổi ảnh có chủ đích trên fixture. A Kind/Cute cùng tham số và cùng ảnh solo. Hai fixture kiểm 16 cặp solo cũ và 14 cặp graph cũ, tất cả giữ RGBA. Ledger ghi riêng slot có PNG đối chứng.
- Mười graph × ba fixture giữ hash CAP142 sau mở lại, gồm Echo, Pink Paint Brush, Crumpled Paper, Paper Towel Print, Faded Copy, Static Grain, Teal Match/Original, BridglandDamnman và Kitsch đã lưu. Với Kitsch, kiểm #71 trên graph cũ giữ #4 cũ, kiểm factory mới riêng. #14 v2 và Pinkish đạt regression.
- 16 test scoped đạt. Giữ assertion HSV của project cũ. Lần chạy trình duyệt đầu chờ repaint khi mở lại đúng graph đang hiển thị bị timeout 12,03 s. Test đã chuyển sang graph khác trước khi mở lại bản lưu. Sau đó 12 cặp PNG web/offline khớp RGBA với preview full, gồm Add, edit, Undo, lưu/mở, Reset và graph cũ.
- Đọc panel và preview 26,13 s, tải native 6,33 s. Replay CAP147 0,53 s, CAP148 0,70 s, union 3,65 s, kiểm look cũ 2,19 s. Build 1,76 s, offline 5,46 s, web 5,80 s. Node solo ảnh thật 480×640 sau 4 lượt làm nóng, 16 lượt đo mỗi bản, p50/p95 từ 16,73/21,63 ms xuống 2,00/5,01 ms. Không tính encode trong phép đo solo.

## Chạy lại local

Hai lệnh replay và kiểm trình duyệt cần bộ ảnh private và dự báo đã khóa. Chi tiết kết quả tại `.private/cap148/{results,union,regression,offline,web,timing}.json`.

```sh
node --test --test-concurrency=1 tests/capture{141,142,146,147,148}.test.js
node --test --test-name-pattern='neutral HSV' tests/round3.test.js
node scripts/capture/measure148.js
npm run build
node tests/mix128-browser.js --hue148
node tests/mix128-browser.js --hue148 --web
```
