# Kết quả QA · Raster 1

[Tra từng ID](index.html) · [CSV](inventory.csv) · [JSON đầy đủ](inventory.json) · [Đo chart](chart.json) · [Control A/B](controls.json) · [Kết quả từng render](renders.json) · [Hiệu năng](bench.json)

## Phạm vi kết luận

**PASS_ENGINE cho đường ảnh, graph và các cơ chế có test nêu dưới đây. BLOCKED_REFERENCE cho cả 219 ID.** Mỗi recipe chạy được và chỉnh được trong Raster. Chưa xác nhận tương đương hình ảnh hoặc toàn bộ control của Effect.app. Không cộng điểm bằng số tên có trong menu. Không suy ra parity từ số pixel thay đổi.

| Bằng chứng nhận được | Kết luận |
| --- | --- |
| Catalog 219 ID duy nhất | 77 effect, 141 preset Explore và 1 preset chỉ có ở footer là Pinkish Off-White |
| Recipe 142 dòng | Explore có 16 A, 43 B, 72 C, 9 D và 1 E. Bubble type loại E chỉ biết qua chỉ mục. Công thức chữ, bevel, bloom do Raster đề xuất. Footer thêm 1 A. |
| Controls 77 dòng | Là bảng mô tả nguồn và khoảng trống. Không có log thực nghiệm 66/2/3/5/1 để kiểm lại. Cần CSV hoặc JSON theo ID kèm control, A/B đọc lại, vùng đo, seed, thời điểm, kết quả lặp và ảnh đầu ra. |
| Biên bản ngày 21/12 | Hai stack có thông tin mở trực tiếp. Thiếu bản ghi bốn stack khác gồm tên, trạng thái từng lớp, mask và thông số. Không cộng vào tổng preset. |
| Hai PNG native trên chart | Định danh theo ảnh, không có thời điểm, seed, phiên bản hoặc slider lúc xuất. Cần log và bản xuất cùng trạng thái trên chart lẫn poster. |

Chế độ của module Raster gồm 54 trực tiếp, 21 trạng thái cố định, 1 mô phỏng lịch sử (Motion trails) và 1 chỉ motion (Frame drop). 10 preset giữ dấu mốc Frame Drop, render bỏ qua. Hiệu ứng có animation được chốt bằng các trị số trong recipe. Không phục hồi tư thế hoặc chi tiết ở frame khác. Xem chi tiết control và recipe trong từng dòng HTML. Các nhóm A/B/C/D/E thể hiện tình trạng file CSV gốc, hai biên bản về sau bổ sung cho Shift và Abstract Comics.

## Test engine

- [10 kiểm thử](unit.log) bao gồm pipeline chart 512×512 qua Curves, Threshold, Halftone Screen, Grid Split tới PNG. Đảo ramp bằng Curves cho 256 mức đúng. Threshold đổi biên ở 80, 119, 199. Trong mode Edge của Raster, Outline 3 cho dải 6 px khi cắt ramp. Dấu sáng không trôi sau 6 phép đổi tone.
- Halftone K đơn, góc 0°, nền 180/255, đếm pixel dưới 128. Frequency 32→64 ở Gain 0 cho pitch 16→8 px và độ phủ 26,95→32,81%. Gain 0→0,15 ở Frequency 32 giữ pitch 16 px, phủ lên 42,58%. Có sai khác do lượng tử lưới pixel. Phép đo khoảng cách dùng khoảng cách giữa các mép dẫn của chấm đồng dạng trên hàng đi qua tâm.
- Grid UVx 0→0,4 đưa giá trị mốc ở x=64 từ 64 lên 89. Stroke 2→6 tăng viền thêm 4 pixel và giữ giá trị mốc 89. Frames với Gap 0 và Lattice có cùng viền chung.
- Pixel Sort tách đoạn theo Low/High, kiểm từng vị trí trong/ngoài ở 0°, 90°, 180°, 360°. Trên poster mặc định không đổi pixel. Chart thay đổi 134.268 pixel. Frame Drop trả nguyên cả hai theo thiết kế.
- [363 control](controls.json) được chạy trong engine Raster, dùng chart lấy mỗi pixel thứ tư theo hai trục hoặc khối trắng tổng hợp cho Blob Tracker. A/B/B/A, cùng seed trừ lúc chính seed được thử. Mỗi control làm đổi ít nhất một byte trong ngữ cảnh ghi ở file, sai lệch khi lặp bằng 0. Đây là kiểm tra độ nhạy. Chưa xác nhận ý nghĩa, độ chính xác mọi mức, mọi tổ hợp hoặc từng widget trình duyệt.
- Crop, đảo thứ tự không giao hoán, opacity 0, bypass, mask nhóm/lớp, trừ/giao, invert, feather, blend và internal Mix có test. Ảnh chữ riêng có 85.743 pixel alpha trung gian gồm cả mảng xanh. Bypass PNG khớp RGBA. Đã kiểm composite đen và trắng, sai số làm tròn không quá nửa mức, cùng ca blur có alpha. [Xem viền chữ](alpha-mattes.png). Không dùng alpha của hai PNG đối chiếu để kết luận.
- [Chrome qua Vite](browser.log) và [Chrome offline](offline.log) thử thả artwork, slider, crop, undo/redo, mask, đổi thứ tự, compare, thay nguồn PNG → JPEG → PNG, lưu, reload, gắn lại nguồn bị thiếu, mở mẫu, bọc và chuyển nhóm, hủy export và batch trộn file tốt/xấu. PNG 720×1200 khớp từng byte RGBA với buffer graph Node sau chỉnh, đổi về A, mở lại, batch và relink. JPEG kiểm giải mã và màu tại vùng alpha 0 với matte đen/trắng, không yêu cầu khớp byte. Kiểm giao diện 1440×900 và 390×844, chưa kiểm thiết bị cảm ứng thật, Safari hay trình đọc màn hình.
- [Khóa trước holdout](lock.json) gồm hash engine, spec, recipe, comparator và tiêu chí sai lệch 0 cho kích thước, RGBA và khôi phục. Đã xác thực SHA-256 file theo manifest. [218 mục có ảnh hưởng và 1 bypass](renders.json) chạy full-size chart rồi poster, mã hóa/giải mã 438 PNG và quay lại chart bằng graph nạp từ preset JSON. Không có sai khác buffer. Đây là test Node của renderer dùng chung, không phải 438 thao tác tải tệp qua UI. Text/ASCII có thể khác theo font và canvas của máy. Chưa có PNG native Shift và Abstract Comics trên poster 384×512.

## Ngoại hình trên chart

Đọc giá trị RGBA8, coi mã RGB là sRGB để so trực tiếp. PNG native thiếu tag màu. Không kết luận profile nguồn. Hai file native không đổi, watermark còn nguyên. Loại hình chữ nhật nửa mở [148,365) × [463,489) khỏi thống kê. Còn 256.502 pixel. Đo vạch dọc quanh x=128, 256, 384, bỏ cả hàng giao ROI khi đo bề rộng. Lõi trắng dùng min RGB >247, lõi đen dùng max RGB <64. Các cửa sổ mốc không giao watermark.

| Đại lượng | Native | Raster | Nhận xét |
| --- | ---: | ---: | --- |
| Shift, bề rộng lõi trắng trung vị | 2 px | 2 px | Không bao gồm rìa khử răng cưa |
| Shift, điểm màu có max−min >32 | 131.534 | 141.598 | Mảng đỏ, xanh và vàng bão hòa hơn |
| Shift, khoảng trung bình giữa đỉnh kênh G trên y=24, x=144…237 | 3,67 px | 4,00 px | Đo texture hỗn hợp, không phải pitch của một bản mực |
| Shift, tâm vùng sáng của dấu L đầu | 5,50 / 63,67 | 5,24 / 63,26 | Vị trí gần nhưng Raster có 46 pixel sáng so với 24 |
| Abstract Comics, lõi viền đen trung vị | 4 px | 4 px | Viền đúng độ dày ở ngưỡng này |
| Abstract Comics, pixel tối max RGB <64 | 43.622 | 50.560 | Mực dày, một số ô có thêm nét |
| Abstract Comics, tâm vùng tối của L ở ô thứ ba hàng đầu | 312,10 / 50,29 | 311,38 / 48,91 | Diện tích mực 142 so với 200 px |

**Shift.** Panel Noise / Curves / Halftone Screen / Grid Split. Dữ liệu 20/12 ghi Frequency 278, UV (2,−2), Stroke 2,9. Các điểm Curves và góc 4 bản mực đọc ở mốc khác ngày 21/12. Raster chủ động dùng 171 ô theo cạnh ngắn, InkMix 0,29, noise opacity 0,19, ánh xạ ô ước lượng và phản chiếu biên. Không có phép quy đổi đã kiểm từ 278 sang 171. Màu gắt hơn, nền tối còn chấm đều, góc dưới phải ít mảng xanh hơn mẫu. Vị trí mảnh và texture thay đổi khi đổi ảnh. Khi dùng Mapped, seed 155 chỉ được lưu để tham khảo khi chuyển Random.

**Abstract Comics.** Giữ nguyên tám vị trí, Layer Mix và Bevel tắt. Curves lấy hai điểm Master đọc từ panel, Threshold 119, Outline 1. Raster chọn mode Contour, blur 0,34 rồi 0,06 px, Stroke 4, giấy thủ tục và backing tối. Các số tự chọn không phải factory. Dấu L đậm hơn, có nơi xuất hiện nhiều nét song song, phần dưới tối hơn và vân giấy mịn, thiếu cảm giác sợi nổi. Hai preset là các bản dựng kết hợp dữ liệu khác thời điểm.

**Poster sau khóa.** Shift tách đường tròn đỏ ra nhiều ô, lặp khối xanh ở dưới và vẫn thấy cặp nét trắng dọc. Abstract Comics làm đứt vòng tròn ở biên, có những thanh đen dày thay cho nét nhỏ và mảng xám trong ô dưới. Cả hai dựng trên giấy đục. Không điều chỉnh theo poster hoặc chấm parity.

**Khác biệt có chủ đích ở thư viện.** Các bộ film, Riso và giấy dùng ma trận, curve, hạt và texture thủ tục. Không có profile, scan, sprite hay LUT gốc. JPEG glitch dùng khối lượng tử và dịch kênh, không phá bitstream DCT. Gaussian dùng ba lượt box mỗi trục, blur hướng lấy mẫu hữu hạn. Color Grading dùng ba vùng RGB thay vì năm vùng Oklab. Perspective dùng tilt và shear. Blob Tracker tìm vùng liên thông trên lưới thưa. Dither, MacPaint, glyph và prism có ít mode hơn hãng. Soft bleed cracks dùng mask Range thay vân nứt riêng. Các khác biệt này có thể thay sắc da, biên chữ, màu mực, mật độ hạt và vị trí nếp gấp.

## Hiệu năng

Trên Apple M3 Max, Node 24, Fluxform co về khung thử. Một lượt, không phải cam kết tốc độ. Chart 512² render riêng khoảng 101 ms và 177 ms cho Shift và Abstract Comics. [Chrome offline](latency.json) đo từ keydown thay Stroke tới hai requestAnimationFrame sau khi hiển thị kết quả, 4 lượt mỗi preset. Shift 97–115 ms, Abstract Comics 174–182 ms, trong mục tiêu 500 ms ở 512². Đây là chỉ báo trình duyệt headless, không đo thời gian quét màn hình hoặc kéo liên tục. 4K UHD Shift khoảng 2,37 s render + 0,91 s encode. Abstract Comics khoảng 4,57 s + 0,64 s. Đã so khớp byte RGBA giải mã qua SHA-256 ở 1080p và UHD. Đỉnh RSS tích lũy tiến trình benchmark gần 872 MiB. Không chia tile, không dùng WebGL. Không có kết quả về mất context GPU.
