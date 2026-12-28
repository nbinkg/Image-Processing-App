# CAP160 · Noise và Dither có bảng màu cố định

Baseline `55ad3ccfc5653628485bd73e855b64faca386777`. [Ledger](ledger160.json) ghi hash, vùng đo, đường thực thi và thời gian. [Raster.html](../../Raster.html) và [bản web](../../dist/index.html) dùng cùng nguồn. JS vẫn là mặc định, đối chứng và đường dự phòng. Chọn `?rasterBackend=wasm` hoặc `?rasterBackend=webgl2` cho phiên chạy thử. Backend không được lưu vào project.

## Phạm vi chạy thực tế

| Lớp | WASM | Chế độ WebGL2 trên M3 Max | Đối chiếu Effect.app |
|---|---|---|---|
| #76 Noise v4, noiseTransfer | PASS_BACKEND_EXACT | WASM. Shader FP32 HOLD | Giữ kết quả thị giác và thống kê của CAP114. Size 3 hơi nhẹ |
| #30 Dither v5, Custom 4, Bayer 5, Perceptual 1, pitch 4, Invert tắt | PASS_BACKEND_EXACT | PASS_BACKEND_EXACT trong ngân sách, 4K dùng WASM | Hai ca solo cùng bảng màu Gameboy ROI_EXACT |
| Các nhánh khác của hai effect | JS | JS | Không mở rộng phạm vi đã duyệt |

Điều kiện chung gồm RGBA8 đục, tỷ lệ 1, Normal 100%, đang bật, không mask, đúng revision. Ảnh trong suốt, draft thu nhỏ, wrapper khác, Archived và marker lịch sử dùng JS. Không thay recipe, slider, preset hay cách lưu. Bảng trên chỉ nói về operator. Chưa có kết luận native mới cho nguyên preset.

- **Noise.** [Mã Rust](../../rust/raster-core/src/noise.rs) sinh từng hàng với số nguyên u32 wrap cả ở tọa độ âm và Seed + kênh. Các hàng đệm quay vòng theo bề rộng. Giữ f64 khi nhân và cộng, ghi f32 sau tổng ngang và sau từng tap dọc. JS cung cấp hệ số chuẩn hóa, vùng sáng, gain và ngưỡng nửa byte, khoảng 14,5 kB mỗi lớp. Không truyền trường hạt. Thử nghiệm [shader](../../tests/noise-gpu160.js) trên ảnh 503×257, Amount 3, Size 0,5, Chroma 0,46, Floor 0,02, Seed 27 làm kênh xanh dương ở (131,23) ra 252 thay vì 251. Chỉ một byte sai cũng loại nhánh này. Chưa cô lập được phép tính FP32 cụ thể gây lệch. Đã dừng ở lần thử đó.
- **Dither.** Dùng chung `staticPalette`, bảng gamma cho tổng 0–1020, thứ tự 16 pha và bốn tap giữa ô. Ô cuối lặp pixel mép. Khoảng cách so bằng dấu nhỏ hơn để giữ swatch đầu khi hòa. [WASM](../../rust/raster-core/src/ordered.rs) tính theo ô. [WebGL2](../../rust/raster-web/src/ordered.glsl) đọc bảng số hạng khoảng cách từng kênh 256×385 RGBA32I, cộng hai lần theo thứ tự JS và làm tròn về số chẵn khi hòa. Một bảng chiếm 1.576.960 byte. Dự trù cả bản Rust, staging, texture, buffer ảnh và trường scan khi chung chuỗi. Mốc 96 MiB là ngân sách xét nhận nhánh GPU, không phải giới hạn RSS của Chrome.
- **Inspector.** Chỉ ghi palette theo UID và khóa prefix sau khi cả đoạn trả ảnh thành công. Đã kiểm hai Dither khác swatch, đổi UID, mất cache palette, A→B→A, lỗi sau Dither trước #6 và mất context. Đoạn #5→#30→#6 dùng đúng một lượt tải ảnh lên và một lượt đọc về. Không tính hit cache hay fallback là thực thi GPU.

## Native và hồi quy

Dùng lại 14 PNG COMPLETE, gồm 11 Noise, 1 Base kiểm nguồn và 2 Dither. Không thu PNG mới. Đối chiếu SHA input, file xuất, RGBA, readback, crop và ROI trước khi đo. Chỉ đặt v4 trên bản sao graph Noise trong phép replay như [CAP114](capture114.md). Giữ nguyên manifest và dữ liệu gốc. Không chạy lại 73 ảnh của CAP159. Sửa riêng nhãn `disp130-grid/a108` trong [ledger159](ledger159.json) về NEAR theo [CAP130](capture130.md).

- Noise dùng Seed 27 ở Raster. Seed và frame native không biết. Trên ảnh 512×512, y < 416, RMS luma native/Raster lần lượt là Add 4,98/5,33, Fine 14,34/13,78, Coarse 14,12/13,08. Ở Size 3, tương quan ngang một pixel là 0,885/0,862. Ảnh có hạt khác vị trí. Đã kiểm lại Chroma 0/1, Floor 0,24/0,26 và Amount 3 trên vùng xám, màu. SHA và các thống kê của v4 giữ nguyên. [Đối chứng 1:1 local](../../.private/cap160/proof.png).
- Dither dùng `#0f0f0f #465d84 #93ca61 #f0f0f0` đúng thứ tự, Gamma 0,9, Strength 2, Step 3. Ảnh chart 512×512 so 512×416 và ảnh mù 432×576 so 432×448. Cả hai khớp RGBA trong ROI ngoài watermark. Chỉnh HEX, gamma hoặc strength trong cùng nhánh đã kiểm với JS, chưa có xác nhận native cho mọi chỉnh sửa.
- Trước khi sửa đã khóa 92 ca tổng hợp, gồm 80 Noise và 12 Dither. Kiểm 0,56→0,57, Seed 0/27/9999, Amount 0, 1×N, cạnh lẻ, tie và clamp. 122 ca ở chế độ WASM, 126 ở chế độ WebGL2, có cả ca bắt buộc quay về JS. 21 test riêng Noise/Dither qua.
- 51 preset, 56 slot bật, 349 lớp trong Worker. Ở chế độ WebGL2 có 57 đoạn GPU (66 lớp), 57 đoạn WASM (71 lớp), 212 lớp JS. Noise chạy WASM ở 38/40 slot, Shift 9,5% và Night Vision 19% chạy JS. Dither chạy GPU ở 1/16 slot là Gameboy Camera, 15 slot khác ở JS. Ở chế độ WASM có 84 đoạn WASM (137 lớp) và 212 lớp JS. Cả 51 kết quả khớp JS. 49 graph giao với CAP159 giữ nguyên trên cùng nguồn Worker.
- Trên Node, 51 preset × 3 nguồn khớp snapshot trước thay đổi sau khi mở lại. 30 phép so đã khóa gồm Echo, Pink, Crumpled, Paper Towel, Faded và ba đường Teal. Kiểm thêm 12 graph dùng stock. Echo Noise v1–3 và Gameboy Dither v1–4 đã lưu cho cùng RGBA với mã tại HEAD trên 3 nguồn, 21/21 phép so. Echo fresh giữ marker v4 từ HEAD. 78 PNG Chrome tải thật gồm 13 graph × web/offline × JS/WASM/WebGL2, 60 ca cũ không đổi. Kiểm cả Add, sửa slider và từng swatch theo UID, Reset, Undo, Save/Open và preview cùng kích thước.

## Đo trên Apple M3 Max, Chrome 159

Ảnh đục cùng nguồn, cùng graph #5 → #76 hoặc #30 → #6. Noise theo Add, Size 1, Amount 0,9, Chroma 0,8. Dither dùng đúng lớp Gameboy. Mỗi tổ hợp mở lạnh một lần. Mỗi slider bỏ hai lần khởi động rồi đo 20 thay đổi đầu chuỗi (Red) và 20 thay đổi cuối (RR), đến khi có khung full. Mỗi dòng gồm ba lần render và encode từ worker mới, năm lần tải PNG từ buffer đã có. Thời gian tính bằng ms, các cặp là p50 / p95. Với 3 hoặc 5 mẫu, p95 là giá trị lớn nhất. RSS là đỉnh lấy mẫu cộng các tiến trình Chrome, có thể đếm trùng bộ nhớ dùng chung.

| Graph | Cỡ | Chế độ | Mở lạnh | Lớp đầu | Lớp cuối | Render + encode | Tải từ cache | RSS MiB |
|---|---|---|---:|---:|---:|---:|---:|---:|
| Noise | 1080p | JS | 713,2 | 381,6 / 396,2 | 204,8 / 209,9 | 712,8 / 724,0 | 384,5 / 402,5 | 1499 |
| Noise | 1080p | WASM | 514,0 | 122,0 / 124,2 | 21,6 / 23,4 | 544,9 / 551,0 | 390,8 / 406,1 | 1667 |
| Noise | 1080p | GL + WASM | 514,4 | 121,1 / 123,1 | 16,9 / 17,6 | 557,7 / 558,7 | 386,6 / 415,1 | 1744 |
| Noise | 4K | JS | 2163,0 | 1544,6 / 1591,9 | 781,1 / 894,9 | 2613,6 / 2615,4 | 1369,5 / 1393,8 | 2042 |
| Noise | 4K | WASM | 1313,4 | 459,4 / 487,4 | 65,9 / 77,5 | 1912,3 / 1914,8 | 1374,0 / 1390,8 | 2021 |
| Noise | 4K | GL + WASM | 1264,2 | 448,9 / 461,7 | 38,2 / 41,6 | 1874,3 / 1885,0 | 1364,2 / 1392,1 | 2180 |
| Dither | 1080p | JS | 626,3 | 247,9 / 254,5 | 199,7 / 206,1 | 452,1 / 453,6 | 144,8 / 152,6 | 1536 |
| Dither | 1080p | WASM | 380,1 | 23,3 / 24,7 | 18,6 / 19,9 | 227,4 / 228,2 | 141,9 / 144,7 | 1670 |
| Dither | 1080p | GL | 363,7 | 18,7 / 26,2 | 18,7 / 20,5 | 238,3 / 240,0 | 141,3 / 147,2 | 1739 |
| Dither | 4K | JS | 1648,1 | 971,5 / 1057,2 | 770,5 / 885,2 | 1501,5 / 1522,7 | 369,5 / 393,9 | 2009 |
| Dither | 4K | WASM | 847,1 | 69,5 / 73,9 | 52,7 / 59,8 | 654,0 / 655,3 | 372,8 / 391,6 | 2301 |
| Dither | 4K | GL + WASM | 847,4 | 79,4 / 84,6 | 37,9 / 46,6 | 699,9 / 702,0 | 369,9 / 380,0 | 2422 |

Trên 1080p, Dither chạy một đoạn GPU, 16.588.800 byte giao tiếp ảnh cho lượt đầu. Chỉnh lớp cuối chạy lại cả đoạn 20/20 lần. 11 dòng còn lại đều tái dùng prefix 20/20 lần khi sửa lớp cuối. Với chuỗi WASM, khi lớp cuối đang được chọn, cả hai graph tách trước #6. Hai đoạn sao chép tổng 33.177.600 byte ở 1080p và 132.710.400 byte ở 4K. Noise ở chế độ GL và Dither 4K đều đi GL → WASM → GL. Tổng giao tiếp ảnh cả ba đoạn là 49.766.400 byte ở 1080p hoặc 199.065.600 byte ở 4K. Con số truyền cộng dồn khác với bộ nhớ cần giữ đồng thời.

Dither 4K dự tính 138.489.856 byte cho nhánh GPU, vượt 96 MiB. Nhánh hỗn hợp chậm hơn WASM khi sửa lớp đầu và khi render kèm encode, nhanh hơn khi sửa lớp cuối. Noise ở cả hai cỡ không có lợi thế rõ rệt so với WASM cho chỉnh lớp đầu. Không có cơ sở để đổi mặc định. Bộ đo không tách riêng thời gian encode khỏi các khâu khác, chưa kiểm GPU thứ hai.

Tổng cộng 480 lần chỉnh sau khởi động, 36 lần tính lại từ worker mới và 60 PNG tải từ cache. Lần đầu đo 4K Noise bị chặn ở helper dành cho ảnh native vì file thật nặng 14.444.680 byte. [Harness](../../tests/bench156.js) kiểm giới hạn theo kích thước ảnh local, PNG signature, CRC, RGBA8 và đối chiếu hash. Giữ nguyên giới hạn 8 MiB của receipt native. Đã dùng lại ba dòng 1080p rồi chỉ đo lại phần 4K. Không tính lượt bị ngắt vào mẫu latency.

## Tái lập

Dùng toolchain của repo và chạy tuần tự. Sau `npm run build` dùng lại đúng dist, WASM và HTML. Script đối chứng chỉ chạy với kho QA riêng có sẵn. Build thông thường không cần kho này.

```sh
cargo test --locked -p raster-core
npm test
npm run build
node tests/wasm156.js
node tests/pilot156.js --fields
node tests/receipts160.js
node tests/export156.js
node tests/bench156.js --noise
node tests/bench156.js --ordered
```

Đặt `RASTER_PROOF` tới một đường dẫn JSON riêng cho mỗi lệnh Node cần lưu số liệu. Với `tests/receipts160.js`, ảnh ghép được ghi cạnh JSON trong thư mục riêng tư. Để kiểm phản ví dụ riêng, chạy `node tests/noise-gpu160.js`. Shader này không đóng gói trong app.

## Kết quả tích hợp

[CI #66](https://github.com/nbinkg/Image-Processing-App/actions/runs/52209563767) thành công trên baseline `55ad3cc`. CAP160 đang ở working tree. Đã chạy một lượt 27/27 lệnh local theo workflow trong checkout riêng, không mang theo `.private` hoặc thư mục generated. Tổng 1.273,57 giây, gồm 10 test Rust, 321 test Node, build, kiểm Chrome, offline và một lần `qa:full` 936,21 giây. Kiểm Worker đối chiếu 221 cặp preview/PNG mỗi nguồn trên Offset, Orbital, Atlas3. CORE có 894 trường, 0 mất phản ứng, 0 bất ổn. Cả hai file active6/options6 khớp từng byte với CAP159, gồm 60/24 NODE_DIFFERENCE đã biết. Kite và Tidal đều có 17/17 preview khớp PNG và Receipt vẫn khác Node. Native ở checkout sạch là BLOCKED_REFERENCE. Kết quả riêng của 14 PNG local được lưu trong ledger.

Đối chiếu riêng mất 2,64 giây cho các receipt, 4,37 giây cho 51 graph trong Worker, 17,98 giây cho Node và các graph khóa, 143,25 giây cho kiểm 78 PNG và thao tác editor. Thời gian benchmark đã ghi cả lần ngắt 4K trong ledger. Cụm Noise 1080p và lượt 4K bị ngắt mất 111,23 giây, chạy tiếp 4K mất 135 giây và Dither hai cỡ mất 104 giây.

Đã so lại 441 đầu vào và 368 file dist. SHA-256 của HTML bắt đầu bằng `6258f75f`, của WASM bằng `38d5884a`, của danh sách file web kèm hash bằng `1ba8f2ce`. HTML 38.230.967 byte (+14.975), web 36.342.233 byte, WASM 95.540 byte (+9.833). Không có stock mới. Dữ liệu QA riêng của CAP160 khoảng 3,8 MiB, gồm một ảnh ghép 1:1. Checkout đo riêng khoảng 1,3 GiB được giữ nguyên. Không xóa cache, không thay đổi workflow CI.
