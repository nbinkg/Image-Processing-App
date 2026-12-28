# CAP159 · Displacement và Layer Mix với stock đã xác minh

[CI #65](https://github.com/nbinkg/Image-Processing-App/actions/runs/52201647529) thành công trên baseline `5b7f53410a8341d922e5afc977a487a586ad335d`. Thay đổi CAP159 nằm trong working tree. [Ledger](ledger159.json) lưu SHA, tọa độ ROI, trạng thái, các đường thực thi và kết quả từng ca. [Web](../../dist/index.html) và [Raster.html](../../Raster.html) cùng snapshot.

## Quyết định

JS vẫn là mặc định, đối chứng và đường dự phòng. `?rasterBackend=wasm` và `?rasterBackend=webgl2` là lựa chọn thử nghiệm. Chỉ nhận RGBA8 đục, tỉ lệ 1, Normal 100%, không mask, đúng file stock và revision trong bảng. Project giữ nguyên marker. Không thay đổi catalog, đường Archived, giá trị slider hay chuẩn làm tròn.

| Slot đã kiểm | Điều kiện | PASS_BACKEND_EXACT trên M3 Max | Đối chứng native cũ |
|---|---|---|---|
| Paper Towel Print 9-ui4 | #44 v2 XY Fill ×1, góc 0 | WASM | [CAP130](capture130.md), 6 PNG solo, Amount 0, 0.36, 1.08. Hai ca 0 là ROI_EXACT |
| Crumpled Paper 125-ui2 | #44 v3 XY Fill ×1, góc 0, lọc Map Blur/Curve | WASM | [CAP134](capture134.md), 2 ảnh solo và 2 full. #75 Overlay tiếp tục bằng JS |
| Gritty Risograph 57-ui5 | #75 v4 Hard Mix Tile ×1 | WASM và WebGL2 trong ngân sách | [CAP155](capture155.md), chart/ảnh thật solo còn 4/340 pixel đảo ngưỡng |
| Dot Matrix 91-ui2 | #75 v4 Hard Mix Fill ×5 | WASM và WebGL2 trong ngân sách | CAP155, chart/ảnh thật solo còn 90/211 pixel đảo ngưỡng |

[Ảnh 1:1](../../.private/cap159/proof.png) · [14 receipt](../../.private/cap159/stock.json) · [Trace GPU và Worker](../../.private/cap159/result.json) · [PNG tải thật](../../.private/cap159/export-mime.json). Ảnh riêng chỉ lưu local. Mỗi dòng có crop gốc 360×145, ngoài watermark. So giao điểm lưới, nếp gấp trên áo và các chấm sát vùng màu chuyển sang đen. Cả ba đường dùng cùng RGBA đầu vào và bitmap giải mã. Kết quả backend khớp từng byte với JS đã khóa. PASS_NATIVE_VISUAL theo đúng các ca đã duyệt trước đây. Không nâng phạm vi nghiệm thu cho cả preset. Tổng cộng tái dùng 14 ảnh nêu trên và 59 ảnh CAP158, không thu mới.

## Đường xử lý và giới hạn

- [render.js](../../app/src/render.js) chuyển bitmap mà renderer đã chọn cho backend, chỉ chuẩn hóa khi lớp thực sự đọc ảnh. [scanPass.js](../../app/src/scanPass.js) chỉ xét điều kiện nhận. Ảnh được gắn tường minh vẫn được ưu tiên. Mã không tìm lại bitmap theo tên preset. SHA tệp được kiểm khi load. Ledger khóa cả SHA RGBA, kích thước và hash trường lấy mẫu. Trong phiên, cache dùng danh tính mảng byte bất biến và kích thước, tránh băm lại ảnh mỗi lần kéo.
- JS giữ nguyên `mixSampler`, tâm pixel, LOD, cách làm tròn mip về xám giữa, hai mức cần thiết và cách lặp Tile. #44 dùng một byte mỗi pixel cho map. V2 giữ alpha của mẫu, v3 áp curve và lọc trước dịch. [Rust](../../rust/raster-core/src/scan.rs) dùng f64, clamp biên, nội suy, trộn bốn láng giềng trong miền tuyến tính ở rìa và làm tròn ties-to-even. Amount không đổi map. Alpha nguồn hoặc scan không đục, chế độ chưa kiểm, project cũ và proxy thu nhỏ vẫn đi JS.
- **#44 GPU HOLD.** [Thử nghiệm FP32](../../tests/xy159.js) trên ANGLE Metal M3 Max với cùng map R8 cho 13 byte khác ở Paper Towel, đầu tiên tại (306,31) B 159 → 158. Crumpled lệch 325 byte, đầu tiên tại (410,10) B 16 → 17. Map trùng hash nên sai khác xuất hiện sau bước tạo map. Chưa cô lập một lệnh GPU cụ thể. Shader thử nghiệm này ở ngoài bản build.
- #75 chỉ nhận RGB, Mix 1, góc 0, curve thẳng, hai cặp handle đầy dải đã kiểm, Key/Matte tắt. Từ texel phân số, tính ngưỡng nguyên nhỏ nhất làm tổng đạt 255. Độ phủ ở 254–255 được tính riêng trên cả hai toán hạng. [Shader](../../rust/raster-web/src/hard_mix.glsl) và WASM dùng chung ngưỡng và bảng kết quả khi màu sát trắng. Khi số hàng vượt 4.081, trả về JS. Không dùng mip phần cứng, không upload JPEG hay từng mức mip. GPU giữ tối đa một cặp trường và bảng, tái dùng khi cache còn hợp lệ, giải phóng khi đổi dữ liệu hoặc mất context.
- [Pilot](../../app/src/pilot.js) giữ một upload và một readback ảnh cho mỗi đoạn WebGL2. Map và bảng được tính riêng. Trần 12 Mi pixel, ngân sách 96 MiB cho đoạn stock GPU. Tính trước 24 byte/pixel cho cặp ảnh, staging, trường host và GPU, cộng scan đã giải mã, vùng nhớ cho mip khi thu nhỏ, bảng và vùng nhớ tạm. Vượt ngân sách thì #75 dùng WASM ở nguyên độ phân giải. Ước tính này không phải số đo tổng RAM trình duyệt.

## Kiểm chứng tích hợp

- 77 slot đang bật trong 42 preset liên quan. Bốn slot vào nhánh mới, 73 slot còn lại đi JS. Chế độ WebGL2 có 37 đoạn GPU, 24 đoạn WASM, 196 lớp JS trong 42 preset. Hai lớp #75 thực chạy GPU, hai lớp #44 thực chạy WASM trên fixture Worker 88×67. Paper Towel dùng một bitmap cho #44 rồi Overlay và Multiply. Kết quả kiểm cả 121 preset khi gộp các ca hồi quy trước, 112 hash Worker CAP158 giữ nguyên.
- 7 test Rust, 321 test JS, 152 probe neighborhood cũ. [Bộ kiểm scan](../../tests/scans159.js) có 81 phép so WASM, 87 phép so Chrome với JS. Gồm A→B→A cùng ID, 5×3→3×5 cùng bytes, thay curve, blur, source, alpha ẩn, missing/relink, custom, đổi kích thước, group/mask/blend, mất context và lỗi draw giữa chuỗi. Cache hit và fallback không tính là GPU PASS.
- [Node](../../.private/cap159/union.json) mở lại graph và so ba fixture, kiểm 30 kết quả lịch sử đã khóa và 12 consumer CAP155. 60 PNG tải thật từ web và offline qua ba chế độ đã kiểm MIME, 480×320, preview, SHA RGBA sau giải mã, Save/Open và Add/Edit/Reset/Undo. Hai graph mới bao gồm cả chuyển tiếp WebGL2 → WASM → WebGL2.

## Thời gian và bộ nhớ

Apple M3 Max, Chrome 159.0.8154.113. Hai graph thử nghiệm đều đi từ #5 qua một lớp stock đến #6. XY dùng bản đồ Paper Towel v2. Hard Mix dùng Tile ×1. Mỗi hàng có một lần mở lạnh, hai lượt làm nóng rồi 20 lần chỉnh mỗi đầu, ba lượt render kèm encode ở Worker mới và năm lần xuất từ buffer sẵn. So cùng hash ảnh, graph và RGBA sau khi giải mã file tải. Thời gian tính bằng ms. Hai cột chỉnh là p50/p95 từ thao tác đến frame full. Hai cột PNG là p50. RSS là đỉnh quan sát của cả cây Chrome, lấy mẫu 250 ms, có thể cộng trùng vùng nhớ chia sẻ. Không có số đo VRAM độc lập hay máy GPU thứ hai.

| Graph | Cỡ | Chế độ | Mở lạnh | Chỉnh đầu | Chỉnh cuối | Render + PNG | PNG cache | RSS MiB |
|---|---|---|---:|---:|---:|---:|---:|---:|
| XY | 1080p | JS | 962,9 | 521,2 / 535,5 | 206,1 / 211,3 | 851,7 | 250,0 | 1641 |
| XY | 1080p | WASM | 697,2 | 88,5 / 91,2 | 20,1 / 21,5 | 613,9 | 251,3 | 1714 |
| XY | 1080p | GL + WASM | 713,5 | 90,9 / 96,4 | 18,5 / 25,3 | 630,1 | 248,9 | 1828 |
| XY | 4K | JS | 2578,1 | 1746,8 / 2042,4 | 789,2 / 822,8 | 2618,2 | 802,8 | 2064 |
| XY | 4K | WASM | 1529,1 | 266,9 / 271,5 | 57,0 / 69,1 | 1527,6 | 779,0 | 2103 |
| XY | 4K | GL + WASM | 1480,5 | 266,7 / 273,7 | 42,3 / 52,9 | 1555,4 | 778,4 | 2467 |
| Hard Mix | 1080p | JS | 896,2 | 432,2 / 441,6 | 203,4 / 205,7 | 757,6 | 176,0 | 1744 |
| Hard Mix | 1080p | WASM | 625,3 | 35,1 / 36,7 | 27,4 / 29,5 | 471,8 | 176,0 | 1826 |
| Hard Mix | 1080p | WebGL2 | 580,3 | 18,3 / 20,4 | 18,6 / 20,8 | 451,8 | 174,8 | 1763 |
| Hard Mix | 4K | JS | 2466,4 | 1742,3 / 1775,7 | 764,1 / 801,2 | 2354,9 | 501,3 | 2082 |
| Hard Mix | 4K | WASM | 1314,1 | 107,1 / 112,1 | 73,7 / 81,5 | 1232,7 | 497,4 | 2352 |
| Hard Mix | 4K | GL + WASM | 1297,0 | 95,8 / 100,1 | 39,4 / 48,3 | 1217,7 | 500,3 | 2642 |

- [XY](../../.private/cap159/xy.json) trên WASM tốn 145/295 ms dựng map lần đầu, copy thêm 2.073.600/8.294.400 byte mỗi lần chạy #44 ở 1080p/4K. Khi sửa lớp cuối, prefix dùng lại kết quả #44. Chế độ GL + WASM có hai đoạn GPU tách rời, mỗi đoạn chuyển ảnh hai chiều 15,82/63,28 MiB. Mở GPU không giúp đáng kể cho việc sửa lớp đầu của graph này.
- [Hard Mix](../../.private/cap159/hard.json) ở 1080p có preflight 73.197.568 byte. Upload thêm đúng 2 texture, tổng 8.469.504 byte, lần đầu dựng trên host khoảng 82 ms. Khi sửa lớp đầu hoặc cuối trên GPU, bảng và ngưỡng vẫn thường trú, không phải tải lại. Ở 4K, ước tính 222.496.768 byte vượt 96 MiB nên chỉ #5 và #6 chạy GPU. WASM nhận trường và bảng 33.902.592 byte khi chạy #75, tốn khoảng 302 ms dựng lần đầu. Không hạ kích thước ảnh. Chế độ kết hợp có đỉnh RSS cao nhất trong bài thử 4K, 2.642 MiB.
- Lợi ích ở đây áp dụng cho hai graph và máy đã đo. Chi phí encode file có sẵn gần nhau giữa các chế độ. [Ledger](ledger159.json) có thời gian init, p95, thời gian dựng map, số byte và trace từng đoạn. Chưa xét ảnh lớn hơn 4K.

## Tái lập

Với toolchain CAP158, chạy tuần tự trong checkout sạch. Lệnh build gọi prebuild WASM. Dùng cùng snapshot cho các harness bên dưới. Những lệnh đọc PNG đối chứng chỉ chạy ở máy có receipt private tương ứng.

```sh
npm ci
cargo test --locked -p raster-core
npm test
npm run build
node tests/wasm156.js
node tests/pilot156.js --union --native
node tests/stock159.js --browser
node tests/xy159.js
node tests/export156.js
node tests/bench156.js --xy
node tests/bench156.js --hard
```

`tests/xy159.js` là phép thử âm để tái hiện sai khác GPU #44, tách khỏi build. Dùng `RASTER_PROOF` với tên file riêng cho từng harness cần lưu JSON. Gate release local dùng [workflow hiện có](../../.github/workflows/still.yml) tuần tự, không dùng fixture private.

## Nguồn, dung lượng và trạng thái

- Snapshot khớp 438 đầu vào giữa workspace và checkout sạch. Rust 1.88.0, wasm-bindgen 0.2.100. SHA-256 của module WASM là `e8cf3d8167ad225229e8094b61bdafe097d1ed8005b7e93288536084178b3efc`. Kích thước 85.707 byte, tăng 27.056 byte từ CAP158. HTML 38.215.992 byte, tăng 41.069 byte. SHA-256 của HTML là `e7fa0e1c16e7ce6774bf4b47e9b0bafa06203acd49bd141d8952e55f55f47509`.
- Không thêm asset. Paper `519c6051…` 2048×2048, Crumpled `9eb7d4f1…` 4240×2832 và Flecks `1775f6e2…` 1920×1282. Đếm trực tiếp dữ liệu base64, mỗi file có đúng một bản trong JS web và một trong HTML. Xem `identity.stocks` trong ledger để kiểm SHA đầy đủ trước và sau giải mã.
- Trên ba ảnh atlas3, offset và orbital, mỗi ảnh qua 221 phép so preview với PNG giải mã. [active6.json](../../.private/cap159/ci-cap159/active6.json) và [options6.json](../../.private/cap159/ci-cap159/options6.json) trùng byte với CAP158. 894 trường gồm 825 LOCAL_PASS, 4 PREVIEW_ONLY, 5 MIGRATION_ONLY, 60 NODE_DIFFERENCE. 359 lựa chọn gồm 333 LOCAL_PASS, 2 MIGRATION_ONLY, 24 NODE_DIFFERENCE. Không đổi nhãn các sai khác đã có.

### Kết quả cuối

Ngày 28/12/2026, 27/27 lệnh local trên macOS thành công trong 1.273,49 giây, riêng `qa:full` là 934,58 giây. Sáu bước kiểm bổ sung sau khi khóa build mất 509 giây, gồm replay stock 12 giây, pilot và Worker 38 giây, export 121 giây, Node 29 giây, benchmark XY 167 giây và Hard Mix 142 giây. [Thời gian từng lệnh](../../.private/cap159/timing.tsv) · [CORE](../../.private/cap159/ci-cap159/core.json) · [Kết quả release](../../.private/cap159/ci-cap159/summary.json).

Kiểm xuất ngay sau thao tác 4K khớp RGBA khi ổn định. CORE không ghi nhận trường mất phản ứng hay bất ổn. Bộ Tidal có 17/17 preview khớp PNG, vẫn khác Node ở Receipt như CAP158. Gate native chung ở checkout sạch là BLOCKED_REFERENCE vì không có PNG hãng đi kèm. Các phép replay riêng ở trên dùng input đã khóa ngoài Git. CI #65 chỉ áp dụng cho commit gốc. Patch này chưa commit, chưa chạy trên GitHub.

Bản thử tách biệt và checkout tạm đã được đưa vào Thùng rác sau khi đối chiếu mã nguồn, artifact và lưu kết quả. Bằng chứng CAP159 giữ local, khoảng 19 MiB. Không xóa cache dự án hay reference.
