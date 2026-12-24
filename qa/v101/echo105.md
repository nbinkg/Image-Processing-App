# Echo · hiệu chỉnh theo đối chứng của người dùng

Baseline `160fc12d303fdc2945898675ddade6979ded8c6e`. Thay đổi local, chưa commit. Build Raster.html SHA-256 `e539185387fae9ba74a517efa620b5515d70fecc2a8b51404a312bc5b6e6b377`. Mở [đối chiếu](../../.private/echo105/compare.html), [số đo và danh sách preset](../../.private/echo105/results.md) trên máy có bộ QA. Không phân phối ảnh native, Pasted hay đầu ra thử nghiệm.

## Kết quả

Dùng Pasted 1113×1483 và đúng 10 ảnh đánh số 4–13. Không dùng #3. Giữ full crop, blend, opacity, thứ tự, Curves và mọi giá trị effect của factory. Render Pasted thay vì lấy PNG có watermark làm nguồn cho stack. So RGB sau decode trong ROI x=[0,540), y=[0,572), chừa biên cho mẫu zoom. Tính thêm y=[0,640) để kiểm độ nhạy của ROI. [Baseline](../../.private/echo105/before.json) và [bản sửa](../../.private/echo105/after.json) ghi source hash, graph từng ca và hash RGBA. Mỗi cột là MAE RGB trước → sau trên thang 0–255.

| Trạng thái | Thu nguồn rồi render 540×720 | Render 1113×1483 rồi thu về 540×720 |
|---|---|---|
| #12 Base | 0,003 → 0,003 | 0,003 → 0,003 |
| #9 Zoom không mask | 20,689 → 2,966 | 20,682 → 3,081 |
| #8 Shape | 20,118 → 2,475 | 20,110 → 2,563 |
| #10 Range | 11,528 → 2,066 | 11,510 → 2,173 |
| #7 Cả hai mask | 10,542 → 1,699 | 10,530 → 1,783 |
| #13 Paper riêng | 9,182 → 3,916 | 8,132 → 3,726 |
| #11 Noise riêng | 19,324 → 7,524 | 13,458 → 6,405 |
| #4 Echo không Noise | 16,271 → 4,898 | 15,723 → 4,792 |
| #6 Echo không Paper | 23,196 → 9,266 | 19,516 → 8,110 |
| #5 Full Echo | 20,355 → 8,562 | 18,525 → 7,808 |

Khi mở rộng vùng đo, Full Echo sau render gốc giảm 17,573 → 7,645. Cả 9 trạng thái có effect đều giảm MAE ở hai đường và hai ROI. Đây là số đo trên một ảnh. Không dùng MAE để chứng minh độ đúng của hạt ngẫu nhiên. So #12 cho MAE resize bilinear tâm pixel 0,003 so với trung bình diện tích 0,510. Chọn bilinear trước khi đo các lớp còn lại. Không thay đổi chức năng export của app.

## Nguyên nhân và giới hạn

- **Zoom Blur.** Mẫu hướng tâm một phía bỏ mất bóng còn lại trên impulse 65×3. [Định lượng hình học](../../.private/echo105/zoom-model.json) so 5 mô hình, fit kênh G ở y<296, đo RGB trên y=296…571. Cho phép tối ưu trọng số nhưng giữ vị trí tap cũ vẫn có RMSE 20,58. Hai phía tuyến tính 6,86. Hai phía log, nearest 4,88 và bilinear 4,43. `blur.js/zoomTriplet` dùng tâm pixel, tỉ lệ exp(±Strength/3), nội suy với alpha premultiplied, trọng số 0,184/0,443/0,373. Đây là mô hình cục bộ, chỉ thay nhánh 3 mẫu Box tắt. Tại x=267 và y=540, native 144/137/134, Raster 213/207/204 → 145/139/135. Tại y=566, native 62/55/50, Raster 114/108/105 → 67/60/55. Range giữ 16/11/8 ở điểm ngoài.
- **Mask.** Dùng #12 làm gốc, chiếu delta #8 và #10 lên delta #9 tại 120.595 pixel có tổng bình phương delta ≥900, hoàn toàn độc lập với kernel Raster. #7 khớp phép nhân hai độ phủ với RMSE khoảng 0,003. [Đo mask](../../.private/echo105/masks.json) và [panel lịch sử](../v3/masks.csv) hỗ trợ Circle theo cạnh ngắn, feather vào bên trong. Range dùng Luminance Softness 0,50 cho dải biên, Smooth 0,25 làm mượt ảnh đầu vào trước khi chọn dải. Trong phần dưới, RMSE Shape 0,121 → 0,0034 và Range 0,394 → 0,0218. Hai giá trị tách riêng trong graph, giao diện cũ vẫn giữ Feather. Công thức đổi Smooth ra bán kính là xấp xỉ ở cấu hình đã đo.
- **Paper Scan.** [Đo transfer và vân](../../.private/echo105/paper-stats.json) trên #13/#12 rồi kiểm với #5/#6. Bản cũ tác động đều lên RGB, độ nhiễu không giảm theo khoảng cách tới trắng. White mới nâng shadow theo từng kênh và phần dư tới trắng, giảm biên độ dịch ở biên và sinh trường vân nhiều cỡ độc lập. Riêng #6 cho vào Paper mới, so #5 giảm MAE 9,698 → 4,504. Mũ x=[239,268), y=[98,122) của native là 18,6/20,7/19,3 → 37,0/34,5/29,9. Full Raster mới đạt 34,4/31,6/26,9. Vùng này vẫn tối hơn khoảng 3 mã mỗi kênh. Bản cũ cho 35,9/35,9/35,2, gần hơn riêng kênh đỏ nhưng mất ám ấm. Chưa có texture hoặc seed tương đương. Không đổi Black.
- **Noise.** [Thống kê](../../.private/echo105/noise-stats.json) phân nhóm theo độ sáng, RMS Y và R−G, tương quan hạt ngang/dọc. Bản cũ cho hạt dưới 1 px nguyên biên độ và nâng mạnh hạt trong vùng tối. Bản mới tính độ phủ dưới pixel, suy giảm ở hai đầu dải sáng và tách biến thiên chung khỏi từng kênh. Không fit từng pixel hay đổi seed 27. Vùng trời trái [5,10,155,65) có RMS Y và R−G native 7,08/5,13, trước 20,12/20,42 và sau 7,56/5,48. Render lớn rồi bilinear còn 5,14/3,78 so với 13,34/13,58 trước sửa. Hạt sau thu nhỏ vẫn yếu hơn native. Vùng trời phải ở 540×720 có native 8,40/6,16, Raster 8,65/6,50. Không suy RMS từ một vùng cho cả ảnh.

## Tương thích và kiểm tra

`operatorVersion: 2` cho Add/Reset của ba operator. Các slot factory có sẵn chỉ nhận phép tính mới khi đánh dấu trong wrapper. Thay đổi dữ liệu Echo gồm marker và hai mapping mask đã đối chiếu, không có nhánh xử lý theo tên preset. Mask v2 dùng cho hai instance đã đo. File cũ giữ đường cũ. Không đổi Curves hoặc ba look Teal. Không thay golden pixel. Đã cập nhật SHA source và factory trong lock.

- 163 unit test, build, browser E2E và offline qua local. [Chrome](../../.private/echo105/offline.json) kiểm 20 cặp worker/PNG ở 540×720, 4 lượt áp và mở lại trên hai build với file tải thật 1113×1483. Tất cả khớp RGBA với buffer Raster tương ứng.
- [Consumer](../../.private/echo105/consumers.json) gồm 61 preset và Teal Original riêng trên hold101/lab101. 124/124 graph baseline mở lại giữ byte, chỉ Echo tạo mới đổi ảnh. [Sáu file mẫu](../../.private/echo105/legacy.json) Echo v2–v6 và Teal Original v8 giữ RGBA sau mở và lưu lại.
- Holdout night7 sau khi chốt hệ số cho thấy ít hạt màu ở vùng tối, thêm bóng hai phía trên cạnh trăng và chữ. Alpha fixture kiểm RGB ẩn, serialize và PNG. Zoom mới thay đổi độ phủ ở 124.828 pixel so với phiên bản cũ trên alpha.png, có chủ đích vì vị trí tap thay đổi. Không có ảnh native holdout để chứng minh parity.
- BLOCKED_REFERENCE cho nhiều Strength/Samples, Box bật, chuỗi thay đổi từng tham số của Paper và Noise, frame/seed hãng, cùng các PNG holdout và alpha ở cùng kích thước. Không khẳng định thuật toán native. Không chạy CI, toàn catalog hoặc 4K.

## Tái lập

Dùng thư mục riêng chưa có kết quả cũ. Cần Node 24, dependency sẵn có và Chrome. Thư mục `.private/reference/echo/` chứa Pasted cùng các PNG mang tên image-effectapp (4)…(13). Chạy tuần tự tại root.

```sh
mkdir -p .private/echo105/old
git archive 160fc12 app/src Raster.html | tar -xf - -C .private/echo105/old
npm run build
npm test
node tests/echo/measure.js before
node tests/echo/zoom.js
node tests/echo/measure.js after
node tests/echo/masks.js
node tests/echo/paper.js
node tests/echo/noise.js
node tests/echo/consumers.js
node tests/echo/legacy.js
npm run e2e
npm run offline
node tests/echo/offline.js
node tests/echo/report.js
```
