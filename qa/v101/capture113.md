# CAP113 · Noise, Floor và Amount cao

**Quyết định giữ v4 thử nghiệm.** Baseline local main `3ad06c1`. V4 đọc được qua `operatorVersion: 4` trong registry 76. Add, Reset, factory, Echo v2, graph cũ và UI giữ nguyên. Không phát hành. Mọi PNG đối chứng và ảnh người dùng ở ngoài Git.

## Bằng chứng

- Playwright, Chrome QA Free, 8 PNG mới gồm 6 chart và 2 ảnh thật. Runner xác minh tải mới, SHA, kích thước, trạng thái trước/sau, từng control, một layer solo Normal 100%, crop full, không mask, Speed 0. Seed và frame native không rõ. Hai ca ảnh thật dùng hai bộ tham số chưa dùng khi xây v4 trên cùng ảnh White107 đã dùng ở CAP112. Đã khóa v4 theo chart trước khi đo hai ca này.
- Tái dùng 18 Noise cũ, gồm 8 chart CAP111, 7 chart và 1 ảnh CAP112, Echo105 #11 và White107 D. Hai ca lịch sử dùng base riêng và thông số đã ghi, thiếu readback trực tiếp. Tổng 26 PNG Noise, 28 đường so vì hai ảnh cũ có thêm đường full rồi resize. Đo xám y=[80,176), màu y=[176,304) ở 512², chia đôi tọa độ ở 256². Ảnh thật lấy y=[0,572), rộng 576 hoặc 540. Không đo watermark.
- E theo [CAP112](capture112.md). Ba ca Floor mới thực tế dùng Amount 3 do thừa kế ca high đầu danh sách CAP112. Đã kiểm readback và ghép với high Floor 0. Hai ca Amount và tổ hợp 1,91/0,02 ghép với E. Tổ hợp chart chỉ lấy hai giá trị từ Thermal Camera. Ca ảnh thật dùng đủ setting Noise của từng preset, chưa kiểm full stack.

## Hai nguyên nhân đã cô lập trên chart

1. V3 cộng nhiễu theo byte với gain lũy thừa của Amount. Trên PNG native E và Amount 3, dùng cùng tọa độ và bỏ kênh clip khi fit, r trên xám là 0,97957 ở miền byte và 0,99905 ở miền lũy thừa 2,2. Với gain theo tỉ số của `2^Amount − 1`, độ dốc đo được là 0,99812 trên 109.811 mẫu. Dự báo kênh đích kể cả clip trên 129.024 mẫu có MAE 6,69 → 1,30. Đây là dự báo **native từ native** để kiểm mô hình.
2. V3 dùng Floor làm ngưỡng bỏ qua pixel. Ở Amount 3 Floor 0,02, ô đen có RMS Y native 30,90, v3 bằng 0 và v4 đạt 31,19. Trên xám không mất thông tin ở ảnh mốc, mô hình với `u=(byte/255)^2.2`, `q=u(1−u)`, `q+min(Floor,0.25)·(1−4q)` dự báo ca này với MAE 0,344 và r chưa clip 0,99994. Điểm chuyển 0,25 là giả thuyết, chỉ có mẫu trên ở 0,30.

Trong `app/src/tone.js`, v4 giữ trường hạt, seed, sigma, kernel và cách trộn của v3. Thay đổi đáp ứng từng mẫu trước khi cắt và mã hóa. Hiệu chỉnh phân bố biên bằng đa thức bậc ba theo moment bậc bốn chuẩn hóa đo trên xám ở Size 0,5 (mono 1,99 và Chroma 1 khoảng 2,59). Giảm dần hiệu chỉnh ở Size lớn là xấp xỉ. Lag sau chuyển đổi có thể khác. Đây là mô hình thực nghiệm, chưa chứng minh công thức hãng.

## Kết quả

Mỗi ô là RMS Y / RMS R−G / trung bình Y của residual so với base, đơn vị byte. Seed Raster 27 trên chart và 17 trên hai ca validation.

| Ca | Native | v3 | v4 |
|---|---|---|---|
| 1,70 / 0 | 10,78 / 7,99 / −0,59 | 9,83 / 7,27 / −0,05 | 10,82 / 8,12 / −0,75 |
| 2,17 / 0 | 17,76 / 13,50 / −1,75 | 13,70 / 10,12 / −0,03 | 17,87 / 13,76 / −2,01 |
| 3 / 0 | 38,37 / 29,75 / −6,73 | 21,22 / 15,66 / −0,09 | 38,80 / 29,95 / −7,30 |
| 3 / 0,02 | 41,43 / 31,73 / −4,89 | 21,22 / 15,66 / −0,09 | 41,89 / 32,01 / −5,44 |
| 3 / 0,07 | 47,69 / 35,85 / −2,46 | 21,17 / 15,62 / −0,09 | 48,19 / 36,35 / −3,00 |
| 3 / 0,30 | 64,98 / 47,20 / 3,15 | 19,81 / 14,60 / −0,07 | 65,68 / 48,24 / 2,52 |
| 1,25 / 0,11 | 16,57 / 11,94 / 0,68 | 6,46 / 4,78 / −0,01 | 16,74 / 12,15 / 0,61 |
| 1,91 / 0,02 | 17,03 / 12,62 / −0,61 | 11,52 / 8,51 / −0,02 | 17,15 / 12,86 / −0,79 |
| Thermal Camera solo | 15,26 / 24,02 / −1,43 | 6,03 / 9,55 / −0,01 | 14,70 / 23,76 / −1,30 |
| Vintage Print solo | 35,10 / 19,84 / 8,29 | 3,91 / 2,20 / 0,01 | 35,04 / 20,41 / 8,31 |

- Ngưỡng xám cũ yêu cầu sai số Y <0,8, R−G <0,5 và lag1 ngang chưa trừ trung bình <0,1. V3 đạt 13/21, v4 đạt 20/21. Ca 3/0,07 sát giới hạn với sai số R−G 0,4949. Ca 3/0,30 có sai số 1,0374, vượt ngưỡng 0,5. Không dùng tỷ lệ này để suy ra độ giống.
- Tại 3/0, residual RGB trên xám có p05/p95 native và v4 cùng −85/+47, v3 −39/+39. Tỷ lệ kênh ở 0/255 là 16,13%/9,40% native và 16,24%/9,30% v4. Trên ô màu, R−G v4 33,90 so với 35,03. Ở 3/0,02 là 34,85 so với 35,91. Ảnh thật cho thấy hạt đã trở lại trên nền tối và quần, v3 để mảng nền trơn rõ ở ca Vintage.
- Thử 5 seed 5/17/27/41/89, R−G xám 3/0,30 vẫn 48,24–48,62 so với 47,20, R−G Vintage 20,33–20,41 so với 19,84. Cần tách đáp ứng Chroma và phân bố gần clip, đặc biệt ở Floor 0,25–0,30 và tổ hợp Size lớn. Có 14/40 slot bật dùng 0,02, Kitsch và Radiant dùng 0,30, MSX ASCII 0,29. Không gán sai số của một ca solo cho cả preset.
- White107 E ở 576×720 có RMS Y native 4,57, v4 trực tiếp 4,54, render 736×920 rồi thu 3,11. Echo solo tương ứng 6,64 / 6,58 / 4,50. Đo Noise trên lưới kích thước đích, giữ riêng phép thử resize sau render. Raster xuất theo crop ở kích thước gốc, chưa có bằng chứng để thay đổi pipeline hoặc đồng nhất proxy với Free.

## Tốc độ và kiểm lại

Một worker Chrome 159 offline, ảnh 1536×2048, cùng E, trung vị 5 lượt sau warm-up. Đường nhanh 3 tap giữ thứ tự và làm tròn Float32. V4 trước → sau tối ưu full 189,2 → 130,3 ms, draft 22,4 → 15,2 ms. RGBA trùng 76/76 ca nhỏ và ảnh benchmark. Bản cuối v3/v4 lần lượt full 134,1/130,3 ms, PNG tính lại 511,2/510,0 ms, PNG dùng buffer 367,2/367,9 ms. Mặc định hiện tại full 60,1 ms, v2 90,4 ms. Vẫn còn chi phí đáng kể nếu thay mặc định. Không hạ chất lượng xuất.

- Chạy tuần tự `node scripts/capture/measure111.js`, `node scripts/capture/measure112.js`, `node scripts/capture/measure113.js` với kho riêng hiện có. Hai báo cáo cũ trùng khi loại digest engine và protocol. Bản mới tại `.private/cap113/e8fab21e1b48fe3b/results.json`, gồm hash, graph, 32 ô, hai miền fit theo thứ tự 1 và 2,2, seed probe, 112 PNG đã giải mã. `.private/cap113/visual.html` là bảng ảnh riêng. Manifest nằm dưới `.private/capture/noise111-*/`.
- `npm run build`, `node tests/noise112-perf.js --cap113`, `node tests/noise112-browser.js --cap113`, `npm run e2e`, `npm run offline` qua. Ba project v4 Size 0,5/0,68/3 xuất đúng RGBA. So 39 graph có Noise và ba look Teal trên ba fixture với HEAD cũ, 126/126 không đổi sau lưu/mở. Echo full đã duyệt giữ hash và MAE 7,8075.
- Kiểm local bằng `node --test --test-concurrency=1 tests/{capture108,capture110,noise111,noise113,white107,echo105,graph}.test.js`. Không chạy Linux, CI hay quét render toàn catalog.
