# CAP110 · Paper Scan, tài nguyên và độ lặp lại

Baseline `9c9d1d9a83145a794a39ac7d4564dfc3d7d9b27b`. Chrome QA 159.0.8154.113, Free. Một vòng nghiên cứu. **Không promote v3, v4 hoặc v5.** Không đổi Add, Reset, preset, marker cũ hay UI. Echo giữ v2.

## Bằng chứng tài nguyên

- **SOURCE.** [Changelog chính thức, OCT 5, 2025, New Paper Scan effect](https://effect.app/changelog) mô tả “generated noise patterns”, hai mode, opacity, texture scale và distortion. Đây là mô tả khi ra mắt. Không nêu noise sinh lúc chạy hay tích hợp sẵn vào ảnh, không định nghĩa mã mode. Paper Texture là mục khác.
- **VERIFIED · Network.** Playwright đăng ký Network trước điều hướng tab, một lượt tắt cache HTTP của tab, một lượt cache thường. Mỗi lượt mở trang ghi 25 phản hồi ảnh tại checkpoint, gồm ảnh giao diện, blob, data và preview. Có tài nguyên nhị phân tải trước, không xem nội dung. Một lượt riêng tách scroll → hover → click. Hai JPEG paper-scan và paper-scan-orig xuất hiện khi scroll, khớp tên ảnh trong DOM. Hover không thêm request. Click Add chỉ thêm hai JPEG dưới đây, không khớp ảnh DOM quan sát được. Khi đổi mode 0 → 1 → 0 và texScale 1 → 2 → 3 → 1 không phát hiện thêm request trong các cửa sổ quan sát (~1,7 giây sau mỗi thao tác). Không suy luận cơ chế render từ sự vắng mặt request.
- **PREVIEW_ONLY, độ tin cậy cao về phụ thuộc.** Bốn tab độc lập có cùng readback Add, chạy tuần tự trên chart. DevTools chặn cục bộ đúng một JPEG trong từng tab thử. Hai đối chứng trước/sau khớp hash tại cả 4 bước. Canvas 384², PNG xuất không tham gia test này. Không lưu screenshot, body, header, query string, shader hay texture.

| JPEG khi Add | Byte truyền khi tắt cache | Khi cache ấm | Khi chặn riêng |
|---|---:|---|---|
| black-paper-texture.jpg | 999247 | cache, 0 byte | Đổi mode 0, giữ mode 1 |
| white-paper-texture.jpg | 857088 | cache, 0 byte | Giữ mode 0, đổi mode 1 |

| Trial | Base | 0 | 1 | 0 lần nữa |
|---|---|---|---|---|
| Đối chứng đầu và cuối | c70f5d3d | 1ae1226b | be82b3aa | 1ae1226b |
| Thiếu white | c70f5d3d | 1ae1226b | 6ea442f3 | 1ae1226b |
| Thiếu black | c70f5d3d | 2fed27fd | be82b3aa | 2fed27fd |

Tiền tố SHA của buffer canvas nhìn thấy qua screenshot. Thử thiếu ảnh có thể kích hoạt fallback. **Không xác minh** sampler, công thức, đóng góp noise, nguồn tạo JPEG hoặc cơ chế nội bộ khi export. Tên White trong Raster là mapping của Echo với textureMode 0. Không đảo hai mode theo tên file. Phương án tái hiện độc lập là giữ một trường vật liệu xác định theo seed và tọa độ, tách biến dạng khỏi màu giấy. Tạm giữ trường đa tần của Raster, chưa có bằng chứng chọn tham số lọc cố định cho mọi cỡ ảnh. Không dùng JPEG hãng trong app.

## Năm PNG mới và ROI

Một repeat 512, hai ảnh thật 736×920 xuất Free 576×720, hai chart 256×256. Tất cả là Paper Scan solo theo D, Normal 100%, layer bật, không mask, crop toàn phần, textureMode 0, opacity 0,77, texScale 1, brightness 0,09, contrast 3, distortion scale 500. Distortion 0/1 theo cặp. Các trường readback hiển thị trùng state CAP109 tương ứng. Frame, seed hãng UNKNOWN. Ba ROI y < 416, 572, 208 theo thứ tự. Giữ watermark và PNG nguyên vẹn.

Mỗi file được xác minh qua lần click riêng, danh sách trước tải, tên mới, thời gian tạo/sửa, định danh file, dung lượng ổn định, hash, decode và trạng thái UI trước/sau. Thử mới chỉ chấp nhận nội dung lặp khi khai báo repeat, cùng input, graph, state và kích thước. D1 512 có SHA PNG cde3eb08… và toàn bộ RGBA trùng bản cũ kể cả watermark. Xác nhận **hai lượt** trên máy này. D1 ảnh thật trùng SHA PNG 5ced48dd… của holdout-F cũ. Giữ trạng thái lịch sử F chưa có readback, sử dụng lần mới làm chứng cứ. E chỉ có tên file gợi ý.

## Distortion và phân bố

Tỷ lệ đổi kênh G trên cạnh thẳng dọc/ngang của ô caro, bỏ góc. Biên độ là |D1−D0| / (255 × 0,77), không phải vector UV. Chart 256 lấy một mẫu trên mỗi ô 2×2 của chart gốc, giữ biên thẳng tại tọa độ chẵn.

| Cỡ | Nguồn | Độ phủ dọc / ngang | RMS dọc / ngang | p90 dọc / ngang | p99 dọc / ngang |
|---|---|---|---|---|---|
| 512 | native | 48,4% / 50,8% | 0,199 / 0,204 | 0,392 / 0,392 | 0,576 / 0,570 |
| 512 | v3 | 99,1% / 99,2% | 0,111 / 0,113 | 0,158 / 0,158 | 0,158 / 0,158 |
| 512 | v4 và v5 | 49,2% / 48,1% | 0,209 / 0,206 | 0,397 / 0,387 | 0,596 / 0,621 |
| 256 | native | 47,5% / 50,6% | 0,186 / 0,194 | 0,336 / 0,382 | 0,550 / 0,555 |
| 256 | v3 | 99,3% / 99,6% | 0,111 / 0,113 | 0,158 / 0,158 | 0,158 / 0,158 |
| 256 | v4 và v5 | 49,0% / 45,2% | 0,195 / 0,171 | 0,377 / 0,306 | 0,586 / 0,560 |

RMS native ở 256 bằng khoảng 94–95% ở 512. Hai cỡ này ủng hộ biên độ gần cố định theo pixel ở mức 1, không xác lập quy luật cho mọi kích thước, pitch hoặc DistortionScale. 7.708 và 896 mẫu bên trong ô đều không đổi.

Ảnh thật dùng cùng 11.256 vị trí có chênh G với ít nhất một trong bốn hàng xóm ≥32 trên native D0. Độ phủ và RMS kênh G tính theo đơn vị 8-bit. Full xử lý trước thu nhỏ, direct thu nhỏ nguồn trước xử lý, bilinear tâm pixel. Tương quan có dấu trên D1−D0 tại cùng tọa độ.

| Đường | Độ phủ | RMS | p90 | Tương quan | MAE RGB D1 toàn ROI |
|---|---:|---:|---:|---:|---:|
| Native | 93,48% | 13,65 | 23 | 1 | — |
| v3 full | 88,62% | 5,63 | 9 | 0,521 | 0,449 |
| v3 direct | 92,08% | 7,53 | 12 | 0,532 | 0,452 |
| v4/v5 full | 93,07% | 10,76 | 17 | 0,323 | 0,552 |
| v4/v5 direct | 93,46% | 14,22 | 23 | 0,331 | 0,617 |

D0 ảnh thật khác A cũ 5 pixel trong ROI, MAE 0,000021. V4 direct gần hơn về độ phủ và độ mạnh nhưng tương quan vị trí thấp. Chưa xác định thứ tự resize thực tế của hãng. Không quy toàn bộ sai số cho phase.

## Material B0 và thứ tự composite

Trên B0 (Contrast 1, Distortion 0), đo phần headroom đã lấp (output − base)/(255 − base) ngoài biên mảng, bỏ kênh có headroom quá nhỏ. Các số sau là thống kê, không lưu trường suy ngược. V3/v4/v5 khớp RGBA nhau ở B0.

| Vùng | Lift G native / Raster | Độ lệch chuẩn G | RMS chênh G ngang 1 px | RMS chênh G ngang 16 px |
|---|---:|---:|---:|---:|
| Đen | 0,1631 / 0,1646 | 0,0113 / 0,0122 | 0,0060 / 0,0138 | 0,0139 / 0,0174 |
| Bậc xám | 0,1695 / 0,1649 | 0,0123 / 0,0130 | 0,0097 / 0,0140 | 0,0163 / 0,0169 |
| Màu | 0,1659 / 0,1670 | 0,0120 / 0,0128 | 0,0092 / 0,0140 | 0,0153 / 0,0169 |

Gần nhau về trung bình nhưng Raster biến thiên nhanh hơn trên chart, đặc biệt vùng đen. White107 ở mức Contrast và đường resize khác từng cho xu hướng ngược ở full. Chưa đổi phổ vân hay tint từ một chart.

**Thay đổi duy nhất về xử lý ảnh** là revision 5 thử nghiệm, trong shared Paper White. V3/v4 ghép giấy trước rồi trộn kết quả với pixel gốc. V5 giữ dịch chuyển hiệu dụng của v4 trên nền không giấy, sau đó Screen giấy lên kết quả với Amount. Giữ nguyên Contrast/Brightness, field, alpha và tham số. Không thêm hệ số theo ảnh.

Với u=D1−D0 và L=(B0−base)/(255−base), đối chiếu B1−B0 với u × (1−L/Amount) và u × (1−L). Chọn |u|≥3 và base≤180 mỗi kênh. MAE dự đoán trên phần cạnh x<384 giảm 2,192 → 0,349, vùng vạch 2,021 → 0,363, vùng màu 0,855 → 0,390. Kiểm độc lập bằng White107 Contrast 0, giấy trung tính. Với 41.319 mẫu kênh |u|≥3, hệ số hồi quy qua gốc của native là 0,61422. Hai dự đoán là 0,5 và 1−0,77/2 = 0,615. MAE **dự đoán khi đã biết u native** giảm 1,079 → 0,283. Đây không phải MAE ảnh Raster.

| MAE RGB ảnh xuất | v3 | v4 | v5 |
|---|---:|---:|---:|
| B1 chart 512 | 2,970 | 3,267 | 3,312 |
| D1 chart 512 | 1,463 | 1,821 | 1,821 |
| D1 chart 256 | 2,547 | 3,089 | 3,089 |
| White107 Contrast 0 full | 0,304 | 0,345 | 0,364 |
| White107 Contrast 1,56 full | 4,440 | 4,511 | 4,513 |
| Echo full thay marker trong bộ nhớ | 7,715 | 7,756 | 7,754 |

V5 full cho hệ số 0,61429 trên mẫu có |u|≥3 của chính nó. **Không promote.** V3 ít sai RGB nhưng làm mềm cả hai phía biên. V4 cải thiện thống kê, còn lệch vị trí. V5 cải thiện cơ chế ghép nhưng chưa cải thiện toàn ảnh. BLOCKED_REFERENCE cho sweep Amount, Texture Scale, DistortionScale và mode 1 với PNG cùng trạng thái. BLOCKED_ASSET cho việc đối chiếu cùng vật liệu gốc. Giữ Echo v2 đã duyệt ở MAE 7,8075.

## Tái lập local

Chạy từ root trên máy có dữ liệu riêng. Không cần mở trang cho các lệnh sau.

```sh
node scripts/capture/study.js repeat check
node scripts/capture/study.js portrait check
node scripts/capture/study.js half check
node scripts/capture/measure110.js
node tests/white107/recheck109.js --cap110
node --test --test-concurrency=1 tests/{capture108,capture110,echo105,white107}.test.js
```

Các lệnh đo in đường dẫn trong `.private/cap110/`. Dữ liệu Network ở `network-{cold,warm,hover}.json` và `preview-dependency.json`. Để tái quan sát trong profile QA như CAP108, dùng lần lượt `node scripts/capture/network.js`, thêm `--hover` cho lượt tách scroll, rồi `node scripts/capture/dependency.js`. Script cuối chỉ chặn JPEG trong tab thử nghiệm cho đến khi đóng. Với series mới dùng `run` thay `check`, runner bỏ qua ca hoàn thành.

23 test chọn lọc qua, gồm 25 preset Paper White và Teal Original trên hai fixture đã khóa. Chạy lại toàn bộ trường hợp White107 và 10 trạng thái Echo105. Build, E2E offline, 7 lượt download PNG v5 gồm Reset/Undo khớp preview và renderer. 37 file cũ giữ SHA. Không chạy audit toàn catalog hoặc CI. Cập nhật khóa hash nguồn graph/spatial, giữ golden ảnh.
