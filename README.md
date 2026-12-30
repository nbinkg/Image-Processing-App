# Image-Processing-App

## Raster · Trình sửa ảnh tĩnh offline

Mở [Raster.html](Raster.html) trực tiếp bằng Chrome desktop. Tệp tự chứa Worker, WASM và stock, dùng được khi tắt mạng. Chỉ cần tệp này để dùng offline. Bản web nằm ở `dist/` sau khi build.

**Mốc hiện hành** dùng package 1.0.1, graph 11 và renderer `raster-11`. CAP186 là baseline kỹ thuật. Các mục 1.01 trở về trước bên dưới là hồ sơ lịch sử. Chưa phát hành bản mới trong đợt bảo trì này.

### Phát triển và dựng lại

Dùng Node 24, npm, rustup và [toolchain đã khóa](rust-toolchain.toml). Cần wasm-bindgen CLI 0.2.100. Từ thư mục gốc chạy các bước dưới đây, bỏ qua cài công cụ nếu đã có đúng phiên bản.

```sh
rustup toolchain install 1.88.0 --profile minimal --target wasm32-unknown-unknown
cargo install wasm-bindgen-cli --version 0.2.100 --locked
npm ci
npm run build
npm run dev
```

Vite in URL loopback. Prebuild, predev và pretest tự tạo WASM. Không cần dữ liệu QA riêng để build. Auto chọn WebGL2 khi phù hợp và hỗ trợ Rust/WASM, Canvas và JS tương thích. Không yêu cầu GPU để mở file.

[Kiến trúc](docs/engineering/ARCHITECTURE.md) · [Cách kiểm và bàn giao](docs/operations/HANDOFF.md) · [Kết quả bảo trì](qa/v101/hardening.md) · [Cách dùng](#thử-một-vòng)

### Các mốc trước · Raster 1.01

[Báo cáo 1.01](qa/v101/README.md) · [Tra 221 ID](qa/v101/index.html) · [Bảng CSV](qa/v101/matrix.csv) · [Từng prefix](qa/v101/prefix.png) · [12 kiểu kính](qa/v101/stones.png)

Trong Effects → Presets, tìm **BridglandDamnman** ở thư viện mặc định để thêm nhóm bốn layer từ Teal and Peach v0.1. Teal and Peach Match và Raster Original vẫn có riêng. Các project cũ giữ xử lý tương thích đến khi bạn Reset từng effect. Khi xuất hàng loạt, Esc hoặc **Stop after current** chờ ảnh đang xuất, **Force stop** ngắt ngay và giữ ảnh đã hoàn tất.

[Báo cáo Raster 1.0](qa/v10/README.md) · [Tra 220 ID offline](qa/v10/index.html) · [Ảnh theo từng layer](qa/v10/prefix.png) · [CSV](qa/v10/matrix.csv) · [Mốc 0.9](qa/v9/README.md)

Match 1.0 cập nhật thông số theo từng layer. Các công thức vẫn là xấp xỉ. Để tiếp tục project đã lưu, mở file cũ và lưu bản chuyển đổi thành file mới. Để thử công thức mới, thêm preset từ thư viện Match. Với Star Glow trên ảnh lớn, bản nháp hiện trước khi tính đủ mẫu. Chờ thanh tiến độ kết thúc để xem bản đầy đủ. Export dùng ảnh đủ độ phân giải.

Với Dither, chờ bản full hiện đủ màu, chọn màu rồi sửa qua bộ chọn màu hệ thống hoặc nhập `#rrggbb` hay `rgb(3, 42, 255)`. Lần sửa đầu giữ nguyên các màu còn lại và chuyển sang Custom. Undo để trở về Adaptive. Curves có Apply mode độc lập với blend của layer.

[Báo cáo Raster 0.8](qa/v8/README.md) · [Đối chiếu 220 ID](qa/v8/runs/qa8-31a17e4-04/index.html) · [Ảnh so sánh v1 đến v8](qa/v8/history/index.html) · [Thời gian đo](qa/v8/timings.md)

Trong Effects, chọn **Raster Original · v1 recipes** rồi thêm **Teal and peach** để dùng công thức đầu. Thử [project có ảnh](samples/Teal-Original-v8.project.json) hoặc [preset không ảnh](samples/Teal-Original-v8.preset.json). Original dùng 142 công thức được chuyển sang engine mới, một số khác v1. Profile **Effect.app Match · approx.** có 143 công thức xấp xỉ. Đổi profile chỉ đổi thư viện để thêm look tiếp theo. Curves thêm mới và Reset giữ nguyên màu. Với các lớp có dữ liệu panel, có thể thử điểm Curves hoặc bước Dither quan sát được trong Inspector rồi Undo.

[Báo cáo 0.7](qa/v7/README.md) · [220 ID](qa/v7/runs/qa7-05a2c4b-02/index.html) · [Báo cáo 0.6](qa/v6/README.md) · [Đối chiếu 220 ID](qa/v6/runs/qa6-7966d31-01/index.html) · [Báo cáo 0.5](qa/v5/README.md) · [Báo cáo 0.4](qa/v4/README.md) · [Lịch sử 0.3](qa/v3/README.md) · [Phím tắt](qa/v3/shortcuts.md). Nút **?** mở bảng tra. ⌘S mở Export PNG/JPEG và ⌘⇧S lưu project trên Mac. Raster gán Ctrl trên nền tảng khác, chưa kiểm Windows.

Inspector có nhóm thu gọn và tab cho kênh, góc hoặc bản mực. Trên điện thoại, chạm hàng Layer để mở Blend, Opacity và Masks. Tìm preset có một effect bằng cách nhập `fx:halftone` trong ô tìm preset. Khi mở file v1–v7, Raster 0.8 chuyển thành bản sao. Giữ bản gốc vì renderer mới có thể đổi hình.

### Thử một vòng

1. Thả một hoặc nhiều PNG/JPEG, hoặc dùng **Add**. Lần nhập đầu khi chưa sửa demo sẽ đặt ảnh đầu tiên vào stack trống. Chọn từng ảnh trong **Media** để thử cùng công thức. Mỗi ảnh nhớ crop trong phiên. **New project** có xác nhận để làm trống cả khay và stack.
2. Vào **Effects**. Trên desktop, mỗi lần bấm preset thêm một nhóm phía trên. Mở mũi tên trong **Layers** để chọn con. Trên màn hình hẹp, thử nhiều look trong cùng picker, dùng ✓ để chốt một look, rồi mở lại nếu muốn chồng thêm.
3. Inspector đi theo hàng đã chọn. Dùng mắt để ẩn, kéo trong nhóm hoặc dùng mũi tên để đổi thứ tự, dùng **Move to** để chuyển nhóm. Trong **Masks**, thêm Shape, Gradient, Range hoặc Color. Chọn hàng con để chỉnh, bấm View mask để soi vùng đỏ. Shape và Gradient có tay nắm trên canvas. Operation áp dụng trong phạm vi chủ sở hữu, từ mask thêm trước tới mask thêm sau. Range Hue hỗ trợ chọn qua mốc 0. Combined giao ba dải Lightness, Saturation và Hue. Chọn Circle để giữ tỉ lệ hình học khi đổi khổ ảnh.
4. Dùng **Compare**, **Crop** và **Export** cạnh canvas. Cancel trong Crop bỏ bản thử. Chờ nhãn Draft biến mất để soi 1:1. PNG là RGBA8, chế độ phủ giấy có thể làm đục. JPEG ghép lên màu nền đã chọn, mặc định trắng. Shift-click để chọn dải trong Media hoặc đánh dấu từng ảnh rồi **Export (n)** để tải ZIP theo thứ tự chọn. Raster chia phần khi tổng dung lượng file trong phần sắp vượt 512 MiB. Esc hoặc Cancel dừng sau ảnh hiện hành, giữ file đã xong. Mỗi file lỗi có dòng Retry riêng. Khi xuất một ảnh, chọn PNG hoặc JPEG cạnh canvas trước khi mở Export.
5. **Save project** tải JSON có nguồn hiện hành, crop, layer, mask, scan đang dùng và selection. **Open** mở lại hoặc yêu cầu gắn lại nguồn/scan bị thiếu. Khay ảnh khác, undo và trạng thái thu phóng chỉ có trong phiên. **Save JSON** trong thư viện chỉ lưu công thức. Khi chuyển công thức có scan qua phiên khác cần gắn lại scan. Dấu sao và **My presets** lưu trong localStorage của trình duyệt. Bookmark ở Layers lưu cả stack, **Update** chỉ ghi nhóm preset tương ứng. **Duplicate** tạo bản sao riêng. Để chuyển máy, tải tệp JSON.
6. Thử [Riso Print v7](samples/Riso-Print-v7.project.json), [Faded Copy](samples/Faded-Copy-v7.preset.json), [Teal and Peach](samples/Teal-and-Peach-v7.preset.json) và [Shift](samples/Shift-v7.preset.json). Instant Film nằm trong Effects. Các stock Raster và vật liệu Relief là bản thay thế tự tạo. Update trong My Presets giữ opacity, blend và mask của nhóm. Retry trong batch tải ZIP riêng cho phần thành công mới.
7. Kiểm file cũ với [project Echo v6](samples/Echo-v6.project.json), [preset Shift v6](samples/Shift-v6.preset.json) và [KITE](samples/kite6.png). Các mẫu cũ gồm [project Echo v5](samples/Echo-v5.project.json), [preset Shift v5](samples/Shift-v5.preset.json), [project Echo v4](samples/Echo-v4.project.json), [preset Shift v4](samples/Shift-v4.preset.json), [project Echo v3](samples/Echo-v3.project.json), [preset Shift v3](samples/Shift-v3.preset.json), [project Echo v2](samples/Echo-v2.project.json), [preset Abstract Comics v2](samples/Abstract-Comics-v2.preset.json), [project v1](samples/Fluxform.project.json) hoặc [preset v1](samples/Shift.preset.json). Khi mở file v1/v2/v3, xác nhận chuyển bản sao sang graph v4. File gốc và preset lưu sẵn được giữ nguyên. Các thay đổi thuật toán có thể làm ảnh khác bản render cũ.

### Kiểm tra

- `npm test` kiểm cơ chế, alpha, thứ tự, graph và migration. Không có gói handoff thì test dùng ảnh tổng hợp từ script.
- `npm run e2e` chạy Chrome qua Vite. `npm run offline` chạy cùng luồng với file HTML đã build và tắt mạng. Dùng Chrome desktop đã cài, hoặc đặt biến CHANNEL cho Playwright.
- `npm run editor` chạy luồng nâng cao, 4K và so PNG tải về. `node tests/editor.js --offline` kiểm phần editor trên bản HTML.
- `npm run qa` kiểm hash renderer đã khóa, probe, render, khôi phục, Worker và sinh bảng. `npm run workers` chỉ chạy so preview với PNG trên ba ảnh tự tạo. `tests/catalog.js` cần cùng RASTER_RUN với Worker. Dùng `npm run qa:full` để chạy cả catalog và stress cùng một run ID. Xem [chi tiết QA](qa/v8/README.md) trước khi chạy lại.
- Các lệnh cần bằng chứng riêng đọc `effect-still-codex-handoff-v2-qa/` ở cạnh app. Thư mục này nằm ngoài Git, không phân phối. Không có API key hoặc máy chủ production. Giới hạn hiện hành là 24.000.000 pixel, cạnh tối đa 16.384 px và 64 MiB mỗi ảnh. Project có giới hạn 256 MiB cả khi lưu và mở, chỉ lưu nguồn hiện hành và scan cần dùng.

Nguồn hình mẫu, texture thủ tục và thumbnail do dự án tự tạo bằng [art.js](scripts/art.js), [fixtures.js](scripts/fixtures.js), [holdout3.js](scripts/holdout3.js), [holdout4.js](scripts/holdout4.js), [holdout5.js](scripts/holdout5.js), [holdout6.js](scripts/holdout6.js), [stages8.js](scripts/stages8.js) và [thumbs.js](scripts/thumbs.js). Có thể dùng lại các ảnh tự tạo trong samples để kiểm Raster. Không đóng gói font, LUT, scan hay hình tham khảo của hãng. Thư viện runtime có [thông báo bản quyền](THIRD_PARTY.txt).
