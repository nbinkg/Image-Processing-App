# CAP158 · Gaussian, Blur/Sharp và Bloom

Baseline `b1854ea22e1b4bb22441fb213b0720469d1ac125`, main sạch lúc bắt đầu. [GitHub #64](https://github.com/nbinkg/Image-Processing-App/actions/runs/52172173639) · [Ledger](ledger158.json) · [Ảnh 1:1](../../.private/cap158/proof.png) · [Trace Chrome](../../.private/cap158/result.json) · [HTML offline](../../Raster.html).

JS vẫn mặc định. Thêm `?rasterBackend=wasm` hoặc `?rasterBackend=webgl2` vào URL để thử. Xem backend đã chạy ở `document.querySelector("#frame").dataset.passes`. Không ghi backend vào project. Không đổi kernel JS, preset, stock, phiên bản operator hay golden.

## Phạm vi đã kiểm

**PASS_BACKEND_EXACT** là RGBA bằng JS trên từng ca đã chạy. Các số dưới đây thuộc 74 preset có ít nhất một trong ba effect bật, 107 slot. Cột cuối đếm thực thi Worker ở chế độ WebGL2 trên ảnh 88×67. Ứng viên đủ điều kiện khi xét riêng vẫn có thể đi JS trong stack.

| Nhánh | Điều kiện ngoài revision | Slot bật | Đủ điều kiện khi đục | GPU / WASM / JS |
|---|---|---:|---:|---:|
| #72 v2 | Normal hoặc Screen nội bộ, Radius 0–60, Aspect ±2, BlurOpacity 0–1, hai trục cộng không quá 1 tỷ bước nhân đối xứng trên ảnh | 63 | 50 | 0 / 49 / 14 |
| #71 v2 | Strength âm, Threshold 1, Radius ≤2. GPU chỉ ở −1 và 2 px | 29 | 1 | 1 / 0 / 28 |
| #24 v4 | Clip, Screen hoặc Add, Radius 12, Spread 0, tone thường hoặc 7 đã xác định | 15 | 15 | 0 / 15 / 0 |

- [Rust](../../rust/raster-core/src/neighborhood.rs) giữ tap Gaussian hữu hạn, taper, exp(Aspect), tổng đối xứng f64 và một lần lưu Float32 giữa hai trục. Giữ alpha nguồn. Blur/Sharp dùng hàng trượt với trọng số alpha. Bloom trích sáng tuyến tính và lấy sáu mức độc lập từ field ban đầu. Mỗi lần cộng vào field lưu Float32, giữ shoulder 7 trước mã hóa. Biên Bloom cắt phần ngoài ảnh, Gaussian và Blur/Sharp lặp pixel mép.
- [Planner](../../app/src/pilot.js) giới hạn 12 Mi pixel, RGBA8 đục, wrapper Normal 100% không mask. Các lớp có alpha, mask, wrapper khác, marker cũ, Archived và draft có đổi tỉ lệ tiếp tục dùng JS cho ba effect. Screen DOF có alpha trong stack nên #72 quay về JS. Group vẫn composite bằng JS. Không đánh dấu cache hit hay lỗi đã hồi phục là thực thi GPU.
- [Shader #71](../../rust/raster-web/src/soften.glsl) cộng 9 tap nguyên với trọng số [1,2,1]², chia 16 và roundEven một lần. Chuỗi thử #5/71/6 chạy GPU, #72/4/24 chạy WASM, #71 sharpen chạy JS, #6 chạy GPU. Mỗi đoạn GPU một upload và một readback. Kiểm lỗi GL ở lượt draw thứ hai và mất context, so toàn khung với JS rồi phục hồi.
- **HOLD GPU Gaussian.** [Thử nghiệm](../../tests/gaussian158.js) trên ANGLE Metal M3 Max, 511×509 seed 127 Radius 3, hai pass và framebuffer RGBA32F đầy đủ, lệch 3 byte. Đỏ tại (403,279) JS 127, GPU 128. Float32 không bảo đảm phép cộng/nhân như f64, chưa cô lập một lệnh driver cụ thể. Texture tối thiểu 8+16 byte/pixel, 1080p 47,46 MiB, UHD 189,84 MiB vượt trần thử 96 MiB. Không cấp phát thử 4K GPU Gaussian. Bloom nhiều tầng giữ WASM, chưa kiểm GPU. Không có GPU thứ hai.

## Đối chứng native

[Đọc lại receipt](../../scripts/capture/reuse156.js) từ nguồn, SHA, state, kích thước, graph và ROI ngoài watermark. 59 PNG cũ gồm 36 CAP156–157 và 23 của wave này. Không thu mới. Ảnh đối chứng local gồm hai cột Effect.app và Raster, mỗi ô 360×124 pixel gốc. Xem ở 100%.

| Bằng chứng | Kết luận |
|---|---|
| [#72 CAP127](capture127.md), 8 PNG gồm ảnh có alpha và ảnh thật Screen | PASS_NATIVE_VISUAL theo CAP127, MAE RGB 0,050–0,198 mức, max 3. 8 hash JS khớp hồ sơ cũ. Ca alpha kiểm fallback JS. |
| [#71 CAP141](capture141.md), 2 PNG Kitsch solo | Chart Ringing 1 ROI_EXACT. Ảnh thật Ringing 0 PASS_NATIVE_VISUAL, MAE 0,042 mức, max 1. Không mở rộng sang sharpen. |
| [#24 CAP132](capture132.md) và [CAP133](capture133.md), 13 PNG | PASS_NATIVE_VISUAL đã có cho MSX tone 7 trên ramp, màu và ảnh thật. Phản ứng dịch vạch Pink đã đạt. Các chart khác chỉ replay, chưa nâng hạng. MAE 0,378–0,960 mức, max 13. Biên sáng chart Pink vẫn NEAR. |

Backend exact không xác nhận preset hoàn chỉnh giống Effect.app. Không nâng hạng full-stack từ các ca solo.

## Hồi quy

- [Kiểm số học](../../tests/wasm156.js) gồm 152 cặp raw và graph cho ảnh 1×1, 1×71, 49×1, xung ở góc và giữa, cạnh, màu phẳng, alpha, RGB, các mức Radius, Aspect, opacity, Knee, tone và gamma của đường sRGB. Draft thu nhỏ, kích thước sai và nhóm quá ngân sách có kiểm riêng.
- [Pilot](../../tests/pilot156.js) 33,55 s gồm 235 ca raw Rust CLI và WASM, 315 ca có backend được chọn và 347 ca từ chối trong harness. Kiểm đúng loại backend trước khi tính exact. Có group Screen, opacity, mask, đổi kích thước, warm cache, A/B/A, loss và phục hồi. Hai lỗi INVALID_ENUM trong log phát sinh từ fault injection có chủ ý. Test đồ thị thiếu marker #24 kiểm từ chối ToneIndex chỉ có ở v4, sau đó kiểm bản không marker hợp lệ và bản v4 có UnresolvedTone riêng.
- Worker 112 preset của cả nhóm này và CAP157, 295 slot bật. Ở chế độ WebGL2 có 114 đoạn GPU, 71 đoạn WASM, 483 lớp JS trên fixture. Trong 74 preset thuộc CAP158 có 81 đoạn GPU, 70 đoạn WASM, 358 lớp JS. 6/74 chỉ chạy JS, 36/74 thực thi cả ba backend. Dữ liệu đường chạy từng preset trong ledger.
- [Node](../../.private/cap158/union.json) 24,73 s, 112 graph mở lại × 3 nguồn gồm alpha, 99 có chạy WASM. So lại 96 graph CAP157 × 3 nguồn, 10 look khóa × 3 hash và 12 consumer CAP155 × 2. Giữ Echo, Pink, Faded, Contour, Crumpled, Paper Towel và ba đường Teal.
- [Export](../../.private/cap158/export-mime.json) 88,95 s, 8 graph × 3 chế độ × web/offline. 48 PNG MIME image/png, 480×320, RGBA giải mã bằng preview full và JS. Add/Edit/Reset/Undo, Save/Open, scan stock qua union. Lúc đầu harness bấm Save liên tiếp có lần nhận click mà thiếu download event. Tách phiên chỉnh sửa và giãn click download tối thiểu 200 ms, vẫn buộc có sự kiện mới cho từng file. Không thay hành vi app hoặc kết luận cơ chế hạn chế cụ thể của Chrome.

## Hiệu năng

Chrome 159.0.8154.113, Apple M3 Max. [Dữ liệu gốc](../../.private/cap158/bench.json) · [Đối chứng Color/Tone](../../.private/cap158/tone.json). Graph #5 → #71 −1 → #72 Radius 2,97 → #24 → #6. Cùng hash nguồn, graph và RGBA giữa ba chế độ mỗi kích thước. Đo riêng từng phiên, không chạy song song. Đơn vị ms, p50 / p95. Cold là một lần mở project tới full, init là thời gian tạo executor báo ở lượt đầu. Edit đo tới full với 20 lượt sau 2 lượt khởi động cho mỗi vị trí. Render + PNG dùng 3 Worker mới gồm decode. Cột cuối PNG là 5 download dùng buffer full có sẵn. p95 hai mẫu nhỏ này chính là max. RSS lấy mẫu cây tiến trình Chrome mỗi 250 ms, có thể đếm trùng bộ nhớ dùng chung và bỏ lỡ đỉnh.

| Nguồn / chế độ | Cold / init | Sửa đầu | Sửa cuối | Render + PNG | PNG có cache | RSS đỉnh MiB |
|---|---:|---:|---:|---:|---:|---:|
| 1080p JS | 946 / — | 574,4 / 589,6 | 203,1 / 207,4 | 803,6 / 807,3 | 156,3 / 172,3 | 1602 |
| 1080p WASM | 1080 / 2,2 | 424,8 / 431,1 | 18,7 / 20,0 | 640,7 / 643,2 | 149,1 / 154,2 | 1582 |
| 1080p WebGL2 + WASM | 1048 / 5,5 | 402,9 / 411,3 | 16,7 / 18,0 | 652,6 / 657,7 | 152,4 / 156,3 | 1661 |
| UHD JS | 3029 / — | 2290,3 / 2498,3 | 757,7 / 775,9 | 2879,8 / 2889,0 | 405,7 / 407,6 | 2640 |
| UHD WASM | 3614 / 2,5 | 1676,8 / 1707,8 | 52,5 / 55,1 | 2278,3 / 2296,0 | 380,6 / 405,1 | 2291 |
| UHD WebGL2 + WASM | 3398 / 5,4 | 1647,1 / 1658,5 | 36,1 / 38,0 | 2212,6 / 2281,7 | 386,3 / 408,0 | 2505 |

**Chi phí.** Mở lần đầu JS nhanh hơn cả hai chế độ thử. Khi sửa đầu, WASM thuần chuyển một cặp buffer vào/ra, 16.588.800 / 66.355.200 byte ở 1080p / UHD. Chế độ hỗn hợp có hai cặp upload/readback GPU và một cặp WASM, tổng 49.766.400 / 199.065.600 byte, chưa tính bảng tham số. Đây là lưu lượng suy từ kích thước và số lượt, không phải bộ nhớ GPU thường trú. Không suy rộng kết quả ra toàn catalog.

**Cache.** Tách đoạn WASM trước lớp đang chỉnh nếu có PrefixCache, không cắt chuỗi GPU. Khi sửa cuối, 20/20 lượt mỗi hàng đều dùng prefix tới #24. Với graph Color/Tone đã khóa CAP157, so được cùng hash nguồn, graph và RGBA. WASM UHD sửa đầu p50 146,9 → 141,9 ms, sửa cuối 145,3 → 26,9 ms (p95 mới 28,8). Lượt sửa cuối chỉ chạy #5 sau hit #11. JS cùng lượt 558,4 / 68,2 ms p50 đầu / cuối. Chi phí thêm là một cặp copy nếu phải tính lại cả hai đoạn WASM khi đang chọn lớp cuối.

## Chạy lại

Dùng Rust 1.88.0, wasm32-unknown-unknown, wasm-bindgen 0.2.100, Node 24 và Chrome có WebGL2 phần cứng. Build một lần bằng `npm run build` sau `npm ci`. Chạy tuần tự `cargo build --locked --release --example compare`, `node tests/wasm156.js`, `node tests/gaussian158.js`, `node tests/pilot156.js --native --union`, `node tests/export156.js`, `node tests/bench156.js --tone` rồi `node tests/bench156.js --blur`. Chỉ cờ --native cần kho receipt .private. Dùng RASTER_PROOF với đường dẫn JSON riêng cho từng lệnh browser nếu cần lưu kết quả. Gate release chuẩn giữ nguyên trong [workflow](../../.github/workflows/still.yml).

## Kết quả release local

- GitHub #64 **SUCCESS** ở commit baseline. Patch CAP158 chưa commit hoặc chạy trên GitHub. [27/27 lệnh local](../../.private/cap158/timing.tsv) trên checkout sạch dùng toolchain Mac, tổng 1.258,35 s. Rust 5/5, JS 321/321, không skip. Build 10,51 s. QA full một lần 927,78 s. [CORE](../../.private/cap158/ci-cap158/core.json) kiểm 221 ID, 894 field, noResponse rỗng và unstable 0. Hai bảng active6 và options6 giống toàn bộ JSON CAP157, vẫn có 60 và 24 NODE_DIFFERENCE. Bước chart/poster riêng trong checkout sạch vẫn BLOCKED_REFERENCE, độc lập với replay các receipt có sẵn.
- [Snapshot](../../.private/cap158/frozen.json) đối chiếu 435 đầu vào, Rust 1.88.0, wasm-bindgen 0.2.100, WASM và glue khớp bản scoped. 368 file dist, 36.236 KiB trên đĩa. Raster.html 38.174.923 byte (+17.473), SHA-256 `73087428ef9e996a5db8746e28f1d11bad92d4248ccb5ef39843562ae074b678`. WASM 58.651 byte (+12.303), SHA-256 `dcb296669e518dab322dbfc358e57462e1dd3a132e416917453bb734abe8a833`. Lock JS chỉ cập nhật pilot và render, cộng source Rust/GLSL liên quan. Không thêm asset hoặc dependency.
- Hai benchmark lần lượt 71 và 257 s. Proof local khoảng 19,2 MiB. Đã lưu kết quả và chuyển bản checkout tạm của lần chạy này vào Trash, giữ nguyên cache. Không chạy 6K.
