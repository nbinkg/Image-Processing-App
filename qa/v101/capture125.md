# CAP125 · Film Grain Archived, Kodak Portra 800

**Dùng revision 2 của id 20 cho bốn factory mới có Archived và đúng stock.** Không thay Film Grain hiện hành, stock còn lại, Noise, Paper Scan, Teal Original hay BridglandDamnman. HEAD `5841034abb605820892329cdbfeca7f6415e1a01` + diff local. Engine `aed0fbbb82a8`, [Raster offline](../../Raster.html) SHA-256 `51e2989c728cc3c28204f8d955848ff845d44d3c2c77b0a5973b22c9ac75b879`.

[Ảnh 1:1 Effect.app / CAP124 / CAP125](../../.private/cap125/review.png) · [Số đo, hash, graph, timing](../../.private/cap125/review.json) · [Panel và Network metadata](panels125.json). Ảnh và dữ liệu chi tiết lưu riêng trên máy QA. Ở 100%, nhìn hạt trên các bậc xám, mép mảng màu, da, mũ và bầu trời.

## Bằng chứng và quyết định

- Cả bốn panel trả Type 14, Normal 100%, không mask. Tên stock đã có trong `observed.stock` nhưng resolver bỏ qua, nên factory cũ dùng Raster và RelativeScale. Lớp cũ lấy hạt gần độc lập từng pixel ở 512². Trên native, tương quan ngang 1 px khoảng 0,64–0,66.
- Network ghi nhận `Kodak-Portra-800.webp` tại lúc chọn preset ở cả bốn lần đọc và ba nhóm capture, HTTP 200 từ cache. Chưa xác minh file là nguồn duy nhất của hạt. Không đọc nội dung tài nguyên. Raster tạo hạt độc lập bằng bộ lọc hàng có sẵn, trộn thành phần tương quan giữa RGB. Mật độ phụ thuộc luma, ba hệ số vùng sáng tối và khoảng cách từng kênh đến biên đen/trắng. Không sao chép texture hay suy thuật toán hãng từ tên file.
- Amount 0 khi layer bật cho PNG trùng SHA với tắt layer. Dự đoán Amount 0,48 từ phần thay đổi ở 1,00 cho MAE 0,262 mức RGB. [Phân tích riêng chart](../../.private/cap125/fit.mjs) ủng hộ gain tuyến tính. So 256² và 512² cho thấy pitch gần cố định theo pixel. Giữ RelativeScale tắt ở stock này. Giữ chỉnh Size và các điều khiển sáng tạo Raster. Đây là mô hình gần đúng, chưa kiểm dải ngoài các điểm đo.
- A/B/A xác minh state và preview trước khi tải hai file mỗi nhóm. Đọc lại sau export, xác thực receipt, inode, SHA và ROI. 4 PNG cũ từ teal123/124, 6 PNG mới từ portra125-chart, half, photo trong [capture](../../.private/capture/). Chart Teal giữ Curves → Gaussian Blur → Curves, bật/tắt Film trước White. Ảnh thật 480×640 giữ duy nhất layer đầu của Thermal Scan. Frame Interval 1 khiến preview thay đổi dù Pause, lần đầu dừng trước khi tải. Chuyển về 0 tại 0:00.3, giữ 1/0,5/1/0,5 cho Amount/Highlights/Mids/Shadows. Teal không hiện playhead. Seed UNKNOWN. Không tính watermark, y < 416/176/500 cho 512²/256²/ảnh thật, y < 400 khi dùng prefix native 512² làm input.

| Ca | RGB MAE cũ → mới | RMS luma của hạt, native / cũ / mới |
|---|---:|---|
| Teal solo 0,48 | 8,589 → 2,515 | Tối 1,36 / 7,95 / 1,34 · giữa 2,93 / 11,68 / 2,77 · sáng 1,58 / 8,85 / 1,55 |
| Teal solo 1,00 | 17,800 → 5,245 | Giữa 5,90 / 24,31 / 5,76 |
| Teal solo 256² | 4,595 → 2,569 | Giữa 3,07 / 5,80 / 2,77 |
| Ảnh thật, Thermal Scan solo | 15,564 → 4,392 | 4,38 / 19,25 / 4,46 |
| Teal trước Paper | 9,232 → 3,821 | So cả prefix |
| Teal đầy đủ | 9,070 → 3,757 | RMS chi tiết trong ô 8×8 là 2,82 / 9,91 / 2,68 |

Hạt không còn li ti và gắt trên vùng xám, mũ và da. Vị trí hạt khác nhau. Không thấy chênh lệch lớn về mật độ và kích cỡ trên ảnh thật độc lập. RMS đỏ trừ xanh lá trên ảnh thật 3,91 / 6,74 / 4,23, tương quan 1 px 0,67 / 0,00 / 0,67. Tại 2 px bản mới còn thấp hơn (0,21 so với 0,24). Teal còn lệch nhẹ ở đường tiếp giáp màu ngay cả khi tắt Film (MAE 1,861 ở CAP124). Không thay prefix để bù. Handheld Portra và Glass Panes đã đọc panel nhưng thiếu PNG native full stack. Chưa xác nhận behavior theo thời gian của Interval 1 và 4.

## Phạm vi và tương thích

`recipes.js` dùng stock đã ghi nhận trong slot. Registry `graph.js` chỉ cấp v2 cho Film Grain Archived Portra 800. Kernel trong `tone.js` dùng lại grainRows. Inspector chỉ hiện lựa chọn Portra với marker tương ứng. Chuyển stock, Undo, Reset, Save/Open giữ dispatch theo marker. Add/Reset Film Grain hiện hành vẫn là Raster không marker. Reset lớp Portra v2 giữ stock và pitch cố định, các giá trị còn lại theo default Raster. Đây là quyết định tương thích của Raster. Menu layer native không có mục Reset tương ứng để đối chứng.

| Factory | Amount | Highlights / Mids / Shadows | Interval đọc được |
|---|---:|---|---:|
| Teal and Peach Match | 0,48 | 0,30 / 0,85 / 0,60 | 0 |
| Thermal Scan | 1 | 0,50 / 1 / 0,50 | 1 |
| Handheld Portra | 1 | 0,50 / 1 / 0,50 | 1 |
| Glass Panes | 0,60 | 0,73 / 0,59 / 0,74 | 4 |

[24 graph đối chiếu với HEAD](../../.private/cap125/consumers.json), bốn fixture mỗi graph. 96/96 giữ RGBA khi mở snapshot cũ. Bốn factory mới thay đổi ở 16/16 lượt. 20 graph còn lại không đổi, gồm Echo và hai bản Teal lịch sử. Không cập nhật golden. 31 test mục tiêu qua sau khi tách assertion Amount 0 (RGB ẩn chuẩn hóa) khỏi bypass (giữ RGB ẩn). [14 PNG offline](../../.private/cap125/browser.log) khớp canvas, worker mới và buffer CPU sau giải mã. [NIGHT](../../.private/cap125/night.log) kiểm thêm 8 PNG của 4 factory gồm Teal và Riso Print.

## Node CI và profile

Tái hiện tại [factory7](../../.private/cap125/factory7.log) và [outcome4](../../.private/cap125/outcome4.log). Các script do run4 spawn riêng nên không dùng chung stock đã giải mã ở probe. Dùng lại `scripts/capture/preload.js` trong factory7, outcome4, mechanisms (Echo) và night7 (Riso Print và Teal). Tạo thư mục kết quả nếu gọi factory7 độc lập. Không sửa holdout4 chỉ đọc kết quả và tải bằng trình duyệt. Mac đã chạy [factory7](../../.private/cap125/factory.log) 220 ID và [outcome4](../../.private/cap125/outcome.log) 17 preset × 5 ảnh × 2 lần, 170/170 LOCAL_PASS. Không chạy Linux hoặc GitHub Actions.

CPU M3 Max 512², không dùng cache prefix, bỏ lượt khởi động, 7 lần/graph. P50 prefix 30,66 ms, Curves đầu 1,36 ms, Gaussian Blur 27,25 ms, Curves sau 1,71 ms. Biên độ tổng 28,7–74,7 ms. Film riêng 21,90 → 14,99 ms. Teal đầy đủ mới 71,36 ms. Không gồm decode hay encode. Chỉ đo cho CAP126, không triển khai GPU.

Tái lập phần đối chứng với `node scripts/capture/measure125.js` trên máy có receipt, không gọi Chrome. Kiểm riêng bằng `node --test tests/capture125.test.js` và sau build `node tests/solo119-browser.js 20`. So HEAD dùng `git archive 5841034 app/src package.json` giải nén vào `.private/cap125/head/` rồi chạy `node tests/consumers118.js .private/cap125/ 20`.

[Kiểm tra offline](../../.private/cap125/offline.log), [editor](../../.private/cap125/editor.log) và [31 test](../../.private/cap125/test-summary.txt) đều qua. Sau preload, [mechanisms.js](../../.private/cap125/raw-mask.log) báo 1.391 pixel ngoài mask vì test tính Range v2 bằng ảnh thô. Tính membership từ ảnh đầu vào đã Smooth trước bước Range, giữ nguyên kiểm tra ngoài mask, bổ sung kiểm tra có vùng trong và ngoài. [Kết quả](../../.private/cap125/cap125local/mechanisms.json) 0 pixel đổi ngoài vùng trên cả ba fixture, toàn bộ 1.391 điểm cũ thuộc vùng chọn đã Smooth. Không đổi engine Echo. Các lần chạy tuần tự trên Mac khoảng 44 s cho factory7, 151 s cho outcome4, 7 s cho night7.
