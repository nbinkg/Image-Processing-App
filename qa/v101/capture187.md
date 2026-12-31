# Raster · P0/P1 renderer

Baseline `158a51a50e03aa0d93f7bbd14fb11c4256e98678`. [Ledger](ledger187.json) ghi hash ảnh, thời gian, bộ nhớ và đường thực thi. Không thay tham số, recipe, revision, UI, mặc định backend hay golden.

## Cơ chế và giới hạn

- Rust lập danh sách draw và gộp các bảng tra theo đúng ranh giới lượng tử hóa từng layer. Bảng và descriptor nằm trong WASM. JS giữ UI, Asset I/O, điều phối tài liệu, tương thích lịch sử, Canvas và liên kết với API trình duyệt.
- Khi sửa layer cuối, WebGL2 dùng lại kết quả trước layer đó trên cặp texture sẵn có. Nếu còn nhiều lượt vẽ phía sau, chỉ giữ thêm một texture khi ngân sách cho phép. Rust kiểm kích thước và toàn bộ descriptor trước draw. JS kiểm đúng buffer bất biến. Dữ liệu chia tile, scan và nguồn mới không được dùng lại theo cơ chế này. Vẫn cần đọc ảnh cuối về CPU.
- Blur/Sharp v2 nhánh âm, Threshold 1, Radius 0–2 và ảnh đục dùng tổng nguyên 8 điểm lân cận cùng giá trị tâm. Rust tạo bảng tra 256 × 3061 byte theo đúng phép trộn f64 và quy tắc làm tròn hiện hành. Không hạ kích thước hay số mẫu. Nhánh sharpen dạng box thay mặt phẳng tạm bằng vòng các hàng, giữ thứ tự cộng và từng lần lưu Float32.
- Khi không có layer đang chỉnh, Rust có thể ghép bảng màu đơn lẻ với kernel bắt buộc chạy CPU. Thử ghép trước Halftone không cho lợi ích rõ trên Mixed Media nên loại trường hợp đó. Bản chốt giữ nguyên đường thực thi Mixed Media.
- Worker xóa cả cache draft, full và các bề mặt GPU của nguồn cũ ngay khi đổi nguồn. Rust nhận thẳng input bất biến và tạo kết quả mới khi thành công, tránh nhân bản ở JS trước khi chạy WASM. Các bước qua CPU vẫn cần copy.

## Đo trước và sau

M3 Max, Chrome 159.0.8154.113, WebGL2 qua ANGLE Metal. Cùng input, graph và kích thước. Thời gian tính bằng ms. Mỗi ca một lượt đầu, sau đó năm edit khác nhau. p95 trong mẫu nhỏ này là lượt chậm nhất. 78/78 frame khớp SHA-256 RGBA. Không tính thời gian hash vào render.

| Graph và thao tác | Kích thước | Lượt đầu | p50 edit | p95 edit |
|---|---:|---:|---:|---:|
| RGB Gain → LED → Cubify → Duotone, sửa đầu | 1920×1080 | 25 → 25 | 18 → 7 | 24 → 10 |
| Cùng chuỗi, sửa cuối | 3840×2160 | 60 → 68 | 43 → 18 | 93 → 22 |
| Cùng chuỗi, sửa cuối | 6000×4000 | 144 → 165 | 106 → 44 | 107 → 47 |
| RGB Gain → Blur/Sharp −0,57 → Duotone, sửa cuối | 3840×2160 | 306 → 71 | 36 → 15 | 36 → 17 |
| Cùng chuỗi, sửa cuối | 6000×4000 | 835 → 165 | 102 → 45 | 106 → 47 |
| Blur/Sharp dương, sửa Strength | 3840×2160 | 2.023 → 1.001 | 1.571 → 621 | 1.574 → 626 |
| RGB Gain → Camera Shake → Displacement → Duotone, sửa cuối | 3840×2160 | 671 → 757 | 36 → 17 | 37 → 17 |

Chuỗi bốn layer GPU 24 MP khi sửa cuối giảm từ bốn draw xuống một. Upload ảnh giảm 1 → 0, readback giữ 1, tổng dữ liệu khung qua GPU giảm 192 → 96 MB. Một số lượt đầu chậm hơn. Phiên đo riêng 1080p không cache so với hồ sơ Engineering Hardening cho thấy chuỗi projection giảm từ 134,4 xuống 120,4 ms, số byte khung truyền giữa các môi trường giảm từ 49.766.400 xuống 16.588.800. Chuỗi toàn GPU không cache 11,3 → 12,6 ms, chuỗi spatial 224,8 → 224,7 ms. Đây là so sánh khác phiên.

Blur âm 24 MP giảm dung lượng bộ nhớ tuyến tính WASM 93,0 → 1,9 MiB. Đỉnh RSS quan sát được của cây Chrome 1.930 → 1.568 MiB. Box 4K giảm 159,6 → 127,9 MiB WASM và 1.083 → 1.052 MiB RSS. RSS lấy mẫu 160 ms, có thể cộng trùng trang dùng chung hoặc bỏ lỡ đỉnh ngắn. Bộ nhớ tuyến tính là dung lượng đã cấp. Hai phép đo đều không cho biết VRAM vật lý.

### Preset thực trên Worker 1080p

Mỗi lần gửi lại nguồn RGBA để vô hiệu cache. Đo cả gửi và nhận, không gồm encode. Mỗi preset có sáu ảnh khớp hash trước và sau.

| Preset | p50 trước → sau (ms) | Số đoạn WebGL2 + WASM trước → sau |
|---|---:|---:|
| Teal and Peach | 398,5 → 372,0 | 5 → 2 |
| Amber Print | 675,3 → 656,4 | 3 → 2 |
| Twilight | 2.469,1 → 2.505,0 | 2 → 1 |
| Mixed Media | 463,9 → 483,1 | 4 → 4 |

Trong 144 preset chạy thử ở 88×67, 11 preset đổi đường thực thi và 144 khớp digest. WebGL2 138 → 126 đoạn, WASM 399 → 397, 19 lượt CPU khác giữ nguyên. Danh sách ở ledger. Số đoạn không cho biết tỷ lệ thời gian GPU. Chỉ M3 Max được đo trực tiếp, giới hạn 32 MiB và lỗi GPU là phép thử cưỡng bức. Chưa có điểm phần trăm tương đương kiến trúc với sản phẩm khác.

## Tái lập

Từ bản web đã build, chạy tuần tự. Thay tên file kết quả cho mỗi lần mới. Để tái lập baseline dùng cùng script, trỏ tham số đầu vào thư mục app đã build ở revision gốc. Thêm đường dẫn JSON baseline sau JSON đầu ra để kiểm từng hash.

~~~sh
node tests/engine187.js
node tests/chrome186.js
node tests/residency187.js app .private/edit-new.json
node tests/residency187.js app .private/presets-new.json --presets
node tests/chrome184.js --measure --union
~~~

## Kiểm tích hợp

- 29/29 lệnh local. Tổng thời gian của các lệnh thành công 2.157,02 giây, gồm 1.370,92 giây cho 32/32 stage của `qa:full`. Lượt đầu ngắt sau hai biên nhận. Môi trường shell thay đổi nên runner từ chối resume. Chạy mới riêng bước 18 với mã `p187r-1798643236-full`, giữ bước 1–17 cùng source và artifact. Thời gian trên loại trừ lượt ngắt và lần từ chối resume.
- Rust 12/12, Node 394/394, không skip. 905 trường điều khiển có phản ứng ổn định. Qua kiểm lỗi GPU, khôi phục context, WASM, nguồn mới, alpha, nhóm, cache, Reset, Undo, crop, lịch sử và batch.
- 145 graph mở lại và 89 slot texture giữ nguyên digest. 16 cặp tải PNG thật, cùng input và graph, khớp RGBA giữa web, HTML và baseline. Các đối chứng này chỉ kiểm hồi quy nội bộ.
- 544 mục trong manifest nguồn. Build lại sau npm ci khớp cả 372 tệp đã khóa. Raster.html tăng 16.011 byte lên 98.402.669 byte, SHA-256 `dd22263866562b225b5d5c7082c9ab8584655e8ea325a9656e4a0a985314d536`. WASM tăng 10.488 byte lên 265.599 byte. Không commit, push, deploy hoặc chạy CI từ máy.

### Chuyển nguồn 4K và 24 MP

Lượt tích hợp riêng trước và sau đo đỉnh RSS lần lượt 2.636 và 2.915 MiB. Vì số đo này khác phiên, kiểm thêm sáu lượt Chrome riêng theo thứ tự A/B/B/A/A/B, A là HTML đã khóa trước sửa. Mỗi lượt chạy `tests/mediaHardening.js` với cùng bốn ảnh, tám lần chuyển nguồn, Crop trước decode, chuyển nhanh, xuất ZIP và New. Cả sáu lượt qua và giữ nguyên hash ảnh xuất.

- Trung vị đỉnh RSS 2.987,42 → 2.984,80 MiB. Hai dải quan sát 2.941–3.090 và 2.583–3.101 MiB chồng lấp. Không có bằng chứng giảm rõ tổng RAM khi chuyển ảnh.
- Trung vị thời gian chuyển ảnh theo phiên 367,29 → 385,95 ms, tăng 18,66 ms. Sau New, backing storage 100,04 → 100,07 MiB. Mẫu nhỏ chưa tách được chi phí decode, khởi tạo Worker và thu gom bộ nhớ. Chưa kết luận nguyên nhân. Đo thêm trên thiết bị thứ hai nếu cần chốt độ trễ chuyển ảnh.
