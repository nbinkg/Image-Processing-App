# Raster · kiểm chứng engine local 104

Baseline `cb9581f9696f838cde7faf4e535582da4c9b8507` trên main, ban đầu sạch. Commit cuối thay đổi engine, tests và Raster.html `73269d236174257d8b9ae6abb0ac007ce05dafad`. Node 24.22.1, Apple M3 Max, Chrome 159.0.8154.113. Giữ graph 11, giao diện và catalog. Không chạy CI hoặc deploy. Bằng chứng dưới đây nằm trong [thư mục local](../../.private/r104/) trừ khi ghi đường dẫn khác. Không đưa ảnh QA riêng vào app.

## Quyết định

| Mức | Trạng thái | Kết quả và giới hạn |
|---|---|---|
| P0 rủi ro xuất sai | REPORTED, chưa cô lập | Scatter Range từng lệch trong log cũ. Không tái hiện được bằng protocol dưới đây. Chưa có căn cứ sửa renderer. |
| P1 | VERIFIED | Hai lỗi tái hiện độc lập ở Dither Custom và Layer Mix bitmap. Đổi riêng revision khi Add/Reset. Không đổi graph cũ. |
| P1 | BLOCKED_REFERENCE | Chưa có PNG cùng trạng thái cho từng tầng của 3 preset và 12 Stone. Không promote thay đổi recipe. |
| P2 | VERIFIED, HYPOTHESIS | Đo được vùng khúc xạ rất hẹp khi Facets=2. Giả thuyết cần một dạng biên riêng chưa có đối chứng. |
| P2 | VERIFIED | Tối ưu vòng lặp trong blur.js và spatial.js, so RGBA, thời gian và bộ nhớ riêng. |

## 1 · Scatter

[Sổ đo](../../.private/r104/scatter.json) giữ SHA input, HTML, graph, seed, asset, token, cache hit và ba SHA RGBA mỗi lượt. `tests/engine104/scatter.js` tạo field6 96×64 có alpha, từ đầu trên 20 worker chính. Mỗi worker chạy 8 lượt theo thứ tự A A B A C C D C. A/B dùng seed 27/28, C/D dùng sprite khác byte cùng tên và khóa. So full sau render với PNG tái sử dụng buffer và PNG tính lại, đồng thời kiểm từng lần quay lại một input. Mỗi block kết thúc bằng terminate. 80 lượt dùng worker xuất riêng. Kiểm RGBA full trước khi trình duyệt vẽ lên màn hình, không dùng ảnh chụp canvas đã premultiply.

VERIFIED baseline 160 lượt, 60 hit, 320 PNG giải mã không lệch. REPORTED ở `.private/r103/final.log` có một lần preview `26e62c38…`, PNG `54abae0b…`. Lần mới tái tạo được hash PNG cũ. Thiếu buffer và trạng thái Canvas2D tại thời điểm preview cũ, chưa quy lỗi cho seed, cache hay Canvas. Script ghi hai buffer, diff và token khi lỗi. Giữ log ban đầu kể cả khi lượt sau pass.

VERIFIED bản cuối lặp lại 160 lượt, 320 PNG, không lệch với baseline hay full buffer. Làm bẩn transform, alpha và composite rồi reset kích thước theo `main.js/paint`. Cả 160 lần trạng thái được reset, readback không lệch. SOURCE · `draw.js/draw` tạo OffscreenCanvas mới, sprite có save/restore. `tests/active6.js` nay ghi trace riêng của Scatter trước assertion khi có mismatch.

## 2 · Phép thử độc lập

[Tests](../../tests/semantic104.test.js) · [lỗi trước sửa](../../.private/r104/semantic-before.log) · [graph và hash](../../.private/r104/semantic.json). Kỳ vọng mô tả contract cục bộ, không suy công thức của hãng.

| Operator | Oracle, fixture và kết quả |
|---|---|
| Motion Blur | Impulse 255, box một chiều 16 px, 17 mẫu cho dải 15 từ x=17 đến 33. Ramp kiểm ±90°, nửa pixel, hai chiều, clamp và biên alpha. |
| RGB Shift | Grid 41×21 kiểm chiều R/B, tâm, stretch không offset, fractional và clamp. Kênh G và alpha giữ nguyên. RGB ẩn không nhuộm biên. |
| Star Glow | Impulse, 1 tia 2 mẫu, Length 4, Intensity 0,8 cho 102/51 ở +2/+4. Dưới ngưỡng và alpha 0 không phát sáng. Lần đầu đòi đúng 128 ở giá trị lý tưởng 127,5. Luma dấu phẩy động làm tròn xuống 127, nên giữ kiểm tra riêng với sai số tối đa nửa mã và so byte ở ca tránh điểm hòa. |
| Curves | 256 mức encoded, cubic tự nhiên qua (0,0), (0.5, 0.75), (1,1), nửa trái 1,75x − x³. So trực tiếp với đa thức, kiểm Master trước RGB và kéo dài endpoint. |
| Dither | Với xám, L của OKLab bằng căn bậc ba của cường độ linear sRGB. So 256 mức với màu gần nhất trong 0/85/170/255. Kiểm RGB, Luma, gamma, checkerboard, alpha, neo ô. |
| Layer Mix | Đối chiếu tọa độ từng pixel cho scan 2×2 Tile ở 0°, ±90°, ±180° trên lưới lẻ. Kiểm Stretch, alpha, Screen và opacity. |
| Gaussian | Tích chập trực tiếp 3 lượt hai trục với trọng số phân số, clamp và alpha. Gồm trục tắt và bán kính lớn hơn ảnh. |

**Dither** · SOURCE và VERIFIED. `draw.js/bitmap` không có mảng palette khi Custom chỉ lưu hai endpoint. OKLab rơi xuống nhánh chiếu RGB. Gray 32 ra 0 thay vì 85. Với ID 30 v3, `render.js/run` yêu cầu bung chính các màu RGB8 Inspector hiển thị trước khi chọn khoảng cách. Adaptive và Custom đã có danh sách màu không đi qua nhánh này.

**Layer Mix** · SOURCE và VERIFIED. Sai số sin π hoặc cos π/2 đẩy điểm đúng biên sang texel kế khi floor. `spatial.js/print` dùng sin/cos nguyên chỉ ở góc chia hết 90° cho bitmap Base/Scan ID 75 v2. Giữ sampler cũ cho material thủ tục. `graph.js/operatorRevision` và validate giữ layer không marker, Dither v2 và tài liệu pha nhiều revision.

| Ca | Trước | Sau | Trị tuyệt đối diff RGB | Pixel đổi |
|---|---|---|---|---|
| OKLab, step 1, gamma 1, strength 0 | ![ramp](../../.private/r104/ramp-before.png) | ![ramp](../../.private/r104/ramp-after.png) | ![ramp diff](../../.private/r104/ramp-diff.png) | 544/8192, 17 mức |
| Scan Tile 180° | ![tile](../../.private/r104/tile-before.png) | ![tile](../../.private/r104/tile-after.png) | ![tile diff](../../.private/r104/tile-diff.png) | 258/1089 |

Alpha không đổi trong cả hai phép so PNG. Mở lại graph baseline giữ nguyên RGBA cũ.

## 3 · Crystal Prism

[glass.json](../../.private/r104/glass.json) chứa 12 Stone × 65²/129² × grid/impulse/alpha × 11 cấu hình = 792 PNG. Lưu tham số, hash, RMS dịch x/y, tách R/B, khối lượng, đỉnh và trọng tâm xung. Đổi riêng tilt X/Y, phản xạ, tán sắc, proximity, giảm clarity tại cùng proximity, so 4/12/32 mẫu, neutral và Facets=2. VERIFIED có 12 ảnh lưới khác nhau ở mỗi cỡ. Alpha giữ nguyên, vùng xa không dịch, Chroma 0 không tách R/B. Refraction 1 trả lưới gốc trừ Kaleidoscope vốn gập tọa độ. Lens kiểm điểm trên trục ngang bằng phương trình đường đi cục bộ.

SOURCE · `spatial.js/glass` chiếu các mặt lên vùng hỗ trợ, dịch theo quãng đường và 1−1/n, tách RGB, lấy mẫu khẩu độ rồi trộn phản xạ. Đây là xấp xỉ. Khi Facets=2, cos(π/2) gần 0. Với seed 22, Scale 0,6, Roundness và Irregularity 0 trên grid 129², số pixel dịch của Crystal từ 4101 còn 79, Kaleidoscope từ 4563 còn 79. Số pixel dịch chỉ là đại lượng quan sát, không phải diện tích vật lý. Giữ mô hình và hệ số. BLOCKED_REFERENCE cần grid/impulse/alpha cùng kích thước và từng Stone, gồm cả panel Facets 2, tilt, n, quality và seed.

## 4 · Preset và đối chứng

[PRISM](../../samples/prism8.png) 107×151, SHA-256 `e27ef7e7a519534c706068e3cb6cb43894786558e972cccd0a65551d7b1a59e5`, crop đầy đủ. [Baseline](../../.private/r104/before-presets.json) và [bản mới](../../.private/r104/after-presets.json) chứa từng graph, crop, blend, opacity, masks, phiên bản và seed nếu có. So PNG thật của worker offline với full buffer ở từng solo, prefix theo thứ tự render và cả group. Cột diff ghi số kênh byte đổi. Các cặp ảnh cũ trong `.private/r103/*-pairs.png` chỉ là PREVIEW_ONLY. Không đo pixel trên screenshot.

| Preset | Trước | Sau | Nhận xét |
|---|---|---|---|
| #3 Chromatic light streaks | ![trước](../../.private/r104/before-3-full.png) | ![sau](../../.private/r104/after-3-full.png) | Vệt sáng và độ tối còn khác preview. Cần PNG sau Shift, Glow, Motion và sau 2 lớp film của cùng một frame. |
| #11 Faded Copy | ![trước](../../.private/r104/before-11-full.png) | ![sau](../../.private/r104/after-11-full.png) | Chưa tái tạo được nền sáng và vân mịn dày của PNG cũ. Thiếu cặp trước/sau từng Mix với cùng material, fit, alpha và blend, cùng swatch/distance/pattern ở Dither. |
| #13 Receipt | ![trước](../../.private/r104/before-13-full.png) | ![sau](../../.private/r104/after-13-full.png) | Lưới Dither rõ và chữ phụ thuộc môi trường. Cần PNG từng prefix ở đúng font/render context, seed và thời điểm của Receipt. Loại Receipt Scans. |

**Chromatic** · SOURCE. Factory có Red X/Blue X 0,006/−0,010, Star length 20,8 và intensity 0,05, Motion length 4,33 và opacity bên trong 0,08. Thử riêng bộ thông số quan sát tại 0:00.9 là 0,023/−0,038, 79,1 và 0,18, 19,19 và 0,25. Đây là một phần thông số, không phải snapshot đầy đủ. Trên Raster có 15.972/16.157 pixel đổi giữa hai graph, không có cơ sở thay factory. Giữ outer Lighten của Motion riêng với InternalBlend.

**Faded** · APPEARANCE_ONLY. Hai PNG lịch sử trong [manifest](../../qa/v8/prism-manifest.json) có hash đối chiếu, thiếu state cùng lần export. Loại y từ 130 trở xuống, giữ nguyên watermark trong file. Trên 13.910 pixel, MAE từng kênh R/G/B 27,93/30,64/24,61, trung bình 27,7281, SSIM Y 0,47194 theo ô 8×8 đầy đủ. Cả hai ảnh đục trong ROI. Trọng tâm năng lượng biên từ (52.53, 64.77) ở hãng sang (54.42, 68.22) ở Raster, không suy ra phép dịch cứng. Sai phân bậc hai ngang tuyệt đối 49,53 so với 13,89. Tách Gaussian → Dust Screen → Custom 18 màu Perceptual → Specks Screen. Hai material thủ tục dùng legacy9, vì vậy cần tách bật sampler mới khỏi đổi Fit/Zoom.

**Receipt** · Motion Blur → Text → Scratches Overlay → Dust Screen → Custom hai màu Luma → Paper Scan → Blur/Sharp → Paper Cutout → Curves. Lấy Chrome offline làm chuẩn hồi quy Text vì glyph Canvas có thể phụ thuộc môi trường. Không thể dùng Node làm chứng cứ native. Không xác nhận được tầng đầu tiên sai native của cả ba preset.

VERIFIED · 52 ca ban đầu và 10 biến thể bổ sung khi hồi quy, tổng 62/62 PNG giữ nguyên RGBA giữa hai bản Raster. Ở Receipt, tắt lần lượt Motion, Text, Scratches, Dust, Dither, Paper Scan, Blur/Sharp, Cutout và Curves làm đổi 5415, 55, 177, 1575, 11853, 1011, 11477, 0 và 1097 pixel trên toàn ảnh. Cutout trung tính với ảnh và state này. Các vùng tác động giao nhau.

![Đối chứng Faded cũ, giữ watermark](../prism8-effectapp%20%286%29.png)

Hai file Faded (6) và (7) có cùng SHA `40e426b8…`, chỉ tính một ảnh phân biệt. RMS dải tần 0,25–0,5 chu kỳ/px theo x/y trên Y, trừ trung bình và dùng cửa sổ Hann 32 px, là 24,11/24,28 ở ảnh đối chứng và 8,37/13,53 ở Raster. Vân hạt li ti trên các sọc đen ở bản hãng chuyển thành vùng phẳng và ô lớn hơn trong Raster.

| Thử trên Faded, độc lập với factory | MAE RGB | SSIM Y | Kết luận giới hạn ở ROI |
|---|---|---|---|
| Tắt Mix 1 / Mix 2 | 29,1637 / 30,1116 | 0,4633 / 0,4676 | Hai lớp đều có ảnh hưởng |
| InternalBlend Normal ở Mix 1 / Mix 2 | 147,9705 / 27,9732 | 0,0187 / 0,4720 | Thay Screen làm mất nền rõ nhất ở lớp đầu |
| Chỉ đổi Fit lớp 1 hoặc Zoom lớp 2 ở legacy | 27,7281 | 0,4719 | Không đổi pixel |
| Chỉ chuyển sampler lớp 1 / lớp 2 | 27,7066 / 27,7673 | 0,4667 / 0,4712 | Không chứng minh được cải thiện texture |
| Chỉ thay Specks bằng Dust lớp 2 | 27,0962 | 0,4618 | Lỗi màu giảm nhưng cấu trúc kém hơn |
| Tắt Dither | 29,9542 | 0,4789 | RMS tần cao còn 3,64/8,25 |

Không có seed, ảnh trung gian và asset cùng trạng thái để xác nhận sai ở lớp nào. Không thay material hoặc blend để hạ MAE.

## 5 · Hiệu năng

`app/src/blur.js` giữ thứ tự cộng theo kênh của ba lượt Gaussian, dùng tổng Float64 trên hàng liên tiếp cho trục dọc rồi ghi Float32 như cũ. `motionSamples` chuẩn bị cột và hàng phân số, trọng số 17 tap, bỏ phép lấy mẫu gần nhất không dùng. `motionComposite` dùng chung mask và blend với đường cũ. Star Glow tái sử dụng cột đã làm tròn theo từng x và tap, giới hạn bảng 16 MiB. `spatial.js/glass` bỏ clamp chỉ khi khẩu độ nằm hẳn trong vùng đục, giữ số mẫu, thứ tự nội suy và đường biên cũ.

[Baseline](../../.private/r104/before-bench.json) · [bản mới](../../.private/r104/after-bench.json) · [thử nghiệm trung gian](../../.private/r104/trial-bench.json). Worker Chrome đơn, ảnh ramp/checker có alpha 255. ID 68/71 lấy từ Receipt, 23 từ Chromatic, 42 từ Add và 72 từ Faded. Cố định outer opacity 0,86 để chạy cả compositor. Mỗi cặp kích thước/operator bỏ một lượt khởi động rồi lấy 5 mẫu. Đơn vị ms, p50/p95 theo nearest rank, trước → sau. Với 5 mẫu p95 là số lớn nhất, không ước lượng chắc chắn đuôi dài. Cold là render với PrefixCache mới, warm là cache hit cùng graph và buffer. Không tính decode hoặc encode vào cold. Peak là tổng RSS cây Chrome lấy mẫu 500 ms, có thể đếm chung trang nhớ và bỏ sót đỉnh ngắn. Alloc+copy đo riêng một slice RGBA, không đại diện toàn bộ cấp phát nội bộ.

| px | ID | cold | warm | operator | peak RSS MiB |
|---|---|---|---|---|---|
| 1024 | 68 | 399/862 → 195.6/242.7 | 0.1/0.1 → 0/0.1 | 357.7/819.2 → 154.3/201.2 | 1048 → 1066 |
| 1024 | 71 | 295.7/313.7 → 154.3/180.4 | 0.1/0.1 → 0/0.1 | 253.4/272 → 113.1/137.9 | 1139 → 1119 |
| 1024 | 23 | 508.3/601.2 → 483.3/539.8 | 0/0.2 → 0/0.1 | 465.3/559.2 → 440.3/497.5 | 1103 → 1107 |
| 1024 | 42 | 288.3/337.4 → 273.6/283 | 0/0.1 → 0/0.1 | 245.5/295.9 → 232.6/241.8 | 1109 → 1115 |
| 1024 | 72 | 206.9/224.6 → 156.8/178.8 | 0.1/0.1 → 0.1/0.2 | 165.3/185.3 → 117.1/136.9 | 1185 → 1167 |
| 2048 | 68 | 1539.3/1549.4 → 845.3/1021.5 | 0.1/0.1 → 0.1/0.1 | 1375.9/1393 → 687.2/862.1 | 1295 → 1332 |
| 2048 | 71 | 1515.9/1552.2 → 615.3/667.4 | 0.1/0.1 → 0/0.1 | 1355.5/1390.8 → 455.4/503.4 | 1385 → 1568 |
| 2048 | 23 | 1443.6/1510.9 → 1409.2/1443.1 | 0.1/0.1 → 0/0 | 1279.6/1349.4 → 1245.6/1280.7 | 1142 → 1191 |
| 2048 | 42 | 1091.5/1354.7 → 969.5/1137.3 | 0/0.1 → 0/0.1 | 932.6/1200 → 810/981.6 | 1125 → 1125 |
| 2048 | 72 | 997.4/1075 → 607.3/640.3 | 0/0.1 → 0.1/0.1 | 840.3/912.3 → 444.1/480.7 | 1347 → 1325 |
| 4096 | 68 | 6051/6099.7 → 3230.3/3985.2 | 0/0.1 → 0/0.1 | 5420.3/5480.6 → 2605/3367 | 1482 → 1428 |
| 4096 | 71 | 6404.4/7087.5 → 2530.7/3076 | 0.1/0.1 → 0/0.2 | 5761/6448.4 → 1891.8/2167.6 | 1995 → 2079 |
| 4096 | 23 | 5767/5978.9 → 5639.7/5663.6 | 0.1/0.1 → 0/0.1 | 5120.4/5336.7 → 4989.9/5019.2 | 1681 → 1731 |
| 4096 | 42 | 4547.2/4737.2 → 4062/4144.1 | 0/0 → 0.1/0.2 | 3934/4113.3 → 3443.6/3524.6 | 1472 → 1466 |
| 4096 | 72 | 4074.3/4696.8 → 2097/2300.7 | 0/0.1 → 0.1/0.1 | 3464.1/4070.3 → 1467.3/1681.9 | 1826 → 1873 |

| px | ID | decode | composite | alloc+copy | encode |
|---|---|---|---|---|---|
| 1024 | 68 | 17.4/21.4 → 17.4/18.1 | 40.9/41.4 → 40.9/41.3 | 0.3/0.3 → 0.3/0.3 | 43/48.2 → 42.2/43 |
| 1024 | 71 | 17.5/18.2 → 18.1/18.6 | 41/42 → 41.2/41.9 | 0.3/0.3 → 0.2/0.5 | 45/47.4 → 45.4/47.8 |
| 1024 | 23 | 17.4/21.8 → 17.5/18 | 41.3/41.9 → 41.7/42 | 0.2/0.3 → 0.3/0.3 | 41.8/44.7 → 39/45.8 |
| 1024 | 42 | 17.4/21.5 → 17.4/18.3 | 40.3/41.5 → 40/42.2 | 0.3/0.3 → 0.3/0.3 | 53.9/59.1 → 56.3/64.7 |
| 1024 | 72 | 17.3/17.5 → 17.1/17.4 | 39/41.1 → 40.4/41.2 | 0.2/0.3 → 0.2/0.2 | 56/57.6 → 56.5/57.8 |
| 2048 | 68 | 77.2/83.1 → 75.6/82.4 | 157.6/159.1 → 156.7/158.7 | 0.9/1.4 → 0.8/0.9 | 144.6/154.8 → 146.2/152.7 |
| 2048 | 71 | 80.2/82.9 → 80.1/80.6 | 159.5/161.1 → 158.2/160.4 | 0.9/1 → 0.9/2.4 | 158.1/159.1 → 157.6/161 |
| 2048 | 23 | 77.9/82.1 → 75.7/85.4 | 159.2/160.6 → 159.4/161.2 | 0.8/1.1 → 0.9/1 | 145.1/154.1 → 152.3/153.8 |
| 2048 | 42 | 75.9/83.4 → 76.5/82.2 | 155.8/157.5 → 156.4/160.8 | 0.8/0.8 → 0.9/0.9 | 203.6/212.7 → 204.5/216.3 |
| 2048 | 72 | 79.9/81.3 → 81.4/84.1 | 158.1/159.5 → 156.9/159.2 | 0.8/0.9 → 0.9/1.3 | 197.2/198 → 197.5/201.5 |
| 4096 | 68 | 246.7/252.2 → 262.4/267.8 | 612.6/618.9 → 611.5/620.8 | 2.8/2.9 → 3.1/3.7 | 510.4/540.2 → 508.8/539.5 |
| 4096 | 71 | 256.6/260.7 → 252.1/267.5 | 631.1/636 → 632.3/898.9 | 3.1/3.2 → 3.1/3.3 | 544.8/572.5 → 545/572.3 |
| 4096 | 23 | 265.1/273.1 → 261.5/277.3 | 631.8/638.5 → 632.6/651.3 | 3/3 → 3.2/4.5 | 513.1/538.1 → 517.7/548.4 |
| 4096 | 42 | 263.5/270.1 → 263.5/272.6 | 603.2/615.2 → 609.4/622.4 | 3/3.1 → 3/3.6 | 893.6/924.2 → 895.6/915.1 |
| 4096 | 72 | 260.3/279.1 → 253.9/261.7 | 607.3/615 → 608.8/612.1 | 3.3/3.4 → 3.6/4.8 | 731.5/759.5 → 732.3/757.2 |

VERIFIED · 75 cặp cùng SHA nguồn, graph và SHA decoded RGBA. Cột warm bằng 0 là dưới độ phân giải của timer. 4K Blur/Sharp có peak RSS tăng 84 MiB, Gaussian tăng 47 MiB. Với Star Glow chênh lệch trung vị cold 4K chỉ 127 ms, chưa đủ khẳng định mức tăng ổn định trên mọi máy hoặc cấu hình max.

**Kiểm tra đuôi chậm Motion Blur** · 4K p95 từng lên 9412 ms khi chỉ chuẩn bị tọa độ. Tách vòng lấy mẫu còn 6816 ms. Ở loạt kiểm 10 mẫu khác vẫn thấy 6922 ms, cao hơn 6123 ms ban đầu. Bản cuối tính trực tiếp bốn lân cận theo đúng thứ tự và bỏ phần có trọng số 0, không giảm 17 tap. [10 lượt trước](../../.private/r104/before-repeat-bench.json) và [10 lượt sau](../../.private/r104/after-repeat-bench.json) cùng input, graph và RGBA cho p50/p95 cold 5872,2/6122,9 → 3277,8/4028,5 ms. Không suy nguyên nhân dao động từ thời gian đơn lẻ.


[Transfer](../../.private/r104/transfer.json) đo riêng vòng đi về bằng transferable buffer, cùng đồng hồ trang, 30 nhóm × 32 lượt sau khởi động. p50/p95 lần lượt 0,016/0,019 ms (3 MiB), 0,013/0,019 (12 MiB), 0,438/0,481 (48 MiB). Không dùng thời gian một chiều cũ vì timeOrigin giữa hai context cho cả số âm. Không cộng RTT vào thời gian export. [200 ca bổ sung](../../.private/r104/perf-diff.json) kiểm alpha, mask, hướng, phân số, kích thước 1×1 đến 257×193, so baseline với RGBA raw và PNG giải mã.

## 6 · Hồi quy và tái lập

[Ma trận theo từng ID và slot](../../.private/r104/legacy.json) trên prism8 107×151, hold101 59×79 và lab101 256×192. 77 Add + 144 preset + Original riêng trên mỗi ảnh. VERIFIED 666 lần mở graph baseline qua pack/unpack giữ SHA RGBA. 666 graph tạo mới cũng giữ ảnh trên ba fixture này. Các đường Teal and Peach Match, Original và BridglandDamnman đều đã kiểm riêng. Đây là nonregression của Raster, không so với thuật toán hãng.

| Consumer | Preset có dùng | Instance / bật | So với baseline trên 3 fixture |
|---|---|---|---|
| Dither | 16 | 17 / 16 | không đổi |
| Layer Mix | 41 | 66 / 63 | không đổi |
| Motion Blur | 16 | 18 / 18 | không đổi |
| Star Glow | 8 | 8 / 8 | không đổi |
| Crystal Prism | 2 | 2 / 2 | không đổi |
| Gaussian Blur | 49 | 66 / 63 | không đổi |
| Blur/Sharp | 24 | 30 / 29 | không đổi |
| Halation | 7 | 7 / 7 | không đổi |
| Bloom | 15 | 15 / 15 | không đổi |
| Texture Blur | 14 | 14 / 12 | không đổi |
| RGB Shift | 9 | 10 / 10 | không đổi |
| Curves | 72 | 112 / 103 | không đổi |

Các nhóm chồng lặp, đếm theo layer trực tiếp trong 144 preset. Không cộng riêng Original vào số instance. Các ca kích hoạt thay đổi có chủ đích nằm ở bảng diff của mục 2. `qa/v101/lock.json` cập nhật SHA năm file source, catalog có marker mới và frozenAt để QA nhận đúng build. Không thay golden ảnh. Các hash snapshot baseline được kiểm trước render.

[Log kiểm tra](../../.private/r104/regress.log) · [unit](../../.private/r104/unit.log) · [offline](../../.private/r104/offline.log) · [Reset](../../.private/r104/reopen.log) · [watchdog](../../.private/r104/watch.log) · [QA](../../.private/r104/qa.log).

VERIFIED 156/156 unit, build, browser E2E và HTML không mạng. Đã so PNG tải xuống 720×1200, kiểm A/B/A, nested edits, crop, Undo, mask, relink, reload, batch, JPEG, bố cục hẹp. Offline mở bản cũ, Reset, Undo, lưu bản mới và mở lại với 7 ca, gồm Dither v2 và Layer Mix chưa đánh dấu. Đã kiểm invalidation khi thay scan và prefix cache, timeout, retry và Force stop giữ file đầu, bỏ qua 4 phản hồi cũ. 792 phép đo Crystal trước/sau trùng cả file JSON.

**Catalog** · [CORE theo ID](../../.private/r104/proof/core.json). 221 ID × 3 fixture offset/orbital/atlas3, 663 full preview trùng PNG giải mã. 221 ID trên chart và poster holdout qua PNG và A/B/A. 894 field có phản ứng trong probe và 0 bất ổn lặp. Hai PNG chart Shift/Abstract Comics chỉ APPEARANCE_ONLY. Báo cáo lịch sử 220 ID của round3 loại original riêng. Dùng core.json cho 221 ID. Không có PNG native cùng trạng thái đủ để chốt 3 preset hoặc Crystal Prism.

**Trình duyệt** · [field](../../.private/r104/proof/active6.json) và [option](../../.private/r104/proof/options6.json). 894 field gồm 825 LOCAL_PASS, 4 PREVIEW_ONLY, 5 MIGRATION_ONLY, 60 NODE_DIFFERENCE. 328 option gồm 302 LOCAL_PASS, 2 MIGRATION_ONLY, 24 NODE_DIFFERENCE. 889 + 326 PNG qua assertion tương ứng. Khác biệt Chrome và Node nằm ở ASCII, Scatter, Text, Blob Tracker. Đã đối chiếu theo ID/key/value với bằng chứng cũ cùng Chrome và SHA field6 trong `.private/r103/proof/ci-cb9581f969/`. Không chạy CI mới. Không có khác biệt Node mới. Trong UI, 9 field và 6 option không tạo thay đổi nhìn thấy trên field6, gồm Density của Scatter, một số hệ số mực, đường nối, Custom và Chroma. Danh sách chính xác ở [dom.json](../../.private/r104/dom.json), giữ INCONCLUSIVE dù probe dùng fixture khác có phản ứng.

Chỉ 2 thao tác đổi hash PNG so với lần cũ, đều ở Dither Custom với giá trị #28fc14. So với graph gán tường minh từng màu từ staticPalette cho RGBA trùng byte, graph v2 khớp dữ liệu cũ. Không đổi alpha.

| field6 96×64 | v2 | v3 | Pixel thay đổi |
|---|---|---|---|
| Dark | ![Dark cũ](../../.private/r104/Dark-before.png) | ![Dark mới](../../.private/r104/Dark-after.png) | 5396 |
| Light | ![Light cũ](../../.private/r104/Light-before.png) | ![Light mới](../../.private/r104/Light-after.png) | 3572 |

**Build** · SHA-256 Raster.html `c99104766278f457c63a844950ade67a6f66d8ef4f5e61aba2ce18b95bfcc563`. `tests/artwork.js` giữ hash của Echo-v6 và Shift-v6. Bản ghi CORE được tạo với commit engine nêu đầu bài. Commit tiếp theo chỉ chứa tài liệu, tra bằng `git log -1 -- DOTAudit/2312/Raster-104-engine.md`.

### Chạy lại tuần tự

Chạy tại root trên checkout riêng đã có dependencies, dùng thư mục bằng chứng mới để không ghi đè lần trước. Cần Chrome và Node 24. Các file trong `.private` chỉ ở máy kiểm, không đóng gói. Thiếu `.private/r103/outcome.json` sẽ không có ca frame-subset. Thiếu PNG DOTAudit hoặc manifest QA riêng chỉ chặn tham chiếu tương ứng. Scripts có đuôi 104 dùng bản baseline trích từ Git local.

```sh
mkdir -p .private/r104/old
git archive cb9581f app/src Raster.html qa/v101/lock.json | tar -xf - -C .private/r104/old
npm run build
npm test
npm run e2e
npm run offline
node tests/reopen101.js
node tests/watch101.js
RASTER_RUN=scan-new104 node tests/scan7.js
node tests/engine104/scatter.js
node tests/engine104/compare.js
node tests/engine104/glass.js
node tests/engine104/presets.js before
node tests/engine104/presets.js after
node tests/engine104/perf-diff.js >.private/r104/perf-diff.json
node tests/engine104/legacy.js >.private/r104/legacy.json
node tests/engine104/bench.js before
node tests/engine104/bench.js after
node tests/engine104/compare-bench.js
SAMPLES=10 node tests/engine104/bench.js before --motion-repeat
SAMPLES=10 node tests/engine104/bench.js after --motion-repeat
node tests/engine104/transfer.js
export RASTER_RUN=engine104-new RASTER_PARALLEL=0
npm run qa
node scripts/core101.js
node tests/artwork.js
node tests/active6.js --options
node tests/active6.js
node scripts/round3.js
```
