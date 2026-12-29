# CAP178 · Color Grading và Hue Curves · QA_PENDING

Nền 860c0f2. [Ledger và dấu vân tay của các ca đo](ledger178.json). Một ảnh so gồm Effect.app, Raster CAP177 và CAP178 từ trái sang phải, mỗi cột rộng 480 pixel. Chỉ so ROI y < 216 trên chart 480×320 và y < 500 trên ảnh 480×640. Liên kết cần kho local. MAE là trung bình sai số tuyệt đối RGB theo byte. Không dùng MAE để cấp PASS toàn preset.

## Bằng chứng solo

| Thử nghiệm | MAE trước → sau | Max sau | Kết luận trên state đã kiểm |
|---|---:|---:|---|
| #1 [Sat65, CAP169](../../.private/cap178/hue169-D.png) | 5,947 → 0,245 | 2 | PASS. Đỏ thuần 247/0/52 thay cho 255/0/0 |
| #1 [Hue60, CAP169](../../.private/cap178/hue169-C.png) | 4,481 → 0,292 | 4 | PASS cơ chế. Phần sai tối đa nằm trong gamut |
| #1 [Sat35, CAP177](../../.private/cap178/hue177-oklab100.png) | 0,286 → 0,286 | 2 | Giữ nguyên |
| #1 [Sat65, chart sáng mới](../../.private/cap178/hue178-chart.png) | 3,217 → 0,157 | 3 | PASS. RGB 255/220/128 ra 255/218/87 |
| #1 [Sat65, ảnh độc lập](../../.private/cap178/hue178-photo.png) | 0,427 → 0,427 | 3 | PASS thị giác. Chủ yếu trong gamut, ảnh không chứng minh mức cải thiện lớn |
| #0 Global 175°, [0,5](../../.private/cap178/grade140-half.png) và [1](../../.private/cap178/grade140-full.png) | 14,247 → 0,316 và 13,103 → 0,215 | 4 và 5 | PASS thị giác trên hai ramp |
| #0 [Global 0,6 góc 30°](../../.private/cap178/grade178-global.png) | 17,691 → 0,182 | 1 | PASS, xám 128 ra 175/107/96 |
| #0 [Highlight EV −1](../../.private/cap178/grade178-highlight.png) | 5,999 → 0,163 | 1 | PASS trọng số vùng |
| #0 Shadow 0,30 góc 175°, [CAP170](../../.private/cap178/grade170-shadow.png), [CAP174](../../.private/cap178/grade174-shadow.png) | 7,106 → 0,161 và 4,222 → 0,112 | 2 | PASS, [ảnh CAP170](../../.private/cap178/grade170-blind.png) 1,358 → 0,044 |
| #0 [Global và Highlight cùng bật trên ảnh độc lập](../../.private/cap178/grade178-photo.png) | 18,694 → 1,203 | 7 | NEAR, vùng sáng có sai lệch nhẹ. Trong 34.099 pixel cần sửa kênh âm, max 1. Sai số lớn nhất nằm ở vùng trong gamut |
| #0 [Fight Club solo](../../.private/cap178/grade139-fight.png) | 12,789 → 0,312 | 3 | Đối chứng bổ sung từ readback cũ |
| #0 [Heatwave solo](../../.private/cap178/grade139-heat.png) | 25,854 → 25,854 | 187 | FAIL trên chart. HOLD cho pivot giao nhau và tương tác saturation. Giữ xử lý v3 |

## Cơ chế

- Cả hai operator từng cắt kênh âm độc lập. Giờ chỉ khi min(t) âm, cộng −min(t) vào ba kênh RGB tuyến tính rồi chuẩn hóa về Y ban đầu theo trọng số 0,2126 / 0,7152 / 0,0722. Nếu Y không dương hoặc mẫu số không hợp lệ, trả đen. Phía trên chỉ cắt khi ghi byte. Trên 57.320 pixel của chart Sat65 còn vượt 1 sau phép chiếu, cách cắt cho MAE 0,195, nén tiếp về trục Y cho 11,384 và dự báo sai 255/219/138 ở ô vàng. Không đổi renderer, alpha hoặc cách mix Amount.
- #1 v2 chỉ chiếu ở đầu ra OKLab. Trên chart mới, phần chỉ âm / chỉ vượt 1 / cả hai / trong gamut có 23.760 / 44.720 / 19.840 / 15.360 pixel, max tương ứng 1 / 3 / 1 / 1. Vùng Y đầu vào < 0,01 có 10.064 pixel, max 1. Trên ảnh độc lập có 6.889 pixel cần xử lý kênh âm, max 1. HSV giữ nguyên. Chưa nghiệm thu mọi knot, Hue/Luma Softness, hay Amount trung gian bằng native.
- #0 v4 dùng cùng tọa độ wheel cho thao tác và render. HEX của factory mã hóa hue/radius, trước đây bị xem như một màu RGB cần lấy chroma OKLab. Dùng vector cực C = 0,15 × radius. HEX vẫn có độ chính xác hữu hạn, nhất là gần tâm. Giữ cách trộn Strength v3 sau clamp. Không thay các nút điều khiển, palette hoặc kho preset.
- Highlight EV −1, pivot −4 / 0 / 1,2 / 2, Falloff 1. Đo trọng số bằng −log₂(linear(out)/linear(in)) trên ramp xám. Với input 144 / 192 / 240, native 0,111 / 0,565 / 0,299. Bề rộng cũ cho 0 / 0,932 / 0,128. Dùng Falloff làm nửa bề rộng mỗi phía cho 0,119 / 0,567 / 0,299. Giữ LUT vùng 2.049 mức. Không suy rộng qua pivot giao nhau, Classic hoặc Preserve Lightness OFF.
- 10 PNG cũ chạy trước, thêm 4 đối chứng CAP139. Đúng 3 chart và 2 ảnh native mới. Dự báo RGBA và SHA hai input được khóa trước khi thu, không sửa sau holdout. Hai ảnh độc lập với chart hiệu chỉnh. CAP139 Sat 0 với pivot giao nhau vẫn lệch trên cả chart và ảnh. Không dùng state đó để fit lại.

## QA và tái lập

Lần chạy `npm test` trên candidate đã khóa mất 313,37 s, 365/366 đạt. Test Strength của v6 vẫn mặc định trộn byte sRGB cho layer mới. Dùng nguyên file test và source từ 860c0f2 đã tái hiện cùng lỗi. Giữ phép thử cũ trên graph không marker, thêm dự báo chính xác trong miền tuyến tính cho v3 và v4, kể cả alpha. Chạy lại riêng file đã sửa đạt 15/15 trong 0,67 s. Không đổi golden, không chạy lại toàn suite. [CI #84](https://github.com/nbinkg/Image-Processing-App/actions/runs/52616951280) của 860c0f2 lỗi ở npm test. API log chi tiết trả 403, chưa xác minh tên test trên CI.

Tạo bản nguồn đối chiếu trong worktree mới với `git archive 860c0f2 app/src` giải nén vào `.private/cap178/`. Giữ nguyên 19 manifest và ảnh private. Nếu thiếu bản dự báo đã khóa, khôi phục từ ledger trước khi replay.

```sh
node -e 'const f=require("./qa/v101/ledger178.json").frozen;require("fs").writeFileSync(".private/cap178/frozen.json",JSON.stringify(f,null,2),{flag:"wx"})'
node qa/v101/replay178.mjs --photos
node --test --test-concurrency=1 tests/capture{139,174,176,177,178}.test.js tests/v6.test.js
npm run build
node qa/v101/consumers175.mjs --tone178
node tests/export162.js --tone178
node qa/v101/fields174.mjs --tone178
```

## Phạm vi thay đổi và kiểm tra tại máy

- 35 slot thuộc 29 preset, gồm 33 slot bật thuộc 28 preset. Tám slot #1 đang bật dùng HSV, không chuyển sang OKLab. So graph trước và sau chỉ cho phép đổi revision của #0 và #1. Tất cả 120 phép so trên 40 graph cũ mở lại × 3 input trả cùng RGBA như 860c0f2. Bao gồm Echo, Faded Copy, Pink Paint Brush, Crumpled Paper, Paper Towel Print, Gameboy Camera, Pastel, Polaroid 600 và ba đường Teal. Đúng 89/89 danh tính slot, revision và SHA texture đã duyệt. Không thu lại ảnh texture.
- Có 22 preset áp mới đổi pixel qua #0 trên ít nhất một fixture. Polaroid Transfer, Y2K Flash, Y2K Ghost Glow, Y2K Street, Y2K Summer, Euphoria, Fight Club, Kill Bill, Twin Peaks, Backrooms, Fallen Angels, Twilight, Emulsion Lift, Old Tape, Cyberpunk, Acid Dream, Handheld Portra, Old Editorial, Blue Steel, Slow Shutter, Light Streaks và Sepia. Y2K Street đổi ở 1/3 fixture, các tên còn lại đổi ở 3/3. Không có nghiệm thu native toàn stack mới.
- Chrome Inspector thực đã kiểm Add, Reset, kéo wheel, sửa HEX, EV ở tab Highlight, Model, hai đầu curve, Strength, Amount, Undo, Save/Open. Hai PNG chỉnh tay offline khớp renderer. Ngoài ra 8 cặp PNG tải thật web/offline khớp RGBA và preview, gồm cả hai dự báo khóa trước holdout. Kiểm JS, WASM và WebGL2 ở #5 → #0 → #1 → #6. #0/#1 chạy CPU, hai đầu chạy đúng backend chỉ định. Không thay backend mặc định.
- Thời gian đo được cho 5 lượt native là 60,27 s cộng dồn. Replay cuối 7,18 s, kiểm consumer 34,45 s, tải PNG hai bản 30,22 s, Inspector 5,21 s sau khi sửa test để chọn đúng tab Highlight, build 7,54 s. Raster.html 98.098.707 byte, dist 96.209.969 byte. Giữ QA_PENDING đến khi qua gate tích hợp và CI trên đúng bản bàn giao.
