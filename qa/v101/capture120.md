# CAP120 · Risograph và Halftone Screen

Baseline local `8baada8997c288f8ecfbed2b42cd8cbe7eae0be4` → patch chưa commit, engine `dd5b9f70b9a0`. **Chưa promote**. Chỉ graph thử nghiệm có `operatorVersion: 2` dùng hai đường mới. Add, Reset, factory, Archived và project đã lưu giữ renderer cũ. Các sửa crop/cache ở QA và texture ở draft có hiệu lực ngay.

[So 1:1](../../.private/cap118/58-60-dd5b9f70b9a0/proof.png) · [7 dạng chấm](../../.private/cap118/58-60-dd5b9f70b9a0/screens.png) · [Prefix](../../.private/cap118/58-60-dd5b9f70b9a0/prefix.png) · [CSV](metrics120.csv) · [Graph, hash, receipt](../../.private/cap118/58-60-dd5b9f70b9a0/wave.json). PNG và manifest chỉ ở máy QA.

## Phép đo

Tái dùng 4 preview Add/Edit CAP118 để sàng lọc. Không có PNG solo cũ đủ state. Playwright thu 70 PNG Free mới, 32 cho 58 và 38 cho 60. Gồm 5 base, 27 + 34 solo, 2 prefix và 2 full. Kiểm readback Add và lúc xuất, kích thước canvas, checkbox, XY, màu, thứ tự, Normal 100%, layer bật, không mask, crop toàn ảnh. Mỗi receipt gắn SHA, download mới, state ổn định. Frame và seed không hiển thị là UNKNOWN, trừ Seed của Halftone trong panel. Không đối chiếu phase grain. Năm base khớp từng byte RGBA trong ROI. Ảnh đục theo đường giải mã sRGB của Chrome, chart không ICC riêng. Chưa kiểm wide gamut hoặc alpha native.

ROI từ góc trên trái, đủ chiều ngang, bỏ toàn dải dưới kể cả watermark. Chart 512² y<416, Atlas3 360×560 y<448, Kite 320×480 y<372, xám dọc 320×480 y<380 và ngang 480×320 y<220. Kite dùng để kiểm độc lập, không chọn tham số trên Kite. CSV có 137 phép so, nhiều dòng dùng cùng PNG. MAE RGB trên 255 dưới đây dùng cùng mapping trước và sau, riêng Add thật có dòng `-local`. Block là sai số trị trung bình từng ô 8×8.

| Ca | CAP119 đã đồng bộ setting → v2 | Kết luận |
|---|---:|---|
| 58 A / B / C / D, grain 0 | 8,26 / 8,68 / 6,06 / 15,75 → 0,036 / 0,026 / 0,003 / 0,032 | Mỗi kênh lệch tối đa 1 |
| 58 A+B / shift A (+.001, −.003) | 14,68 / 9,24 → 0,054 / 0,036 | Peak shift 145 → 1 |
| 58 ba mực khô chart / Atlas3 / Kite | 19,06 / 24,06 / 27,01 → 0,057 / 0,052 / 0,007 | 13/13 ca khô peak ≤1 |
| 58 Add / opacity .71 | 13,58 / 14,00 → 7,75 / 6,77 | Còn khác cấu trúc hạt |
| 58 Add Atlas3 / Kite | 17,05 / 15,78 → 10,03 / 8,52 | Block Kite 11,47 → 2,79 |
| 60 K 32 / 45° | 86,61 / 83,53 → 10,66 / 11,84 | Đúng khoảng lặp, còn lệch coverage |
| 60 Add / 121 | 58,45 / 53,12 → 15,99 / 17,74 | Add thực tế chưa map 49,93 |
| 60 K Atlas3 / Kite | 84,87 / 59,49 → 13,36 / 19,35 | Cải thiện ở mép, còn nét đậm |
| 60 CMYK Atlas3 / Kite | 78,85 / 58,48 → 23,24 / 27,14 | **Kite xấu hơn về màu vùng**. Block 14,07 → 22,10 |

## Cơ chế và quyết định

**58.** 43 hàng kể cả wrapper. Trước đây tách màu rồi mới nội suy, sai hướng Y và thiếu lượng mực tối thiểu. V2 lấy mẫu RGB có trọng số alpha tại (x + dx × rộng, y − dy × cao), tách 6 thành phần từng plate, đưa mức phủ về khoảng .125–.875 ở setting đo được, nhân phản xạ từng mực với giấy. Đã tách hệ số đỏ, độ lệch dưới pixel, overprint, nền, Bright Red, Blue, Yellow, Black và Fluorescent Pink. Màu spot là ước lượng trên ramp. Không thay bảng màu preset. Thay đổi softness khi opacity 0 giữ ảnh.

Network ghi nhận `riso-pattern.webp` HTTP 200 từ cache ở Add. Chưa xác minh cách dùng hay nguồn duy nhất của hạt. V2 dùng nhiễu tự tạo. Patch xám 128 (x=256…318, y=80…175) kênh G, opacity .85, scale .18 có RMS native / v2 8,98 / 9,36, tương quan ngang 0,49 / 0,58. Scale 1,09 có RMS 21,50 / 19,08 và tương quan 0,80 / 0,86. Hạt lớn còn tròn, mượt và thiếu xơ. MAE ca large tăng 9,28 → 9,48 dù block giảm 6,45 → 4,68. Không tự chuyển kernel đúng tại grain 0 rồi nhảy về bản khác ở .01. Cần kiểm thêm scale trung gian, softness thấp, stock ngoài 5 màu và ảnh có alpha.

**60.** 27 hàng kể cả wrapper. Black .50, ink limit 300% → 3, paper #eff1f5, bốn ink, edge roughness .30, seed 0 và shift theo % từng trục trong adapter. Mapping shift là giả thuyết, chưa khóa đơn vị bằng cặp đa kích thước. Native 10–300, đã kiểm 16/32/80/121. V2 dùng chiều cao chia Frequency thay cho cạnh ngắn, tâm nửa ô, xếp ngưỡng theo diện tích hình trong ô. Tại 32, chu kỳ dọc/ngang 15/10 px trên hai chart chữ nhật. Không thấy slider Threshold riêng. Đo phân vùng đỏ <128 trên patch xám, không gán ngưỡng đo cho thuật toán hãng.

| Pattern K | % diện tích native / v2 |
|---|---:|
| Round | 48,2 / 53,3 |
| Euclidean | 47,6 / 56,6 |
| Elliptical | 49,6 / 51,6 |
| Square | 55,2 / 57,1 |
| Diamond | 45,6 / 56,4 |
| Lines | 50,2 / 50,5 |
| Cross-hatch | 44,8 / 46,0 |

Gain 0 → .20 đưa Round lên 68,1 / 74,4%. Nét Lines native thay độ dày trước khi qua cạnh. Thử footprint 0 / .125 / .20 / .30 chu kỳ trên chart. Chọn .20 trước tách mực, sai số đỏ tại cạnh x=[224,288), y=[320,352) của K32 giảm 32,44 → 19,90 so với v2 chưa lọc. Bản KITE màu còn đen, xanh và thiếu độ ấm. Cần tách thêm CMY theo từng hue, black generation, giới hạn mực, mật độ tách khỏi giấy màu, roughness và chất giấy. Không dùng kết quả K để duyệt CMYK.

## Prefix và phạm vi

- Grainy Riso lệch từ Vignette, MAE 22,27. Readback transparency .85 và dithering bật, local 0/0. Cần xác minh chuyển đơn vị và công thức riêng. Full factory 36,07. Đưa prefix native vào Risograph, crop đo y<400 để tránh lấy mẫu vùng watermark, factory 27,78. Với cùng mapping màu 5 stock, 25,95 → 26,28 dù block 14,39 → 12,96. Chưa đạt.
- Cross Hatch qua Curves MAE 0,0016, peak 1. Sau Halftone **Archived** MAE 59,83, riêng archived trên prefix native 61,19. Cần phiên bản có Fuzziness, Paper Fiber, Ink Texture và Ink Density 1,20. Không chạy v2 hiện đại thay archived.
- Riso Print chỉ test hồi quy nội bộ. BLOCKED_ASSET và thiếu cùng state cho 5 slot material thay thế, ink Green/Fluorescent Red và frame. Không coi chênh chất giấy là lỗi kernel.

[Consumer](../../.private/cap118/58-60-dd5b9f70b9a0/consumers.json) · 12 Risograph gồm Riso Print, Grainy Riso, Pencil Drawing, Star Confetti, Gritty Risograph, Figure in Blue, Washed Green, Heatwave, A Kind of Blue, Bubble Type, Bvel Wave, Wet Paper. 3 Halftone mới gồm Shift, Line Halftone, Cotton Halftone. 5 Archived bật gồm Cross Hatch, Cube Hatch, Mixed Media, Broken Halftone, Emboss Dirt. Print Stamp tắt. Thử v2 riêng ở 15 graph hiện đại. 20 bật + 1 tắt + Echo và ba đường Teal × 4 fixture, cả 100 phép so project cũ và factory hiện hành giữ RGBA. Original và BridglandDamnman giữ nguyên.

## Ba ca QA và cache ảnh

- Crop giữa 64×48 → 32×24 trước đó bị BLOCKED_DIMENSIONS do kiểm PNG theo nguồn. Cold và hit đều giải mã đúng RGBA sau crop. Key cache frame vẫn giữ cả ảnh gốc và crop.
- Ink Bleed Scan+Tile với scan 8² Zoom 2 và draft 1/2 từng giữ chu kỳ 16 px thay vì 8. Đã nhân Zoom một lần theo tỉ lệ proxy. Fill giữ Zoom cũ.
- Paper Scan Scale 70, TextureScale 2, Distortion 0 trên nền phẳng 128² → 64². Worker từng nhân Scale lần thứ hai sau khi operator tính theo cạnh ngắn. Sai kênh đỏ tại 3.937/4.096 vị trí cùng tọa độ, sau sửa 0/4.096. Giữ legacy9 và cả hai đường full cũ.
- Ảnh cặp trước đây có thể cũ nếu dùng lại key, đổi graph sang một cache hit khác. Sidecar mới kiểm SHA native, RGBA tham chiếu, RGBA Raster, vùng hiển thị, ROI và hash file. Test thay từng khóa riêng. Contact được ghép lại.
- **Backlog proxy** · Ink Bleed Scan Stretch/Fill, rotation, offset và tile trên crop lẻ. Paper Scan Black, displacement bật, v3–v5, legacy và tỉ lệ 1/3 cần thêm đối chứng. Ba ca trên là kiểm tính nhất quán nội bộ.

## Kiểm lại

Máy QA có manifest riêng và archive CAP119 tại `.private/cap120/head` gồm app/src, package.json và Raster.html. Runner kiểm từng Git blob trước khi so consumer.

```sh
npm run build
npm run qa:wave -- --scope=58,60 --checks
node scripts/capture/metrics120.js .private/cap118/58-60-dd5b9f70b9a0
npm test
npm run offline
npm run e2e
```

Đổi đường dẫn metrics theo root runner in ra khi đổi engine. CSV và các ảnh mới nằm trong root đó. [Checks](../../.private/cap118/58-60-dd5b9f70b9a0/checks.json) · 142 phép render 20,459 s, chạy lại 142 hit trong 5,223 s. Tổng thời gian manifest ghi cho edit/settle/download 50,677 s, chưa tính mở app và Add. 228 unit qua. 8 PNG tải thật khi mở, Reset, Undo, Add bằng UI khớp canvas full và engine sau giải mã. 44/44 ca CAP119 khớp state, reference và RGBA của wave `044471b0dc53`. Sáu preview báo đổi nếu so với baseline CAP118 cũ. Không cập nhật golden. Không chạy full catalog, CI hay deploy.

[Benchmark](../../.private/cap120/bench.json) · Chrome 159 trên Mac, một worker offline, 1024×768, draft 512×384, cùng state đã map. Cold một lượt, sau khởi động 9 lượt, ms p50/p95 (p95 là max mẫu nhỏ). Full nạp lại nguồn, warm tái dùng cache, export gồm render và encode. Kiểm SHA decoded PNG so với full và kiểm draft riêng theo đúng kích thước. Cùng graph không marker giữ hash full và draft của CAP119.

| Operator | Cold | Draft | Full | Warm | PNG |
|---|---:|---:|---:|---:|---:|
| 58 CAP119 | 266,8 | 82,5/86,4 | 325/333,7 | 0,6/1 | 385,9/392,6 |
| 58 hiện hành | 231,3 | 80,6/98,1 | 320,7/331,5 | 0,4/0,7 | 371,1/378,6 |
| 58 v2 | 175,4 | 43,1/47,3 | 169,7/177,9 | 0,4/0,6 | 239,9/265,3 |
| 60 CAP119 | 166,1 | 35,7/46,7 | 128,5/142,1 | 0,3/0,4 | 186/192,3 |
| 60 hiện hành | 162,5 | 35,2/41,5 | 129,4/209 | 0,3/0,5 | 181,9/192,2 |
| 60 v2 | 181,3 | 30,4/36 | 117,9/125,1 | 0,3/0,5 | 199,8/213,1 |

Ưu tiên tiếp theo là tách Vignette, CMY theo hue và Halftone Archived trước khi mở lại nghiệm thu hai preset. Giữ grain lớn ở backlog material.
