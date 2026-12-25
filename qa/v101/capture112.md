# CAP112 · Quyết định về Noise sau CAP111

**Giữ nguyên registry.** HEAD cde4ce0. Không promote v3. Fresh Add, Reset và 39 instance chuẩn đang bật giữ đường không marker. Echo tiếp tục v2. Không đổi thuật toán, hệ số, sampler, project hay recipe. Bản HTML offline có sửa slider Size.

## Coverage và điều kiện

40/42 slot Noise bật trong 39 preset, tính riêng từng instance. 22 dùng Size 0,5 và 15 dùng giá trị ngoài bước 0,5. Mở lại Chrome QA Free bằng Playwright và kiểm lại 9 PNG [CAP111](capture111.md). Thêm đúng 7 PNG chart 512² và một PNG ảnh thật. Mỗi lần có file mới, SHA-256, decode, trạng thái trước/sau và cùng một layer Normal 100% không mask, crop full, Speed 0. Native seed và frame không hiển thị. Không gán seed 27 của Raster cho native.

E là Noise solo theo Echo, Amount 1,25, Size 0,5, Chroma 0,46, Floor 0, Shadows 1, Mids 0,5, Highlights 0,8. Mỗi dòng chỉ đổi một field của E. Số slot là số trùng giá trị field, không đồng nghĩa trùng cả state. Các ô đo RMS luma / RMS R−G / tương quan ngang lag 1 chưa trừ trung bình trên residual của 16 bậc xám y=80–175. Ngưỡng cũ xác định trước capture là sai số tuyệt đối lần lượt dưới 0,8 / 0,5 / 0,1. Đo riêng patch màu y=176–303, từng bậc và lag 1–2 cả hai trục trong JSON. Không tính watermark.

| Field | Slot | Native | v3 khóa từ CAP111 | Trong ngưỡng xám |
|---|---:|---|---|---|
| Amount 3 | 2 | 38,37 / 29,75 / 0,07 | 21,22 / 15,66 / 0,05 | Không |
| Size 0,68 | 2 | 5,14 / 5,23 / 0,16 | 5,07 / 4,80 / 0,20 | Có |
| Size 3 | 1 | 4,96 / 5,03 / 0,88 | 4,37 / 4,87 / 0,86 | Có |
| Chroma 1 | 7 | 5,83 / 10,30 / 0,09 | 5,54 / 10,39 / 0,03 | Có |
| Floor 0,11 | 4 | 16,57 / 11,94 / 0,16 | 6,46 / 4,78 / 0,05 | Không |
| Shadows 0 | 5 | 6,13 / 4,50 / 0,04 | 6,03 / 4,46 / 0,05 | Có |
| Highlights 0,31 | 2 | 6,06 / 4,46 / 0,05 | 5,81 / 4,31 / 0,05 | Có |

## Những điểm chặn rollout

- **VERIFIED · Floor**. Cả ba đường trong tone.js bỏ qua pixel dưới Floor. V3 còn đưa gain tại đen về 0. Trên ô đen khi Floor từ 0 lên 0,11, native tăng từ 0 lên 32,03 RMS và nâng luma trung bình 21,5. Raster vẫn bằng 0. Patch màu đạt 16,23 / 15,21 so với 6,11 / 5,76. Y2K Blue, A Kind of Blue, Marathon và Modulation Dither dùng 0,11. Tổng cộng 36/40 slot trong 35 preset có Floor dương. Chưa đủ mẫu cho hàm đáp ứng, nhất là 0,02 ở 14 slot.
- **VERIFIED · Amount**. Ngoại suy theo lũy thừa 1,36 từ hai mức thấp thiếu biên độ ở 3. Native lệch trung bình −6,73 trên xám, v3 −0,09. Hạt màu trên native mạnh hơn nhiều ở vùng trung gian. Night Vision và Printed Ink dùng 3. Có 7 slot từ 2 trở lên. Cần đo thêm đường chuyển ở 1,7–2,2 và tổ hợp với Floor, không nhân hệ số chung để bù.
- **Giới hạn**. Size 3 đạt ngưỡng xám nhưng trên màu RMS Y 4,20 so với 5,06. Ở Chroma 1, lag1 ngang 0,03 thay vì 0,09. Chưa đo tất cả tổ hợp của catalog. Không gán nhãn sai cho mọi preset cùng dùng một field.

## Hai kích thước nguồn, cùng kích thước xuất

D cũ lấy nguồn 736×920 xuất 576×720. Lượt mới thu chính nguồn gốc bằng bilinear tâm pixel về 576×720 trước khi nhập rồi xuất 1:1. Dùng A cũ và input đã thu làm base tương ứng. Không nhập lại PNG có watermark. Tính trên x=[0,576), y=[0,572). Ảnh mới có đủ readback, ảnh D cũ dùng state đã ghi của người dùng.

- PNG native trực tiếp so với D, 985.747/988.416 giá trị kênh RGB trùng, MAE 0,00276, max 2. Trừ base riêng, 988.250 kênh trùng, max 1, cosine 0,999996. Cả hai RMS Y / R−G đều 4,57 / 3,45.
- V3 trực tiếp 4,36 / 3,37. Render lớn rồi thu được 2,97 / 2,32, cosine giữa hai residual −0,005. V2 trực tiếp 4,58 / 3,49. Nhìn 1:1, hai native giữ hạt trên nền xanh đậm và áo. V3 full rồi thu làm nền mịn rõ hơn, vùng chuyển sáng ở sàn mất hạt. V2 trực tiếp gần hơn tại E.
- **Suy luận**. Kết quả phù hợp với sinh hạt trên lưới xuất sau resize trong ca Free đã đo. Chưa loại trừ một cách lấy mẫu tương đương. Không suy ra thứ tự pipeline của mọi mode. Không đổi export full-res của Raster. Không có kết luận pixel-exact với native.

## Hiệu năng và hồi quy

Chrome 159.0.8154.113 offline, một worker mỗi lần, một ảnh Echo gốc phóng lên 1536×2048 làm tải thử. Cold gồm khởi động worker, decode và render đầu. Các cột sau là trung vị 5 lượt sau warm-up, đơn vị ms. Dùng 5 giá trị Amount gần E, profile xác nhận CPU cache miss ở mỗi lần sửa và hit khi lặp. Xuất cùng E, gồm trả Blob, chưa tính ghi đĩa. Đã giải mã hai đường PNG cuối mỗi revision và so RGBA với preview full.

| Bản | Cold | Draft 512×683 | Full sau chỉnh | Full hit | PNG dùng buffer | PNG tính lại |
|---|---:|---:|---:|---:|---:|---:|
| Chuẩn | 336,9 | 7,1 | 60,6 | 0,9 | 366,0 | 464,7 |
| v2 | 328,2 | 11,5 | 92,7 | 1,3 | 369,8 | 467,5 |
| v3 | 364,1 | 16,5 | 139,7 | 1,1 | 381,5 | 526,6 |

V3 cần lọc nhiều trường hạt, full sau chỉnh chậm hơn v2 khoảng 51% ở E. Không đổi chất lượng để tăng tốc. Số đo worker không bao gồm thời gian vẽ giao diện. Không benchmark mọi Size.

**Slider**. Với 0,68 và 1,49, thanh kéo cũ hiển thị 0,5 và 1,5 dù graph và ô số chính xác. Native đọc cả range và number 0,5–3 bước 0,01. main.js chỉ đổi panelControl của Noise. Nếu giá trị đã lưu >3, panel mở lại miền tới 12. Khi đưa giá trị về ≤3, panel theo miền chuẩn, Undo khôi phục miền mở rộng. Spec lưu trữ giữ nguyên. Mở, lưu, chỉnh phím mũi tên, Undo và so PNG ở các ca đại diện 0,68 / 1,49 / 3 / 9,5 / 12. Test thêm marker cũ, v2, v3 và giá trị 3,01.

## Tái lập

~~~sh
node scripts/capture/study111.js sweep check
node scripts/capture/study111.js photo check
node scripts/capture/measure112.js
node scripts/capture/measure111.js
node --test --test-concurrency=1 tests/{capture108,capture110,noise111,white107,echo105}.test.js
npm run build
node tests/noise112-browser.js
node tests/noise112-perf.js
~~~

Các lệnh đo và check cần bộ private, không xuất thêm trên hãng. Manifest ở .private/capture/noise111-{sweep,photo}/. Kết quả trong .private/cap112/55632a8dd74fa9d7/results.json, perf.json, visual.html và before-slider.json, after-slider.json. Hình đối chiếu chỉ dùng QA. Không dựng lại Linux, không chạy CI hoặc audit toàn catalog.

**Kết quả**. 29/29 test chọn lọc, build, E2E web và HTML offline qua. Năm project Size giữ graph khi lưu và PNG khớp engine. Replay CAP111 khớp toàn bộ báo cáo cũ sau khi loại trường hash mã đo đã thay đổi. Echo giữ MAE 7,8075056. Build SHA-256 45f6601fbefd9f66df107f1397f3ad13aef3f936763a85acf96ac146d905d5c0. Các reference tiếp tục nằm ngoài Git.
