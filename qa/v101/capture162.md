# CAP162 · Echo, Gameboy Camera và hồi quy giữa các bản Raster

**Giữ nguyên engine và preset.** Cùng graph và kích thước, hai ca báo lỗi không đổi RGBA từ CAP159 tới CAP161 trên bộ ảnh thử. Có thể tái hiện khác biệt rõ của Gameboy ngay cả khi tắt Curves bằng cách đổi thứ tự resize. Echo còn khác ở Zoom Blur và cấu trúc hạt. Chưa có project, bản xuất và bản Raster cụ thể của lần Nam thấy lỗi nên chưa thể gán nguyên nhân duy nhất cho lần đó.

[Ledger theo từng graph](ledger162.json) · [Bản offline đã đo](../../Raster.html) · [CI #68](https://github.com/nbinkg/Image-Processing-App/actions/runs/52236119140). GitHub hoàn tất SUCCESS cho commit CAP161. Kết quả này chỉ áp dụng cho baseline đã push. Ảnh trong các liên kết riêng chỉ mở được ở máy QA. Xem ảnh ở 100%. Các vùng so đều ở trên watermark. Giữ nguyên PNG gốc.

## Gameboy Camera

[Ảnh 1:1 khi đổi thứ tự resize](../../.private/cap162/game-scale.png) · [Dither solo](../../.private/cap162/game-solo.png) · [Full, rồi thay đầu vào Dither bằng PNG Curves native](../../.private/cap162/game-full.png) · [Bản 1.0 so với hiện tại](../../.private/cap162/dither117-blind.png).

Hai lần mở đúng preset bằng Chrome với gói Free của Effect.app. A/B/A bằng nhau khi khôi phục. Native Pattern 5, Distance 1, Strength 2, Gamma 0,9, pixelStep 3. Ô thực 4×4. UI ghi Adaptive, bốn swatch đầu giữ đúng thứ tự `#0f0f0f #465d84 #93ca61 #f0f0f0` trên cả hai nguồn. Raster lưu Custom với bốn giá trị đó. Wrapper Normal 100%, không mask. Frame/seed native không đọc được. Kiểm tra chỉ áp dụng cho trạng thái này.

| Đối chứng ngoài watermark | Kết quả | Nhận định |
|---|---:|---|
| Dither solo 480×640, y < 500 | 0/240.000 pixel lệch | ROI_EXACT |
| Pasted 1113×1483, ảnh đầu vào bilinear tâm pixel về đúng 540×720 rồi Dither, y < 572 | 0/308.880 | ROI_EXACT. Dùng base native #12 làm input cũng khớp. |
| Cùng nguồn, chạy Dither full rồi mới thu về 540×720 | 92.169/308.880 | FAIL nếu đem so với Free. Hạt nhỏ, chữ trên áo và mây mịn đi. 1.447 màu sau nội suy so với 4 ở native. |
| Thu nguồn bằng trung bình diện tích trước Dither | 1.216 pixel, 76 ô | Bộ lọc resize cũng có ảnh hưởng. |
| Curves riêng trên 480×640 | 74.690 pixel, tối đa 1 mức/kênh | NEAR. Sai lệch đầu tiên ở #2. Chưa xác định do độ chính xác điểm, nội suy hay lượng tử hóa. |
| Full Gameboy 480×640 | 656 pixel, 41 ô trên 15.000 | NEAR. Một số ô đổi màu ở rìa mặt, kính và vùng chuyển sắc. |
| #30 nhận đúng PNG Curves native | 128 pixel, 8 ô | Giảm mạnh. Không biết buffer trước khi hãng mã hóa PNG có trùng input đó không. |

Các kích thước khác nhau của ảnh người mặc áo trắng dùng lại cùng cảnh. Không tính chúng là các holdout độc lập. Hai ảnh solo cũ CAP115 chart và CAP117 blind vẫn ROI_EXACT. [CAP115 ảnh thật](../../.private/cap162/dither115-photo.png) lệch 4 ô. Trên blind, thay riêng pitch thành 3 làm lệch 45.781 pixel, đổi riêng Cross grid lệch 38.576, RGB lệch 20.080. Không có bằng chứng đổi nearest-color hay palette để khắc phục vấn đề kích thước. Thử nghiệm resize giữ nguyên crop của từng lượt. Không làm giảm kích thước xuất Raster để bắt chước giới hạn Free.

## Echo

[So native / Noise2 Paper2 / Noise4 Paper6](../../.private/cap162/echo5.png) · [Hai kích thước làm việc](../../.private/cap162/echo-size.png) · [Zoom với hai mask](../../.private/cap162/echo7.png). Dùng 10 PNG lịch sử #4–13, loại #3. SHA file theo CAP105, SHA RGBA và các graph replay theo CAP123. Đây là trạng thái do người dùng mô tả trước đây, thiếu readback máy ở thời điểm export. Pasted 1113×1483, PNG 540×720, đo y < 572, seed Raster 27, seed/frame hãng UNKNOWN.

| RGB MAE chẩn đoán | Full rồi thu nhỏ | Thu nguồn trước |
|---|---:|---:|
| Base #12 | 0,003 | 0,003 |
| Zoom không mask #9 | 3,081 | 2,966 |
| Zoom + Shape/Range #7 | 1,783 | 1,699 |
| Noise solo #11 | 6,321 | 7,360 |
| Zoom → Noise → Curves #6 | 7,996 | 9,069 |
| Paper solo #13 | 2,165 | 1,603 |
| Full #5 | 6,728 | 7,068 |

**NEAR.** Khác biệt đầu tiên so với hãng xuất hiện ở #70 trước mask, thấy ở biên gấu áo và các bóng dịch. Không có PNG chỉ Zoom → Noise, không suy riêng sai số Curves bằng hiệu hai MAE. Đo RMS luma của biến thiên so với base trong vùng trời x ∈ [358,520), y ∈ [7,65), Noise riêng cùng kích thước được 8,36 so với 8,40. Ở full, RMS tương ứng 10,41 và 10,77. Trung bình vùng mũ của Raster 41,53/36,61/31,80 so với 40,92/35,86/31,27. Trên ảnh gốc rồi thu nhỏ, hạt trời mịn hơn dù MAE thấp hơn. Không đòi trùng vị trí noise.

CAP122 và CAP123 cùng pixel sau Zoom, khác đầu tiên ở Noise #76. Khi giữ nguyên các lớp khác, Noise2/Paper2, Noise2/Paper6, Noise4/Paper2 và Noise4/Paper6 lần lượt cho 7,808 / 6,824 / 7,712 / 6,728 trên #5 ở đường full rồi resize. Đổi giấy đóng góp phần lớn chênh lệch này. Mở lại graph CAP122 vẫn có đúng ảnh cũ. CAP123, CAP159, CAP160, CAP161 có cùng RGBA fresh ở ảnh đã thử.

## Phạm vi và bằng chứng

- HEAD `802a3b8572f87235a1cc50b03c3a7827aac0c614`. Đối chiếu khóa engine, 441 đầu vào build, 368 file web ngoài .DS_Store. HTML `282a01d51bc844ffa0761c07dfb63abdf2ff8b2313147dfa1062eee7a689c07f`, WASM `38d5884ab2d8d2becb3c6e5ac3b8c5392ff62b9211d300413c4f835d58e0e92d`. Các SHA worker, module, graph, source, texture gốc và sau giải mã có trong ledger. Không build lại, không cập nhật golden.
- Snapshot riêng 1.0 xác minh 26 file nguồn và HTML trùng Git `6c76480`. Không có bằng chứng đó là bản Nam duyệt. [factory.json](runs/ci-cap161/factory.json) dùng Portrait7 180×248. Xác nhận 117/143 fresh khác, 26 không khác. 29/117 đổi pixel dù không có field params đổi. Echo khác 44.637/44.640, bắt đầu ở #70 với 24.085. Gameboy khác 18.019, Curves giữ nguyên, #30 đổi từ Cross grid pitch 3. Mở lại 143 graph lịch sử giữ 143/143 RGBA. Chưa nghiệm thu native hàng loạt.
- Chrome 159.0.8154.113, macOS arm64. Sáu artifact từ 1.0, CAP122, 123, 159, 160, 161. 110 cặp ưu tiên qua worker mới, không dùng cache cũ. 90 lần mở project JS qua các bản. Graph sau đọc trùng hệt trong một bản được render chung. 18 kiểm tra opt-in khớp JS, trong đó 16 có đoạn tăng tốc. CAP159 solo #30 chạy CPU ở cả hai chế độ. CAP160/161 chạy WASM hoặc WebGL2 thật ở #30. Echo WebGL2 đi theo CPU #70 → WASM #76 → WebGL2 #2 → CPU #61. Không đổi backend mặc định.
- CAP159 → CAP160 → CAP161 trên OFFSET, ORBITAL và ATLAS3. 143 preset tham chiếu, 142 biến thể Raster Original và BridglandDamnman. **285/286 không đổi.** Chỉ Smudged Scan fresh đổi cả ba ảnh ở lớp thứ ba #75 v2 → v7, slot `s9a1bf33b0ea6`. Hai prefix Motion Blur giữ RGBA. Đã xác minh lại hai receipt solo, không suy toàn preset đạt. Cả 2.577 cặp preview và PNG khớp, gồm 2.574 ca fresh và 3 render riêng cho graph lưu khác fresh. Mỗi bản đọc lại toàn bộ graph CAP159 trên ba ảnh. Không có delta ngoài dự kiến. Các ca thiếu native cùng state được ghi riêng trong ledger.
- Tái dùng 20 PNG riêng biệt gồm Echo 10, Dither 3, [Faded full](../../.private/cap162/faded143full.png), [Pink full](../../.private/cap162/pink131photoFull.png), [Paper Towel full](../../.private/cap162/pink131photoTowel.png), [Crumpled](../../.private/cap162/crumpled134photoB.png) chart và ảnh, Smudged solo chart và [ảnh](../../.private/cap162/smudged161-6161-ui1-photo.png). Bốn PNG mới đều cho Gameboy, [manifest 480](../../.private/capture/game162/manifest.json) và [nguồn lớn](../../.private/capture/game162large/manifest.json). Không thay bất kỳ asset hay renderer nào.
- [Scatter #43](../../.private/cap162/scatter/result.json) HOLD. Bảo toàn [lỗi đầu](../../.private/cap161/first-failure/trace.json) 88 pixel, max 59, alpha không đổi. Đầu dò ban đầu không khởi động được với blob lồng. Sau khi đổi cách chèn đầu dò, phiên bị ngắt khi log dừng sau #42. Không có buffer #43 trong lượt đó. Khôi phục chuỗi từ đầu cho một lần đo hoàn tất. Hai worker khác nhau, cùng token 1444, cùng input/graph, MinSize 2,34, Seed 27. Quan sát getImageData có sẵn trước encode. Cả hai buffer, preview và PNG giải mã cùng `c1e93284…`. active6 trùng byte với CAP161, gồm 60 NODE_DIFFERENCE. Chưa có nguyên nhân cho PNG cũ `a6d1efb7…`.
- 8/8 PNG tải thật sau Save/Open, cùng MIME, kích thước, preview và RGBA web/offline. Ca đầu dừng vì UID test ngắn hơn 5 ký tự, sửa fixture rồi kiểm lại nguyên graph. 18 test scoped và 1 test gate, gồm 77 Add/Reset, 837 slot, các khóa lịch sử và Smudged. Không chạy lặp release local vì không có patch production. Không mở CAP163.

### Chạy lại

Để kiểm commit mới trên cùng máy, dùng hai lệnh dưới đây. Cần đủ lịch sử Git, Chrome và dependency của project. Lệnh đọc HTML đã lưu trong từng commit, kiểm các blob Git, render trực tiếp và báo lỗi khi có thay đổi chưa duyệt. Mỗi ca so cả graph cũ đã lưu, fresh, preview và PNG. Không dùng PNG native cho hai lệnh này.

```sh
node tests/regression162.js --catalog --baseline=802a3b8
node tests/regression162.js --catalog --originals --baseline=802a3b8
```

Trên đúng snapshot CAP161, dữ liệu QA riêng và các artifact đã khóa, dùng `--priority`, `--catalog`, `--catalog --originals` không truyền baseline. Tiếp theo chạy lần lượt `node tests/history162.js`, `node tests/receipts162.js`, `node tests/game162.js`, `node tests/echo/scale162.js`, `node tests/compare162.js` và `node tests/export162.js`. Replay chỉ đọc PNG native đã có. Ledger giữ riêng trạng thái native, đường backend và kết quả nội bộ. Các pha đo được cộng lại 748,78 giây, không tính thời gian viết code, chờ CI, thao tác native hoặc phiên ngắt. Trong đó 69,43 giây kiểm ưu tiên, 319,04 + 219,92 giây kiểm catalog, 24,13 giây cho Portrait7, 24,47 giây replay receipt cũ, 42,10 giây cho chuỗi Scatter hoàn tất, 13,54 giây cho tải file và 28,08 giây test scoped. Khởi động đầu dò lỗi 31,90 giây và fixture UID lỗi 3,75 giây ghi riêng.
