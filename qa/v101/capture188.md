# Raster CAP188 · GPU, Rust và bộ nhớ khi đổi ảnh

Mốc so sánh là checkout main `158a51a` kèm patch CAP187 chưa commit, manifest `f5829dfd`, HTML `dd222638`. [Ledger](ledger188.json) ghi SHA đầy đủ, thiết bị, backend, thời gian và các bước kiểm. Không thay UI, graph lưu, preset, thông số, revision effect, golden hoặc mặc định Auto.

## Phạm vi thực thi

- Rust tính thứ tự thực thi khi group lồng nhau. Group Normal 100% không có mask được thay bằng các lệnh con trong kế hoạch render. Graph lưu vẫn giữ nguyên cấu trúc.
- Với nguồn đục và các phép biến đổi độc lập từng kênh đủ điều kiện, Rust lập bảng tra qua group, giữ lần lượng tử hóa ở từng layer. Có thể ghép blend và opacity. Gradient ngang không đổi theo chiều dọc nên Rust tính trọng số một lần mỗi cột, dùng compositor hiện có cho 256 mức đầu vào. WebGL2 lấy kết quả trực tiếp từ bảng theo cột, không cần đọc cả ảnh ra giữa các layer. Đổi nguồn hoặc thu nhỏ sâu sẽ thu hồi bảng quá lớn.
- Đường này giới hạn cho các nhánh đủ điều kiện của #2/3/5/7/8/15. Mask Gradient theo cột cần chiều cao ít nhất 256, toàn khung vừa ngân sách, texture vừa thiết bị. Alpha hỗn hợp, mask Shape, Range, Gradient xoay và phép toán ghép kênh giữ đường tách nếu cần. Lỗi sau draw đã được ép thử, WASM phục hồi từ nguồn nguyên vẹn và lượt sau dùng lại được GPU.
- Gaussian #72 dùng vòng đệm hàng ngang Float32 và tổng dọc Float64 theo đúng thứ tự cũ, giữ border và alpha. Rust không cần lưu cả mặt phẳng RGB trung gian ở bán kính thông thường. JS vẫn điều phối tài liệu, asset, palette, Canvas và các đường tương thích. GPU chưa chạy liên tục qua mọi loại layer.
- Khi không có layer và đang vẽ preview đã ổn định, dùng luôn RGBA gốc hoặc crop hợp lệ. Lần thêm effect đầu vẫn khởi động Worker với nguồn riêng. Canvas tránh cấp phát trung gian kích thước cũ × mới. Đối với PNG 8-bit RGBA không interlace chỉ gồm IHDR/IDAT/IEND từ 4 MP, giải nén theo luồng vào vùng nhớ giới hạn theo số hàng. Kiểm CRC và kích thước, hoàn tác năm bộ lọc tại chỗ, giữ nguyên RGB ẩn. Ảnh gắn profile, PNG khác và JPEG tiếp tục dùng decoder cũ.

## Số đo

Apple M3 Max, Chrome 159.0.8154.113, ANGLE Metal. Cùng dữ liệu và graph, một lượt render đầu, năm lần sửa riêng biệt sau đó. p95 là giá trị lớn nhất trong năm mẫu. Thời gian render graph không bao gồm decode nguồn, đóng gói PNG hoặc khởi động trình duyệt. Xem riêng phép đo chuyển ảnh phía dưới.

| Graph | Kích thước | Lượt đầu, ms | Sửa cuối p50, ms | Sửa cuối p95, ms | Dung lượng WASM, MiB |
|---|---|---:|---:|---:|---:|
| Group lồng | 6000×4000 | 538 → 128 | 44 → 38 | 53 → 39 | 1,1 → 1,1 |
| Group Screen + Gradient | 1920×1080 | 124 → 28 | 5,2 → 6,0 | 8,2 → 9,0 | 17,0 → 3,1 |
| Group Screen + Gradient | 3840×2160 | 395 → 57 | 15,9 → 16,1 | 18,9 → 18,4 | 64,5 → 4,9 |
| Group Screen + Gradient | 6000×4000 | 1.232 → 128 | 977 → 40 | 1.015 → 44 | 184,2 → 7,0 |
| Curves → Gaussian → Duotone | 3840×2160 | 1.160 → 918 | 16,9 → 14,6 | 20,5 → 15,0 | 127,8 → 33,6 |
| Curves → Gaussian → Duotone | 6000×4000 | 3.644 → 2.991 | 40,2 → 45,6 | 44,1 → 51,6 | 367,4 → 93,8 |

Ở graph Gradient 24 MP, CAP187 có ba đoạn WebGL2 và một lần compositing WASM. CAP188 có một đoạn WebGL2. Lượt đầu giảm ba cặp upload/readback xuống một, lưu lượng khung GPU 576 → 192 MB và bỏ 288 MB truyền qua WASM. Bảng tra và thông số đầu tốn thêm khoảng 6,17 MB. Sửa cuối chỉ cần một draw, không upload lại nguồn, đọc về 96 MB. Đỉnh RSS quan sát 2.641 → 1.405 MiB. Graph Gaussian 24 MP chậm hơn ở lần sửa cuối khi blur được cache. Không suy tốc độ này cho mọi graph.

Worker thực 1080p với nguồn nạp lại, trung vị năm lần sau lần khởi động. Teal and Peach 345 → 328 ms, Amber Print 652 → 557 ms, Twilight 2.395 → 2.101 ms, Mixed Media 427 → 415 ms. p95 Twilight 2.449 → 2.511 ms. Đường backend của 144 preset trong tập Worker không đổi, vẫn có 126 đoạn WebGL2, 397 đoạn WASM và 19 đoạn CPU. Mức giảm truyền lớn nhất đo trên graph có group do người dùng tạo.

Ba cặp offline luân phiên A/B, B/A, A/B. Mỗi lượt nạp bốn PNG 4K và 24 MP, Crop sớm, Undo/Redo, tám lần chuyển ảnh, đổi nhanh, xuất ZIP và New. Trung vị các trung vị chuyển ảnh 391,62 → 82,98 ms. Trung vị đỉnh RSS khi chuyển 2.977,64 → 2.563,03 MiB. Bản thử chỉ bỏ Worker cho graph trống có RSS tăng 3.160 → 3.356 MiB nên đã bổ sung giải nén theo luồng trước khi chốt. Sau New, backing storage khoảng 100 MiB cả hai bản. RSS của cây Chrome có thể tính trùng trang dùng chung hoặc bỏ lỡ đỉnh ngắn. Đây không phải VRAM. Chưa đo cùng mức cải thiện trên JPEG, ảnh có profile, graph chứa effect khi đổi ảnh hay thiết bị khác.

## Tái lập

Chạy tuần tự từ web build đã có WASM, dùng đường dẫn kết quả mới. Xem thêm [CAP187](capture187.md). Thêm file JSON baseline tương ứng sau tên JSON mới và trước cờ để kiểm từng hash.

~~~sh
node tests/engine188.js
node --test tests/io188.test.js
node tests/residency187.js app .private/edits-new.json
node tests/residency187.js app .private/groups-new.json --graph
node tests/residency187.js app .private/presets-new.json --presets
node tests/chrome184.js --measure --union
node tests/mediaHardening.js Raster.html .private/media188
~~~

Bằng chứng cục bộ trong `.private/engine188`. 156 ảnh benchmark, 206 ca bổ sung, 39 ca GPU CAP187, 26 ca Chrome CAP186 và 144 Worker kiểm trên nguồn RGBA trong bộ nhớ trước bước tối ưu giải mã cuối. Đối chiếu hai manifest cho thấy chỉ thay I/O PNG, lock và test. Đo chuyển ảnh và tích hợp dùng bản cuối cùng.

## Nghiệm thu local

29/29 bước, 2.156,83 giây tổng thời gian chạy lệnh. 32/32 tác vụ qa:full có biên nhận PASS trong `p188-1798683044-full`. Rust 12/12 và Node 396/396, không skip. 905 trường trên 221 ID không có ca mất phản ứng hoặc bất ổn trong bộ kiểm. Đã kiểm Add, Reset, sửa, Undo/Redo, lưu và mở, Crop, chuyển ảnh và hủy batch. Không cập nhật golden từ kết quả mới.

| Đối chứng | Kết quả |
|---|---|
| Graph lịch sử và biến thể, lưu rồi mở lại trên fixture 53×37 | 145/145 khớp RGBA |
| Slot texture, cùng fixture và kiểm SHA/revision | 89/89 khớp RGBA |
| Chrome Worker trên bộ preset | 144/144 khớp RGBA |
| Benchmark 22 graph và 4 preset, 6 frame mỗi ca | 156/156 khớp hash RGBA theo cặp |
| PNG thật 480×640 | 16 cặp web/offline khớp sau giải mã và khớp CAP187 |
| 4K | PNG xuất ngay sau thao tác khớp bản đã render ổn định |
| PNG 3840×2160 và 6000×4000, graph trống | ZIP batch khớp nguồn sau giải mã, cả 6 lượt |
| PNG có alpha, chia IDAT, năm filter | Khớp decoder gốc, giữ RGB dưới alpha 0. Kiểm từ chối CRC sai, dòng sai, dữ liệu thừa/thiếu |

Đã xác minh lại 547 mục manifest nguồn `c7965591` và 372 mục release. HTML 98.416.711 byte, tăng 14.042 byte. WASM 272.364 byte, tăng 6.765 byte. SHA-256 HTML `38c7b208a6d2ce8b0d01a51551fe3a243715fd150e76dd2fd5321c82d853cbcf`. Chưa kiểm CI trên bản local hoặc thiết bị vật lý thứ hai. Kết quả là so sánh nội bộ với CAP187, không đo độ giống ứng dụng khác hoặc quy đổi thành phần trăm hoàn thiện kiến trúc.
