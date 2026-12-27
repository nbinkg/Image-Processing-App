# CAP157 · Color/Tone trên Rust, WASM và WebGL2

Baseline `7a0aeeb4320ba71411fe20be681e472abe03c135`, main ban đầu sạch. [GitHub #63](https://github.com/nbinkg/Image-Processing-App/actions/runs/52164355933) thành công ở baseline. [Ledger](ledger157.json) · [Ảnh 1:1 local](../../.private/cap157/proof.png) · [Dữ liệu lượt chạy](../../.private/cap157/result.json) · [Đo hiệu năng](../../.private/cap157/bench.json).

JS vẫn mặc định. Để thử, thêm `?rasterBackend=wasm` hoặc `?rasterBackend=webgl2` vào URL web hoặc file Raster.html. Trong chế độ WebGL2, một graph có thể đi qua cả ba backend. Có thể đọc đường thực thi trong `document.querySelector("#frame").dataset.passes`. Project chỉ lưu graph, không lưu lựa chọn backend.

## Phạm vi

**PASS_BACKEND_EXACT** yêu cầu RGBA khớp JS từng byte trong ca đo, đúng backend thật. Mọi hàng đều giới hạn ở ảnh RGBA8 đục, Normal 100%, không mask ở chính layer, còn trong ngân sách CAP156. Group có wrapper được trộn bằng CPU sau khi chạy các con đủ điều kiện. Graph cũ, Archived, revision chưa được nhận, blend và alpha ngoài phạm vi không được tự nâng cấp. Marker không hợp lệ bị chặn ở validation.

| Operator và nhánh | Thực thi khi bật WebGL2 | Slot bật | Có thể chạy GPU / chỉ WASM khi cô lập | PNG native cũ / ROI_EXACT / max lệch kênh |
|---|---|---:|---:|---:|
| #4 v2 Hue/Saturation, Preserve ON hoặc Invert OFF | WASM f64. Giữ JS khi Preserve OFF + Invert ON | 8 | 0 / 8 | 5 / 3 / 1 |
| #14 v2 Normalize ON, tổng có dấu khác 0 | GPU nếu từng trọng số bằng 0 hoặc có độ lớn ít nhất 1/128. Nhỏ hơn dùng WASM. Normalize OFF giữ JS | 20 | 19 / 0 | 3 / 2 / 1 |
| #2 v2 Natural, ApplyMode Normal | GPU qua bảng 3 × 256 byte do Rust tạo. Giữ JS cho Color, Luminosity và Legacy | 103 | 64 / 0 | 1 / 0 / 3 |
| #11 v2 OKLCH | GPU khi Shift 0, Repeat 1. Đổi chu kỳ hoặc dịch dùng WASM. sRGB giữ JS | 20 | 18 / 1 | 10 / 1 / 1 |
| #5 v2 All, Keep Luma OFF, Gamma 0,2–5 | GPU như CAP156 | 2 | 2 / 0 | 3 / 3 / 0 |
| #6 không marker, ma trận trong miền CAP156 | GPU. Wrapper A 50% giữ JS | 2 | 2 / 0 | 6 / 2 / 1 |
| #3 không marker, gain RGB, gamut 0, không Reinhard hoặc clipping view | GPU | 9 | 5 / 0 | 2 / 2 / 0 |
| #7 v2, Invert tắt, hai giá trị đầu vào khác nhau | GPU kể cả Luma Only | 24 | 23 / 0 | 6 / 3 / 1 |

**PASS_NATIVE_VISUAL** giới hạn ở từng ảnh, vùng, setting và wrapper trong receipt. Kiểm lại 25 receipt CAP156 và 11 receipt từ CAP119/136, không tải native mới. Tổng 36 ảnh, 16 ROI_EXACT, 19 lệch tối đa 1 mã, một Normal Curves tối đa 3. 25 lượt có pass GPU, 10 WASM và 1 JS ở chế độ WebGL2. A+B của CAP141 dùng cả JS và GPU. Từng input, native SHA, state digest, kích thước, graph và mốc y loại watermark nằm trong ledger. Frame không ghi nhận vẫn để chưa biết. UI và slider dùng bằng chứng readback sẵn có, không khẳng định toàn miền, mọi setting Add/Reset hay native alpha.

Sáu hàng ảnh 1:1 dùng crop 360 × 122 ngoài watermark. Cột trái native, bên phải kết quả JS đã xác minh hash toàn ảnh với backend ghi trên hàng. So vùng da và mái nhà ở Hue 27° Sat 1,09, tint đỏ tím và ảnh thật Monochrome, biên màu Curves, dải chuyển và sọc Gradient. Không thấy lệch đáng kể ở các crop này. Riêng #2 dùng lại 14 điểm CAP136 với sai số đọc hình học dưới 0,011 điểm phần trăm. [CAP136](capture136.md), [CAP119](capture119.md), [CAP146](capture146.md) và [CAP148](capture148.md) ghi phạm vi thử gốc. Không có preset mới nào được nghiệm thu toàn stack native.

## Nguyên nhân và lựa chọn

- [Tái hiện](../../.private/cap157/repro.json) bằng shader highp cũ trên ANGLE Metal M3 Max. #4 ở RGB (211,61,161), Sat 1,4 cho (248,38,178) thay vì (248,39,178). #14 ở (200,55,255), weights 0,30/0,59/0,11 cho 121 thay vì 120. Lỗi phát sinh ở phép tính trước khi lượng tử hóa. Chưa quy lỗi cho một lệnh cụ thể của driver.
- [#4](../../rust/raster-core/src/lib.rs) giữ riêng sin/cos từ JS theo slider, thực hiện xoay từng kênh, Y gốc, saturation và invert bằng f64 theo thứ tự JS. Giá trị xanh lục nay đúng 39 trên native Rust và WASM. Shader #4 vẫn HOLD. Khi #4 nằm giữa hai đoạn GPU, [planner](../../app/src/pilot.js) tách đoạn trước upload. Hai đoạn vẫn dùng cùng device.
- [#14](../../rust/raster-web/src/thresholds.glsl) tính tổng có dấu qua phép cộng làm tròn binary64 trên [Q60](../../rust/raster-web/src/sum.glsl) dùng chung với #6. Rust tìm ngưỡng nhỏ nhất cho từng mã từ chính hàm truyền đơn điệu, gồm thứ tự nhân 255 rồi chia 255 của mực trắng và lũy thừa từng kênh khi có tint. Đảo cả hai dấu khi mẫu âm. Bảng 24.576 byte gồm tích theo kênh và ngưỡng. Pixel cũ nay trả đúng 120 trên GPU. Không dùng bias hay 3D LUT.
- [#2](../../rust/raster-core/src/curves.rs) giải spline tự nhiên, đưa đầu ra liên tục của Master vào spline từng kênh trước khi làm tròn nửa về số chẵn. #11 dùng lại bảng màu 1D từ inspector JS. [Shader](../../rust/raster-web/src/gradient.glsl) tính luma theo thứ tự JS và tra ô rộng 255/256. Rust giữ phép wrap của Shift/Repeat khi đường GPU chưa có bằng chứng.
- Không thay đổi tone.js, core.js, graph.js, render.js, worker.js, catalog, màu preset, thông số, stock, golden hay chính sách revision. #0, #1, #9 vẫn HOLD. Không thay đổi thuật toán của effect khác.

## Kiểm chứng nội bộ

- Trước browser, so Rust native và WASM với JS trên 132.349 pixel mỗi ca, 54 ca #4/#14, 64 ca #2 và 19 ca #11. Kiểm riêng dấu, clamp, nửa đơn vị, offset, tint và alpha. Hai ca GPU cũ vẫn có test JS gốc. Cập nhật test WASM vì Normalize ON nay đi chung chuỗi, thêm Normalize OFF để vẫn kiểm tách chuỗi qua JS.
- [Pilot](../../tests/pilot156.js) gồm 165 ca kernel thô với alpha 0/1/128/255, 214 ca graph tăng tốc và 234 ca fallback đúng chủ đích. Trong 214 ca có 188 ca thực chạy GPU, 26 ca chỉ WASM ở chế độ WebGL2. 196 đoạn GL trên tập này, từng đoạn đúng một upload, một readback. Có kiểm synthetic lỗi GL giữa chain, mất/phục hồi context, A/B/A không compile lại, thay nguồn, resize, phân tách namespace. Cảnh báo INVALID_ENUM duy nhất do phép tiêm lỗi có chủ đích.
- [Group](../../tests/tone157.js) #3 → Screen 61% có mask chứa #5/#6 → #7. Lần đầu ba đoạn GPU 3, 5/6, 7. B đổi opacity còn 24%, hai hit ở #3 và #6, chỉ chạy #7. Quay A và lặp A lấy đúng cache, không đếm hit thành pass GPU. Graph xen kẽ GPU → WASM → GPU và GPU → JS → GPU giữ đường thực thi mong đợi.
- Cùng nguồn 88 × 67, Worker thật chạy 96 preset sau round-trip, mỗi preset chạy ba backend. Tất cả khớp hash RGBA với JS trong Chrome. WebGL2 chọn 113 đoạn GL cho 132 layer, 9 đoạn WASM cho 9 layer và 463 lượt CPU. 82 preset có GL, 8 có WASM, 6 dùng cả hai, 12 chỉ JS. Riêng Screen DOF, 5.886/5.896 pixel sau #52 và #66 không còn đục, nên Curves thứ hai quay về JS. Trong chế độ WASM riêng, 84 preset có WASM. Các số này không suy từ inventory.
- [Regression Node](../../.private/cap157/union.json) trên ba fixture sau mở lại, gồm alpha. 96 graph khớp JS. 43 graph cũ CAP156 × 3, 30 hash look đã khóa và 12 graph CAP155 × 2 giữ nguyên, gồm Echo, Pink, Faded, Crumpled, Paper Towel, Contour, Hard Mix và ba đường Teal.
- [Export](../../tests/export156.js) 7 graph × 3 backend × web/offline. Đủ 42 download, MIME image/png, 480 × 320, RGBA giải mã bằng canvas full và JS. Có Add/Reset/Edit/Undo cho #4/#5/#11/#14, Add #2, Save/Open, nested, Archived và mixed. Lần đầu fixture chỉ đặt UID ngoài group, app bổ sung UID còn thiếu ở con và mask. Đã cấp UID đệ quy rồi kiểm deep equality đầy đủ. Bài thử CLI trước đó dừng chờ EOF ở #7, đã truyền đúng chiều dài và đặt timeout, không thay buffer đầu vào.

## Hiệu năng trên một máy

Chrome 159.0.8154.113, Apple M3 Max, Metal. Không có GPU vật lý thứ hai trên máy. [Benchmark](../../tests/bench156.js) chạy tuần tự, cùng SHA nguồn và graph theo kích thước. #14 → #2 → #4 → #11 → #5. Đường WebGL2 thực tế là GL 14/2 → WASM 4 → GL 11/5. Khác chuỗi hai layer CAP156. Không so tốc độ giữa hai benchmark. Mở project lạnh một lần, sau đó mỗi đầu 2 lượt làm nóng và 20 lượt slider Red đến khi canvas full. Không tính draft hay hit toàn ảnh. Ba lượt render mới gồm giải mã, transfer, encode và đọc Blob. Năm lượt tải PNG dùng frame sẵn. Đơn vị ms, p95 của hai cột export trùng max vì số mẫu nhỏ.

| Kích thước | Backend | Lạnh | Sửa đầu p50 / p95 / max | Sửa cuối p50 / p95 / max | Render + encode p50 / p95 | Download p50 / p95 | RSS đỉnh MiB |
|---|---|---:|---|---|---|---|---:|
| 1080p | JS | 512,6 | 165,5 / 180,4 / 226,8 | 35,5 / 41,4 / 51,5 | 362,4 / 367,1 | 150,0 / 179,3 | 1351 |
| 1080p | WASM | 446,6 | 46,2 / 59,8 / 60,3 | 47,4 / 50,7 / 60,0 | 280,6 / 289,4 | 164,2 / 175,6 | 1343 |
| 1080p | WebGL2 | 430,7 | 39,2 / 44,0 / 51,0 | 16,9 / 20,2 / 20,8 | 270,0 / 273,4 | 151,0 / 154,3 | 1591 |
| 4K | JS | 1330,0 | 581,4 / 638,6 / 657,6 | 109,3 / 122,0 / 123,9 | 1117,4 / 1135,5 | 395,5 / 400,8 | 1648 |
| 4K | WASM | 1063,2 | 146,9 / 150,4 / 153,1 | 145,3 / 154,8 / 158,0 | 729,8 / 748,2 | 402,6 / 427,4 | 2068 |
| 4K | WebGL2 | 912,9 | 120,4 / 124,0 / 127,3 | 38,2 / 40,9 / 41,0 | 772,3 / 787,0 | 412,9 / 423,6 | 2374 |

Ở 4K khi sửa đầu stack, 2 upload và 2 readback GL cộng 2 bản sao qua WASM là 199.065.600 byte dữ liệu ảnh qua các ranh giới. 1080p tương ứng 49.766.400. Không tính clone để giữ input JS, canvas, tham số và bộ nhớ driver. Lần sửa cuối ở WebGL2 hit sau #4, truyền 66.355.200 / 16.588.800 byte và chạy lại #11/#5. Không compile thêm program trong 80 lượt sửa GL. WASM riêng gộp năm layer thành một đoạn, nên khi sửa cuối nó phải chạy lại cả năm, chậm hơn JS có prefix sau #11. Lượt export 4K tính mới nhanh nhất với WASM ở máy này. Không thấy cải thiện rõ khi chỉ encode frame sẵn. RSS lấy mẫu 250 ms toàn cây Chrome, có thể tính lặp trang dùng chung hoặc bỏ sót peak ngắn. Chưa nghiệm thu 6K, trình duyệt khác hoặc GPU khác.

## Build, thời gian và dung lượng

Checkout sạch dùng Node 24, Rust 1.88.0, wasm-bindgen 0.2.100. Kiểm 433 đầu vào mã nguồn/build với workspace và 368 file web. Một lần prebuild của checkout mới tạo WASM dùng chung cho pilot đã khóa, web và HTML. Đã so hash WASM, glue và bytes.js với workspace trước khi chạy, đối chiếu lại sau khi chạy. [Source lock](lock.json) chỉ thay hash pilot, Rust/GLSL và thời điểm, không đổi golden. SHA-256 theo [snapshot](../../.private/cap157/frozen.json) và ledger.

| Thành phần | Kết quả |
|---|---|
| JS engine digest | `ec9f168efa2d69ca5abed08d37e5fb8c59e395ade4f79b5f904833ad366f0ac4` |
| Rust và shader digest | `08d3bffc2bd035d0298edf0d9b2378aa63d8167c1fd20b978f357939a311fbf0` |
| WASM 46.348 byte, tăng 9.157 | `58364d3ec89ebfdddefc23c0649aae3b05427a063976d4368e5ae7766ecc4d02` |
| HTML 38.157.450 byte, tăng 13.763 | `252ae931323c9ad5e0b7184b674b424891e96ded754d4410ccbfa9d10956eb7d` |
| Web dist digest | `fda7c459356449737e51cc245e346dcae450979d1d3a157c48c7e0359a80aca4` |

Dung lượng cấp phát KiB trước → sau bằng du. Repo 6.318.364 → 6.340.720, .private 5.169.196 → 5.190.560 gồm 19.064 của CAP157, Cargo target dùng lại 71.780 → 74.080, dist 36.208 → 36.220. Đo sau khi lưu bằng chứng và trước khi ghi nốt tài liệu. Không cài thêm dependency, không dọn cache lịch sử. Đã đưa riêng checkout thử tạm vào Trash sau khi kiểm bản build và lưu kết quả.

- 12 test scoped đạt. [27/27 bước local](../../.private/cap157/timing.tsv) mất 1.294,46 s, gồm 3 test Rust và 321 JS không skip. qa:full 952,56 s. Chưa chạy GitHub Actions trên patch. Kiểm riêng snapshot cuối ngoài 27 bước gồm pilot 22,15 s (trong đó Worker union 10,70 s), Node union 25,39 s, download 42,80 s và benchmark khoảng 79 s.
- [CORE](../../.private/cap157/ci-cap157/core.json) 221 ID, 894 field, không có noResponse hoặc unstable. 220 download project, 220 PNG, 1 mục motion khóa. 60 dòng NODE_DIFFERENCE ở active6 và 24 ở options6 trùng toàn bộ dữ liệu CAP156. Receipt vẫn khác Node trên KITE và TIDAL, preview/download đều 17/17. Release check không chứa ảnh riêng nên native gate của checkout sạch ghi BLOCKED_REFERENCE. Các nhận xét native ở trên lấy từ phép replay receipt riêng.
- Để chạy lại trên máy này, đứng tại root. Máy khác cần toolchain đã pin theo [CAP156](capture156.md). Bỏ cờ --native nếu máy không có ảnh và manifest riêng. Bỏ lệnh build nếu đã dùng đúng snapshot kèm generated và dist.

```sh
source .private/cap156/env
cargo test --locked -p raster-core
cargo build --release --locked --example compare
npm run build
node tests/wasm156.js
node tests/pilot156.js --native --union
node tests/export156.js
node tests/bench156.js --tone
```

Chưa bật backend mới mặc định. Ưu tiên kỹ thuật sau nghiệm thu là rút chi phí khi chuỗi bị tách bởi #4 và tái dùng prefix cho WASM khi sửa cuối. Giữ phép thử nửa đơn vị, kiểm thiết bị thứ hai khi có. Không triển khai wave tiếp theo.
