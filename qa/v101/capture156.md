# CAP156 · Rust/WASM và WebGL2 cho Raster

Baseline `3fa1386c250c9117ae25bdcd4ba74012cf45c64f`. [CI #62](https://github.com/nbinkg/Image-Processing-App/actions/runs/52155254854) của baseline đã SUCCESS. [Ledger](ledger156.json) lưu hash và phạm vi, [bảng 1:1 local](../../.private/cap156/proof.png) dùng crop trong ROI. Chưa phát hành.

## Quyết định

Pilot qua gate bắt buộc #5 và #6 trên Chrome 159, Apple M3 Max, ANGLE Metal. Đã mở rộng có điều kiện. Giữ **bốn operator opt-in**. #4 và #14 tiếp tục chạy JS sau khi tìm được phản ví dụ. Không đổi thuật toán màu của JS, preset, giao diện, schema graph hay revision đã lưu. Không thay mặc định trước khi Nam nghiệm thu.

| Operator | UI và phạm vi đã đo | Native solo đã dùng lại | Backend của bản giao |
|---|---|---|---|
| #5 v2 Color Balance | Zone All, Keep Luma OFF, Gamma 0,2–5. RGB −1…1 và Gamma bước 0,01. Heatwave, Washed Green, Add/Reset CAP153 | 3 ROI_EXACT | Rust native, WASM, GPU. LUT 768 byte, làm tròn nửa lên. Gamma cũ dưới 0,2, Keep Luma, zone khác và không marker về JS |
| #6 Color Matrix | 9 hệ số và 3 offset −2…2 bước 0,01. CAP119 Add/Edit, basis, holdout. CAP141 Normal 50% và A rồi B | 4 solo PASS thị giác, max 1 mức. Hai phép thử wrapper ROI_EXACT | Affine f64, làm tròn nửa về số chẵn. Trị tuyệt đối hệ số khác 0 dưới 1/128 về JS. A opacity 50% đi JS, B đủ điều kiện đi GPU |
| #3 Exposure | EV 1,47. Gamma 2,2 và 1. GamutMapping 0, Reinhard và ShowClipping tắt | 2 ROI_EXACT | LUT gain encoded. Giữ JS cho các nhánh còn lại |
| #7 v2 Levels | RGB và Luma Only, midpoint, đảo bằng hai đầu mút, Invert tắt | 6 ca CAP126, 3 ROI_EXACT, 3 max 1 mức. MAE cao nhất 0,285/255 | LUT RGB. Shader luma riêng tính R + 2G + B, tra theo 1.021 mức và mã kênh gốc. Invert, hai mốc input trùng nhau và graph cũ về JS |
| #4 v2 Hue/Saturation | Năm ca CAP147–148 gồm Preserve, Invert và ảnh thật | 3 ROI_EXACT, 2 max 1 với JS | **HOLD**. Hue 0, Sat 1,4, Preserve bật, Invert tắt. (211,61,161) → JS (248,39,178), GPU thử (248,38,178) |
| #14 v2 Monochrome | Ba ca CAP146, Normalize bật, trọng số có dấu và Tint | 2 ROI_EXACT, ảnh thật max 1 với JS | **HOLD**. Weights (0,30, 0,59, 0,11), Normalize bật, trắng. (200,55,255) → JS 120, GPU thử 121 |

Hai lỗi thuộc đường shader highp gần ranh giới làm tròn, đã gỡ hai unit. Không hạ tolerance. Giữ hai pixel tối thiểu trong [test](../../tests/capture156.test.js). Thử nghiệm chỉ phân biệt được kết quả số, chưa cô lập phép làm tròn riêng lẻ của driver. Không mở rộng công thức từ #6 sang #4/#14.

**Bốn kết luận riêng.** Panel chỉ được xác minh ở readback đã lưu. Chưa nghiệm thu toàn miền, enum, phụ thuộc control, mọi Add/Reset hoặc Archived. Native có 25 PNG dùng lại, 0 mới, gồm 15 ROI_EXACT và 10 ca tối đa 1 mã RGB, không tính watermark. Hai ca cuối của #6 gồm wrapper. Dùng lại đúng PNG, state, size, source SHA và ROI. Không chọn frame thuận lợi. Nội bộ chỉ chấp nhận RGBA trùng từng byte trong ca đã chạy. **0 preset mới được chứng minh khớp toàn stack native**. Replay consumer và PNG tải thật là kiểm tương thích nội bộ.

## Kiến trúc và cách chạy

- [raster-core](../../rust/raster-core/src/lib.rs) không phụ thuộc trình duyệt. [raster-web](../../rust/raster-web/src/lib.rs) giữ WebGL2, wasm-bindgen và shader riêng. [Descriptor và executor](../../app/src/pilot.js) đọc operatorFlags, không tạo marker mới cho #3/#6. JS giữ quyền giải quyết recipe, crop, mask, wrapper, Worker, publish token và PNG.
- Opt-in bằng `?rasterBackend=webgl2` hoặc `?rasterBackend=wasm` trên URL web hoặc file Raster.html. Mở bình thường giữ đường cũ, kể cả xử lý draft trước đây. Có thể xem `document.querySelector("#frame").dataset.passes` để phân biệt CPU, WASM, WebGL2, fallback và hit. Không lưu lựa chọn backend vào project.
- Chỉ nhận layer opaque RGBA8, Normal 100%, không mask, đúng revision, vừa giới hạn thiết bị và 12.582.912 pixel. Không đi xuyên group, layer không đủ điều kiện hoặc debug. Hai texture RGBA8 tái sử dụng, đổi size giải phóng cặp cũ. Tối đa 96 MiB cho hai ảnh, bảng tra riêng có giới hạn. Mỗi layer một pass ghi RGBA8. Một upload và một readPixels cho mỗi chuỗi đủ điều kiện. Program theo id/revision/variant, format cố định. Sửa slider cập nhật bảng tham số.
- #6 GPU dùng 12 × 256 tích đã tính f64 trong Rust. Shader cộng theo đúng thứ tự offset → R → G → B bằng ba phần số nguyên Q60, làm tròn về độ chính xác binary64 sau từng phép cộng. Xử lý riêng nửa đơn vị ở đầu ra. Bảng 49.152 byte mỗi lần đổi ma trận. #7 luma dùng 261.376 byte. WASM CPU sao chép buffer JS để bảo toàn đầu vào rồi bindgen copy vào và ra bộ nhớ WASM. WebGL2 nhận view JS trực tiếp, vẫn phải upload/readback và có các bản sao của Worker hoặc canvas.
- Fallback bỏ toàn bộ kết quả dở dang, vô hiệu hóa namespace và chạy JS từ input chuỗi. Đã kiểm lỗi GL giữa hai pass, mất và phục hồi context thật, resize, đảo thứ tự, đổi nguồn, Undo, A/B/A, warm hit và tách CPU/GPU. Không đưa SwiftShader vào số GPU. Không xác nhận thiết bị khác, HDR hoặc 6K.

Dùng Node 24, Chrome, rustup và wasm-bindgen CLI đúng version. Trên máy QA hiện tại có thể chạy `source .private/cap156/env` tại root để chọn toolchain cục bộ. Checkout khác cài toolchain độc lập như sau.

```sh
rustup toolchain install 1.88.0 --profile minimal --target wasm32-unknown-unknown
cargo +1.88.0 install --locked wasm-bindgen-cli --version 0.2.100
npm ci
cargo test --locked -p raster-core
npm run build
node tests/wasm156.js
npm run qa:pilot
node tests/export156.js
node tests/bench156.js
```

Chỉ khi có receipt private, chạy `npm run qa:pilot -- --native` để xác minh lại. Biến `RASTER_PROOF` tùy chọn chỉ đến file JSON riêng cho từng lệnh test, thư mục cha cần tồn tại. Lệnh build dùng release --locked và bindgen --target web, nạp bytes đồng bộ khi opt-in. CLI do workflow cài được khóa SHA. [Giấy phép MIT](../../rust/LICENSE-wasm-bindgen) của wasm-bindgen/js-sys/web-sys nằm trong THIRD_PARTY và HTML.

## Hiệu năng

[Raw local](../../.private/cap156/bench.json) · [Phép thử](../../tests/bench156.js). App thật, mỗi kích thước và backend dùng Chrome riêng chạy tuần tự. PNG chart opaque cùng SHA theo kích thước, Color Balance mặc định → Color Matrix mặc định. Thao tác đầu cuối là Red và RR trên slider UI, phát input và change liền nhau. Hai lần làm nóng rồi 20 lần đo đến canvas full cho mỗi đầu. Không tính draft thay cho full. Không hit toàn frame trong các lần chỉnh. Thời gian gồm cập nhật UI và Worker đến khi vẽ xong, chưa đo thời điểm màn hình quét. Đơn vị ms.

| Size | Backend | Mở project lạnh ×1 | Đầu p50 / p95 / max | Cuối p50 / p95 / max | Render và encode mới p50 / max | Tải PNG frame sẵn p50 / max | Peak RSS MiB |
|---|---|---:|---|---|---|---|---:|
| 1080p | JS | 562,6 | 226,7 / 230,9 / 232,9 | 196,5 / 202,3 / 202,6 | 423,4 / 429,7 | 151,8 / 188,4 | 1503 |
| 1080p | WASM | 380,3 | 20,7 / 22,7 / 23,4 | 21,4 / 22,5 / 22,5 | 227,0 / 229,7 | 150,7 / 154,6 | 1666 |
| 1080p | WebGL2 | 396,3 | 16,8 / 19,9 / 20,3 | 17,1 / 18,0 / 22,9 | 233,1 / 235,3 | 152,4 / 157,6 | 1676 |
| 4K | JS | 1563,8 | 888,7 / 905,9 / 911,3 | 762,0 / 797,5 / 877,1 | 1400,7 / 1440,8 | 386,3 / 402,8 | 1983 |
| 4K | WASM | 846,2 | 60,7 / 68,1 / 69,2 | 60,4 / 64,0 / 65,7 | 646,6 / 648,4 | 405,5 / 408,2 | 2258 |
| 4K | WebGL2 | 775,4 | 39,7 / 45,1 / 46,8 | 39,6 / 42,4 / 43,5 | 630,6 / 631,9 | 385,2 / 401,8 | 2193 |

Mỗi hàng có 3 export từ Worker mới gồm decode, render, transfer, encode và đọc Blob. Thêm 5 lượt tải thực dùng lại full frame. Với n nhỏ, p95 theo nearest rank bằng max. Đã so bytes PNG vừa encode với file tải và kiểm RGBA sau giải mã. RSS lấy mẫu 250 ms trên cây Chrome, có thể đếm trùng trang shared và bỏ qua peak ngắn. Mức nhớ cao hơn JS. Thời gian mở gồm cả đọc project. Init WASM CPU 1,7 ms mỗi cỡ, khởi tạo kèm WebGL2 5,0 / 4,4 ms. Pass đầu gồm biên dịch hai program và xử lý ảnh 13,3 / 33,6 ms trong benchmark, driver có thể đã cache. Lần chạy shader đầu lúc nghiên cứu tốn khoảng 249 và 113 ms riêng từng operator trên 256².

Mỗi lượt upload + đọc về tổng 16.588.800 / 66.355.200 byte, chưa gồm tham số. EXT_disjoint_timer_query_webgl2 lấy bất đồng bộ 40 mẫu mỗi kích thước, bỏ kết quả disjoint hoặc context mất. GPU p50 / p95 khoảng 0,98 / 1,35 ms và 3,71 / 4,43 ms. Đây là thời gian GPU cho đoạn được query. Phần còn lại gồm kiểm alpha, đọc ảnh, chuyển dữ liệu, Worker và UI. Chưa có profile để chia chi tiết chi phí đó. Tải PNG khi có sẵn frame vẫn chủ yếu đi qua đường encode cũ.

Benchmark đo trước khi siết từ chối revision không rõ của #7 và định dạng lại JS. Binary WASM và đường #5 → #6 được đo giữ nguyên. Đã chạy kiểm chứng kết quả trên bản tích hợp sau cùng. Các số trên không dự báo tốc độ của một preset hỗn hợp có nhiều lần chuyển GPU/CPU.

## Kết quả theo lớp kiểm tra

- Gate đầu #5 và #6 đã qua 12 phép thử kernel, 25 ca chạy tăng tốc, 23 ca về JS, 9 đối chứng native cũ và 18 lượt tải PNG rồi mới mở rộng. Số dưới đây đã bao gồm ca lặp lại từ gate đầu.
- [Kiểm vi sai](../../tests/pilot156.js) sau khi chốt mất 6,49 s. 44 phép thử kernel gồm alpha 0/1/128/255. 65 ca graph thực thi WASM và WebGL2 cho đúng RGBA của JS trên máy đo. 101 ca không đủ điều kiện về JS đúng kết quả. Gồm ramp đủ 256 mã, RGB/CMY, near-neutral, nửa đơn vị, góc và thứ tự hai chiều. Khác biệt 1 mã ở #4, #14 đã đủ để loại hai bản thử khỏi backend. Các số 65 và 101 đếm ca thử, không đếm preset.
- Kiểm 65 slot bật của sáu operator trên 43 preset. Bốn operator giữ lại có 32/37 slot đủ điều kiện khi cô lập. Trong replay nguyên graph trên ba nguồn, 21/43 preset thực sự chạy ít nhất một đoạn WASM. Cả 43 khớp JS sau khi mở lại. 30 hash khóa (10 look × 3, gồm Kitsch lịch sử, Echo, Pink, Crumpled, Paper Towel, Faded, Static Grain và ba đường Teal) và 12 graph CAP155 × 2 nguồn gồm Contour và Hard Mix giữ kết quả cũ. Tổng replay 18,19 s. Không gán các lượt chạy WASM này cho GPU.
- [Chrome web và file offline](../../tests/export156.js) chạy 24,52 s. 24 PNG tải từ nút thật trên ba đường chạy, gồm thứ tự hai chiều, Archived #5 và chuỗi bốn pass. Kiểm Add/Edit/Reset/Undo, Save/Open, nhận dạng PNG, kích thước và RGBA đã giải mã. Không sửa graph lúc chuyển backend.
- [Bảng ảnh](../../.private/cap156/proof.png) gồm sáu cặp crop 360 × 122, hiển thị 1:1 ở 100%. Ảnh Raster lấy từ JS đã kiểm trùng hash toàn buffer với đường ghi trên ảnh. Không thấy khác biệt rõ ở mặt và vùng tối #5, mép vòng màu #6, ramp #3, highlight #7 và hai hàng CPU cuối. Bằng chứng từng ca và panel đại diện nằm trong ledger. Nhãn UI, step và disabled là ảnh chụp trạng thái đã đọc, không suy thêm miền chưa thử.
- SHA-256 của tập JS engine theo digest của lock.engine là `756961f5da037fe68e7e4cbaec5b10a96244cd238348a225722bb7e607bf27f0`. WASM 37.191 byte, SHA `bd6050abde2857362927fc7d3d9c436ea44bc72afbd2bf06178553b9d741ca83`. Glue 20.106 byte trước bundling. HTML 38.143.687 byte, tăng 64.946 byte so với CAP155. SHA `5ef9f826c4e1a910b63a1abb313f636d4313b48fb69f53f733ead8e22c80a6b8`. Ledger liệt kê từng module, shader, asset, lockfile, source và native receipt.

## Tích hợp và giới hạn

- [Workflow](../../.github/workflows/still.yml), [thời gian từng lệnh](../../.private/cap156/timing.tsv). Checkout tạm trên macOS dùng source hiện tại, thư mục target mới, không có .private hoặc file generated đầu vào. Đã cài công cụ build riêng trên máy. Hai test Rust và 321/321 test JS đạt, 0 skip. 27/27 lệnh local đạt sau sửa fixture, tổng thời gian các lượt đạt 1.276,92 s, trong đó qa:full 941,86 s. Chưa chạy GitHub Actions trên patch. Không dùng kết quả #62 cho patch.
- Lần đầu state6 dừng sau 3,08 s vì thư mục mô phỏng chỉ liên kết app và scripts. Lock mới đọc cả rust, Cargo.lock, Cargo.toml và rust-toolchain.toml. Đã liên kết đúng các đầu vào vào fixture. Ba state khác nhau đạt, ba phép tráo bị từ chối. Bước 19 chạy lại mất 5,20 s, sau đó kiểm tiếp 20–27. Không ghi lại golden. Lỗi thử phục hồi context được xử lý bằng cách chờ sự kiện loss trước khi yêu cầu restore. Kiểm riêng revision lạ của #7 đã bắt lỗi admission, giờ yêu cầu đúng v2.
- Build sạch trùng từng byte với workspace cho WASM, glue và HTML chính. Thử lại 24 lượt export trên bản build sạch trong 24,66 s, xác nhận đuôi file, Content-Type image/png trực tiếp ở Blob URL tải thật và RGBA không đổi. Đây là 24 ca đã nêu, không cộng thành 48 ca độc lập.
- [Kết quả CORE](../../.private/cap156/ci-cap156/core.json) gồm 221 ID, 894 field, không có noResponse hoặc unstable. 220 project và 220 PNG tải thành công, 1 mục motion khóa. 60 dòng NODE_DIFFERENCE của active6 (#29/43/73/74) và 24 của options6 (#43/73/74) trùng toàn bộ dữ liệu tương ứng CAP155. KITE và TIDAL đều khớp preview/download 17/17. Receipt còn khác Node như trước. Checkout sạch ghi BLOCKED_REFERENCE vì không mang theo ảnh riêng. Các con số native ở trên lấy từ replay riêng có receipt, không tái dùng báo cáo cũ để làm xanh checkout.
- Cache đĩa so backend, runtime, chất lượng, engine, decoder, font với graph dùng chữ, input, kích thước, tham số và file/pixel asset. Các test đổi runtime, binary, quality, decoded asset và file SHA đều miss. Cache hỏng hash bị chặn. Chưa thử thay driver thật. Cache cũ giữ nguyên. Đường prefix trong Worker dùng namespace backend, binary, renderer và epoch phục hồi.

## Dung lượng và khả năng dựng lại

KiB cấp phát theo du, các dòng con nằm trong tổng. Đo sau khi lưu proof và bỏ checkout tạm do CAP156 tạo, trước khi ghi nốt tài liệu.

| Thư mục | Trước | Sau |
|---|---:|---:|
| Worktree gồm .git | 5.536.728 | 6.310.764 |
| .git | 639.672 | 639.672 |
| node_modules | 137.964 | 137.964 |
| dist | 36.616 | 36.680 |
| .private | 4.415.560 | 5.189.068 |
| .private/capture/chrome | 520.128 | 520.128 |
| .private/cap117/cache | 695.296 | 695.296 |
| .private/cap156/rustup | 0 | 603.808 |
| .private/cap156/cargo | 0 | 44.428 |
| .private/cap156/target | 0 | 71.780 |
| app/src/generated | 0 | 112 |

Tổng generated 106.996 byte logic. Lớn nhất trong .private là capture 790.236 KiB, cap156 773.508, cap117 701.908, cap118 467.732, cap132 325.992. Giữ profile, toolchain đang dùng, bản build chính, stock, mọi bằng chứng lịch sử, ảnh gốc, manifest, graph và cache đã khóa.

[Dry-run và bằng chứng](../../.private/cap156/storage-proof.json) trong .private/cap156, chưa xóa các mục sau. target 73.502.720 byte, bindgen.tar.gz 6.795.264, rustup-init 11.464.704, thư mục CLI giải nén 17.907.712, check-b 49.152. Tổng 109.719.552 byte cấp phát, không dự báo dung lượng thu hồi vật lý trên APFS. CLI đang dùng là bản riêng trong cargo/bin. Có thể dựng lại target bằng các lệnh test/build nêu trên. check-b là lần tái tạo độc lập của check-a. Chart CAP155 → Hard Mix JPEG flecks 1775f6e2… → #5 → #6. Cold, warm hit, cache mới và render trực tiếp cùng SHA RGBA `20bad4ef342b7f1ba97b85ee1c45e974d720f69128d0e02b1083ddc27ec970df`. Ledger ghi input, graph, asset và cache key. Không chuyển cache lên mạng.

**Ưu tiên sau nghiệm thu** là xử lý sai khác làm tròn của #4 và #14 từ hai pixel tái hiện được, sau đó kiểm trên thiết bị thứ hai. Chưa mở wave mới. Giữ JS mặc định.
