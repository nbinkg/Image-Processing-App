# CAP163 · Khóa đối chứng trước migration và Receipt Scans

[Ledger](ledger163.json) · [Danh sách 89 slot bật](assets163.csv) · [Bản offline](../../Raster.html) · [CI #69](https://github.com/nbinkg/Image-Processing-App/actions/runs/52241257699)

CI #69 SUCCESS trên `6abac9ce042d109c8a0366d8db124c2bcfede8f8` (CAP162). Patch CAP163 chỉ chạy local. Nam chọn `3fa1386c250c9117ae25bdcd4ba74012cf45c64f` (CAP155) làm mốc trước migration và đã soi lại Echo, chấp nhận kết quả. Ảnh riêng bên dưới nằm ngoài Git, mở 100% trên máy QA.

## Hồi quy trước khi sửa asset

[Comparator](../../tests/regression162.js) kiểm Git blob của HTML và cây app/src, giữ riêng hash worker, recipe, graph, nguồn, bitmap sau giải mã và crop. CAP155 không có WASM. CAP162 trùng HTML và WASM của CAP161. Trên Chrome Mac, JS mặc định chạy trước opt-in. Echo và Gameboy có 26 cặp preview/PNG bằng nhau ở kích thước gốc. Mỗi lượt ưu tiên khởi tạo worker mới. Cả 8 project lưu trên CAP155 nạp lại thành đúng graph fresh nên dùng chung phép render sau kiểm identity. 10 lượt opt-in đều có đoạn tăng tốc và đúng RGBA. Echo WebGL2 đi qua CPU #70, WASM #76, WebGL2 #2, CPU #61. Gameboy chạy #2/#30 hoặc #30 riêng trên WASM và WebGL2. Không thay backend mặc định.

- **Echo** giữ kết quả Nam chấp nhận. Kiểm Pasted 1113×1483 và Portrait7. Giữ nguyên Noise v4, Paper v6, không chỉnh Zoom hay suy seed native. [Ảnh đối chứng lịch sử](../../.private/cap163/echo5.png).
- **Gameboy Camera** giữ Custom theo thứ tự `#0f0f0f #465d84 #93ca61 #f0f0f0`. Native ghi Adaptive, với bốn swatch đó trên hai nguồn. Pattern 5, Distance 1, Strength 2, Gamma 0,9, Step 3 cho ô 4×4, Normal 100%, không mask. Dither solo lệch 0/240.000 pixel ở 480×640 và 0/308.880 khi resize đầu vào về 540×720 trước Dither. Render ảnh lớn rồi thu nhỏ lệch 92.169 pixel. Giữ export full. Full ở 480×640 **NEAR** 41 ô khác, không phải hồi quy CAP155. [Đổi thứ tự resize](../../.private/cap163/game-scale.png) · [Full](../../.private/cap163/game-full.png).
- [Phân loại](../../tests/compare163.js) đối chiếu 143 preset tham chiếu, 142 Original và BridglandDamnman trên OFFSET, ORBITAL, ATLAS3. 1.719 cặp preview/PNG khớp. 858/858 lượt mở graph cũ giữ RGBA. Fresh 285/286 giữ nguyên. Gate delta thô báo ba khác biệt, cả ba thuộc Smudged Scan. Hai Motion Blur giữ nguyên, Layer Mix thứ ba từ procedural v2 sang Scan v7 tại CAP161. Chỉ nhận thay đổi khi cả hai graph và toàn bộ SHA RGBA trùng ledger, đã replay [solo](../../.private/cap163/smudged161-6161-ui1-photo.png). Không có thay đổi ngoài dự kiến. Không gán PASS native cho toàn catalog.

## Receipt Scans 12-ui10 · PASS thị giác solo

[Replay](../../scripts/capture/receipt163.js) · [Chart CAP142](../../.private/capture/mix142-12/manifest.json) · [Ảnh 1,92](../../.private/capture/receipt163/manifest.json) · [Cặp 1,46](../../.private/capture/receipt163still/manifest.json)

Panel Scale có keyframe. Cùng hiển thị 0:00.2 → 0:02.1 → 0:00.2, Chrome lần này đọc 2,14 → 4,05 → 2,14. Không suy Zoom từ số thời gian đã làm tròn. Đặt trực tiếp 1,92 để đo lại trạng thái CAP142, và 1,46 để giữ lựa chọn still của recipe gốc tại 0:02.1. Từng ca mới xác nhận bật/tắt/bật lại với ba preview ổn định mỗi trạng thái. Runner đọc thêm nhãn thời gian gộp khi không có nhãn current riêng. Seed UNKNOWN.

Texture `806e23c3-3149-4eb8-ae28-64640540f9f2.jpg`, SHA-256 `8b6557e2c4897ff90a744125f91c6e9e6afd9fa2e5de9996907fc9748790c845`, 1920×1254, 1.994.255 byte. Dùng lại một file của Receipt, Dot Matrix và Contour Lines. Tile, rotation 0°, Screen, Mix 0,52, RGB curve chéo. Blend If Gray, gate texture 0–1 cứng, gate ảnh 0–0,7009, tay nắm trên y 14,29% cho Shoulder 0,42855. Key tắt (#00c745, 0,05 / 0,1 / 1), Matte None, không invert. Layer bật, Normal 100%, không mask, không nhãn Archive. Không suy cho layer 12-ui11 hay 13-ui6.

| So 1:1 từ trái qua phải, native / Dust cũ / v6 | MAE cũ | v4 cùng JPEG | v6 | max v6 |
|---|---:|---:|---:|---:|
| [Chart 1,46](../../.private/cap163/12-ui10-still-chart.png) | 8,9695 | 0,1447 | 0,00337 | 1 |
| [Ảnh thật 1,46](../../.private/cap163/12-ui10-still-photo.png) | 9,5692 | 0,2746 | 0,00400 | 1 |
| [Chart 1,92](../../.private/cap163/12-ui10-chart.png) | 9,4234 | 0,1713 | 0,00437 | 1 |
| [Ảnh thật 1,92](../../.private/cap163/12-ui10-photo.png) | 9,4151 | 0,2708 | 0,00355 | 1 |

Vùng đo x toàn chiều rộng, y < 216 trên chart 480×320 và y < 500 trên ảnh 480×640, ngoài watermark. So 1:1 ở mép mũ, viền kính, trời và áo. Các chấm lớn giả đã được thay bằng vệt ngang đúng vị trí. V4 ngắt vân tại High dù tay nắm mềm. Trên ảnh thật 1,46, 18.191/18.224 pixel lệch hơn 1 mức nằm trên ngưỡng này. V6 đã có đáp ứng mềm và vẫn dùng UV Tile. Chọn nhánh này theo stock, mode và hai gate độc lập trong [registry](../../app/src/mixStock.js). Giữ phiên bản cũ khi mở project. Chỉ fresh `s4f5c52f94d06` chuyển sang Scan, không đổi màu hoặc kernel. **Full Receipt Scans chưa có đối chứng native tương ứng.**

## Phạm vi còn lại

37 PNG dùng lại gồm 10 Echo, 7 Gameboy/Dither, 7 ca bảo vệ CAP162, 12 solo Scan ở 6 slot và chart CAP142. 3 PNG mới dành cho Receipt Scans. Không tải lại ca trùng. #75 còn 42/63 procedural, #44 còn 11/14, #65 còn 11/12. Đây là hàng chờ, chưa phải số lỗi. Trong 64 slot, 50 có SHA nhưng chưa thuộc stock được phép phân phối đã tích hợp, 14 thiếu định danh. Không dùng tên Fibres, Dust hoặc kích thước để gán file. Ưu tiên xác minh quyền của `23a2c73b…` (7 slot qua #44/#75), sau đó đối chứng các setting khác nhau riêng. #0, #1, #9 và Scatter #43 vẫn HOLD. Không mở thêm nghiên cứu.

## Bản tích hợp

- [Kết quả 65 graph](../../.private/cap163/regression.json) trên ba fixture, gồm alpha, kiểm cả graph lưu của CAP162 và graph fresh sau mở lại. Không có thay đổi ngoài 12-ui10. Kết quả [worker](runs/ci-cap163/workers.json) trên ba artwork so với CAP161 (artifact trùng CAP162) chỉ đổi RGBA full ở Receipt Scans trên ORBITAL. Trên OFFSET và ATLAS3, thay đổi của slot không làm đổi đầu ra toàn stack. Không suy từ đó rằng mọi ảnh khác cũng như vậy.
- [12 PNG tải thật](../../.private/cap163/downloads.json) sau Save/Open trên Chrome, 6 ca mỗi bản. Preview, MIME, kích thước, RGBA khớp giữa web và offline. Echo, Gameboy và Dither đối chiếu lại với hash CAP162. Ảnh solo 1,46 khớp output v6 đã chốt. Mỗi file trong tám texture có đúng một bản base64 trong mỗi build. HTML 38.232.509 byte, tăng 755 byte, không thêm byte stock. WASM giữ SHA CAP162.
- 17/17 test scoped. Lần chạy unit đầu 326/327 do fixture CAP110 lấy recipe mới để dựng lại Dust cũ, dẫn tới lỗi relink. Đã khôi phục tham số Dust từ commit `9c9d1d9` (Scale 36, Seed 9794) trong test lịch sử, giữ golden. Sau sửa 327/327. Script tải file mở rộng từ 4 lên 6 ca mỗi nền tảng, đã sửa cả phép kiểm số lượng và cặp tương ứng. Không bỏ assertion.
- Các adapter ghi lại SHA nhận từ UI/Network theo từng slot. Không có SHA xác minh cho 14 slot. Không thấy panel ổn định cho Emulsion Lift, Pastel, Acid Dream, Washed Green và Marathon. Chín slot còn lại có panel nhưng không xác minh đủ nội dung ảnh. Các URL hoặc tên file giống nhau không được coi là SHA. Nhóm `23a2c73b…` có hai slot Scribble #44 với Amount khác nhau, không dùng chung một kết quả visual. Bảng CSV phân biệt SHA lịch sử, SHA đọc lần này và binding thực tế. Giá trị `INTEGRATED` chỉ cho biết đã có stock, không phải verdict full-preset.

### Tái lập

Trên snapshot Git CAP162 trước patch production, dùng comparator mở rộng với `node tests/regression162.js --priority --baseline=3fa1386`, sau đó `--catalog --baseline=3fa1386 --reviewed163` và thêm `--originals` cho lần thứ ba. Chế độ reviewed chỉ nhận cặp SHA CAP155/CAP162, kiểm toàn bộ graph và RGBA theo ledger. Mặc định gate vẫn báo mọi thay đổi. `node tests/compare163.js` kiểm lại ba file kết quả đã lưu. Không ghi đè snapshot CAP162. Trên bản tích hợp, `node --test tests/capture163.test.js` không cần dữ liệu riêng. `node scripts/capture/receipt163.js --factory` chạy offline với snapshot CAP155 và các manifest local, không gọi Export.

### Gate local sau khi khóa bản sửa

[Build](runs/ci-cap163/build.json) · [Core](runs/ci-cap163/core.json) · [Worker](runs/ci-cap163/workers.json) · [Factory](runs/ci-cap163/factory.json) · [Thời gian từng lệnh](../../.private/cap163/timing.tsv)

Cả 27 lệnh trong workflow chạy trên Mac đều có kết quả cuối thành công. Tính theo lượt thành công, tổng thời gian lệnh 1.606,31 giây, trong đó `qa:full` chạy một lần 1.247,24 giây. Lần unit đầu dừng ở fixture cũ sau 97,74 giây được giữ riêng. Chạy đối chứng CAP155 trước patch mất 17,47 giây cho hai preset ưu tiên và 396,14 giây cho catalog. Tải 12 PNG mất 20,57 giây. Không tính các thời lượng trên thành benchmark renderer.

Core xác nhận 221 ID, 894 field, không có field mất phản ứng hay bất ổn trong protocol. 220 project và 220 PNG tải thành công, một mục motion bị khóa. Báo cáo active6 và options6 trùng byte bản CAP161, gồm 60 và 24 NODE_DIFFERENCE đã có. Không suy Node và Chrome trùng tuyệt đối. Bản 1.0 là đối chứng lịch sử riêng trong factory.json, không dùng thay baseline CAP155. Không nâng verdict native từ gate local. Không có lần chạy CI từ xa cho patch này.
