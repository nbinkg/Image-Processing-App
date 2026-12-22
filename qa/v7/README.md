# Raster 0.7 · Add outcome

[Mở app offline](../../Raster.html) · [Bảng tra 220 ID](runs/qa7-05a2c4b-02/index.html) · [CSV](runs/qa7-05a2c4b-02/matrix.csv) · [Thống kê](runs/qa7-05a2c4b-02/summary.json) · [Hash bàn giao](runs/qa7-05a2c4b-02/build.json)

Bản bảo trì local từ 05a2c4b. Chỉ ảnh tĩnh. Không deploy. Không có phiên đăng nhập, thu thập lại hàng loạt hoặc PNG hãng mới. [Changelog Effect.app](https://effect.app/changelog) cung cấp mô tả stock film và bản in. Số đo panel dưới đây lấy từ bằng chứng lịch sử trong repo. **0 PNG hãng có state đầy đủ. Không có kết luận PIXEL_EXACT với hãng.**

| UX | Control | Recipe | Output |
|---|---|---|---|
| [219 lần tải project và PNG](runs/qa7-05a2c4b-02/catalog.json) trên Orbital, [76 Add/Reset](runs/qa7-05a2c4b-02/reset.json). Frame Drop chỉ bypass. | [77 schema](runs/qa7-05a2c4b-02/contract.json), [854 trường Inspector](runs/qa7-05a2c4b-02/panels5.json) và 5 giá trị chỉ để mở ramp cũ. [973 dòng Add](runs/qa7-05a2c4b-02/fields.csv). | 142 preset Explore và Pinkish Off-White ở footer. [833 slot](runs/qa7-05a2c4b-02/instances.csv) gồm 832 instance có panel và một lớp tự dựng. [9.774 dòng preset và 973 Add](runs/qa7-05a2c4b-02/settings.csv). | [660 ca Worker](runs/qa7-05a2c4b-02/cases.json), [220 so sánh 0.6 với 0.7](runs/qa7-05a2c4b-02/factory.json), [570 prefix và 170 kết quả](runs/qa7-05a2c4b-02/outcome.json). [Hai PNG cũ](runs/qa7-05a2c4b-02/downloads.json) chỉ APPEARANCE_ONLY. |

## Tầng đầu tiên thay đổi

Các số ở cột cuối là **Raster 0.6 → Raster 0.7**. Chúng cho biết ảnh đã đổi ở đâu, không chứng minh đã gần hãng hơn. [Portrait7](../../samples/portrait7.png) là minh họa tự vẽ 180×248, đã dùng phát hiện lỗi vật liệu. [NIGHT](../../samples/night7.png) là poster 257×381 mới sau khóa, chưa dùng tinh chỉnh. [Tám PNG tải thật](runs/qa7-05a2c4b-02/night7.json) trước và sau mở project khớp RGBA canvas và engine cho bốn ca bên dưới.

| Thao tác | Nguyên nhân đã cô lập | Điều thấy trên ảnh và phần còn thiếu |
|---|---|---|
| [Apply Riso Print](../../samples/Riso-Print-v7.project.json) | Tầng 2 trước đây lấy hai bản mặc định. Nay dùng ba bản Green, Fluorescent Red, Black với màu Raster tự tạo. Bốn Mix nhận 1 / .61 / .83 / 1. Ba texture giữ quan hệ 3, 5+6, 8+9. | [Trước](runs/qa7-05a2c4b-02/riso-print-prior.png) · [Sau](runs/qa7-05a2c4b-02/riso-print-current.png) · [NIGHT](runs/qa7-05a2c4b-02/night-15.png). Mực xanh lá và đen trội, hạt trắng rõ, chữ nhỏ đứt, đỏ còn yếu. Cần mẫu từng bản trên mảng phẳng và chữ, ảnh đăng ký bản, scale dịch và bốn trị grain ở cùng frame. |
| Add Instant Film | Atomic ID16. Stock Soft cũ vẫn mở được. 13 profile Raster tự tạo dùng đường cong 7 mốc và đáp ứng sắc độ riêng. Color Strength và Tone Strength tách riêng trong 5 module film. | [Trước](runs/qa7-05a2c4b-02/instant-film-prior.png) · [Sau](runs/qa7-05a2c4b-02/instant-film-current.png) · [NIGHT](runs/qa7-05a2c4b-02/night-instant.png). Tối xanh hơn, da sáng, không thêm khung. [12 patch × 3 EV × 13 profile](runs/qa7-05a2c4b-02/film.json). Cần readback hai trục Amount đang khóa, ramp và chân dung thật có quyền, từng stock. 13 profile không phải 13 LUT hãng. |
| [Apply Faded Copy](../../samples/Faded-Copy-v7.preset.json) | Đổi đầu tiên tại Mix tầng 2. Hai Mix Screen dùng hai vật liệu riêng. Tầng 3 nhận 18 swatch Crystals đúng thứ tự snapshot, Gamma .6, Strength 2 trên thang local. | [Trước](runs/qa7-05a2c4b-02/faded-copy-prior.png) · [Sau](runs/qa7-05a2c4b-02/faded-copy-current.png) · [NIGHT](runs/qa7-05a2c4b-02/night-11.png). Đã hết lỗi đơn sắc. Chênh lệch kênh trung bình 0 → 87,70 trên Portrait7. Hồng và lam gắt, chữ mảnh dễ lẫn. Cần menu Pattern 21 và Distance 1, phép đo pixelStep, hai bản scan hợp lệ. Bayer/Luma là lựa chọn Raster. |
| [Apply Teal and Peach](../../samples/Teal-and-Peach-v7.preset.json) | Curves → Gaussian Blur → Curves → Film Grain archived → Paper Scan. [Khóa bốn hash trước sửa](teal.json) cho Orbital, Alpha, KITE, TIDAL. | [Trước](runs/qa7-05a2c4b-02/teal-and-peach-prior.png) · [Sau](runs/qa7-05a2c4b-02/teal-and-peach-current.png) · [NIGHT](runs/qa7-05a2c4b-02/night-65.png). Bốn hash giữ nguyên, Portrait7 và chart không đổi pixel. Thiếu ảnh duyệt riêng, giấy hãng và saved state. |

Xem KITE đặt cạnh nhau theo bản [1](runs/qa7-05a2c4b-02/kite-1.png), [2](runs/qa7-05a2c4b-02/kite-2.png), [3](runs/qa7-05a2c4b-02/kite-3.png). Trên Portrait7 có 60 preset và một effect đổi output. [Tất cả dependency](runs/qa7-05a2c4b-02/dependencies.json) ghi theo operator và slot. [Trace](runs/qa7-05a2c4b-02/trace.json) có action, graph hash, thứ tự, nguồn từng giá trị, gate, mask owner và thứ tự kernel qua profile. Đối chiếu graph thực lưu từ UI trong catalog. Trace là kết quả chạy lại resolver có cùng graph, không phải log shader hãng.

## Cách dựng và mở file

- [Resolver](../../app/src/recipes.js) đọc [contract v7](../../app/src/recipe-settings.json). Thứ tự dưới lên nằm ở order, UI đảo thứ tự. Slot giữ nguyên khi đổi order. Sai version, operator, slot trùng hoặc thiếu palette sẽ báo lỗi. UID của bản vừa apply được cấp riêng. Default Reset bằng Add trong bản này. Giá trị user đã lưu được migrate độc lập với factory.
- 7.504 giá trị INHERITED_DEFAULT, 2.011 APPROXIMATION, 336 SUBSTITUTE, 206 OBSERVED, 14 DERIVED. OBSERVED chỉ ghi giá trị panel, không xác nhận output. Những field còn thiếu nằm trong bảng settings và asks theo ID. Mask và wrapper lịch sử giữ từ 0.6, không đủ căn cứ xác nhận toàn bộ. Không nâng các candidate thành VERIFIED_MAPPING. 114 override lịch sử có 80 chưa rõ frame.
- [Rà Dither](runs/qa7-05a2c4b-02/dither.json) gồm Add và 17 slot. Có 14 panel biết palette, trong đó 8 Adaptive tính lại theo nguồn, 6 bảng màu cố định. Vintage Poster, Digital Gobelen, Grunge còn dùng cấu hình local. Cần panel palette mở hết, thứ tự swatch, mode và output trước/sau đổi nguồn cho từng slot.
- [Vật liệu tự tạo](../../app/src/spatial.js) dùng 38 ID thay thế cho 95 slot Mix, Displacement, Texture Blur. SHA ghi hash mô tả vật liệu, không phải hash scan gốc. Cùng ID dùng cùng seed, gốc trên trái, scale ban đầu 36 theo Raster, rotation của lớp nếu hỗ trợ. Relief dùng độ cao chung, đảo sáng tối cho Multiply, lấy 50% xám làm trung tính cho Hard Light/Overlay và matte có alpha cho Normal. Bản thử dùng nền tối cho mọi mode làm mất chi tiết. Test nay bắt cả Normal và Hard Light. Không mô phỏng được vết xước, biên giấy hoặc grain đặc trưng từng scan.
- Sáu trọng số tách sắc Riso được quy đổi xấp xỉ theo hai miền âm chia 2, dương chia 3. Mỗi bản có grain, offset và solo riêng, in nhân truyền sáng trên nền giấy. Không lấy .002 làm px hay đồng nhất bộ .20/1/.33/1.84 với thang grain local. Stock và màu mực là thay thế. [Film](../../app/src/film.js) không tải dữ liệu hãng.
- [Mở lại v6](runs/qa7-05a2c4b-02/migration-6.json) trên Orbital có 142/143 recipe cũ giữ RGBA. **Red Lights đổi 1.682 pixel**. [v5](runs/qa7-05a2c4b-02/migration-5.json) đổi 31 và [v4](runs/qa7-05a2c4b-02/migration-4.json) đổi 87 trong 143. Hãy giữ bản gốc. App cảnh báo và chuyển bản sao, không có renderer cũ đóng gói kèm.

## Kiểm hành vi và phần chưa xác minh

[Luồng](runs/qa7-05a2c4b-02/transactions7.json) kiểm worker JPEG 11→12→13, đổi nguồn, Update opacity 25% Multiply có mask, thứ tự badge, hủy format và retry thật trước/sau đóng ZIP. Mỗi retry thành công có ZIP riêng, giữ nguyên phần xong. [Focus và resize](runs/qa7-05a2c4b-02/polish7.json) kiểm điểm Curves, Tab stop, gallery, wrapper và hủy trial có thông báo khi sang desktop. [Panel](panels/30-after.png) · [Gradient](panels/11-after.png) · [Điện thoại](panels/30-mobile.png). Trạng thái keyboard theo [bảng 0.3](../v3/shortcuts.md).

[Hồi quy](../../tests/v7.test.js) kiểm rounding Grid 41×36, Frame và key zero, nhóm rỗng, DOF .70–.95, nền UV cuối Perspective, ba bản in, alpha, màu từng streak, Apple II và 38 tone × 3 tile MacPaint. Giữ Depth Key trên camera và corners. Black Halftone điều khiển undercolor removal, không sinh K độc lập. Scatter có Hue + lightness và RGB cũ. JPEG desync, Blob đường cong, mặt nạ Echo và owner Smudged Scan vẫn cần reference. Không suy từ bằng chứng tĩnh sang motion.

[Bảng candidate](runs/qa7-05a2c4b-02/candidate-review.json) tái lập 22/28 màu, 8/42 checkbox khác giá trị và 46/369 số ngoài domain. Cùng biên nhưng khác bước giảm 14 xuống 10 trên 132 cặp. Đã hỗ trợ góc Perspective .01° và MacPaint .001. Cần đo Matrix offsets, Levels gamma 5, RGB Gain 5, Grid stretch âm, Threshold Distance và Stripe Min Thickness với Add/Reset độc lập trước khi quy đổi. Cả 88 dropdown chưa có bộ option hãng đầy đủ. Pinkish Off-White vẫn UNKNOWN_DENOMINATOR.

[854 trường hoạt động](runs/qa7-05a2c4b-02/active6.json) có 850 PNG khớp buffer, 4 debug chỉ preview, 854 Undo khôi phục. [286 option](runs/qa7-05a2c4b-02/options6.json) có PNG. So Node với Chrome có 58 và 25 ca DIFFERENT. [Chi tiết](runs/qa7-05a2c4b-02/renderer-review.json) phân loại theo đường xử lý, 57+23 qua Canvas/font, 1+2 qua thuật toán. OKLab lệch 180 kênh, tối đa 45. Rod lệch 5 kênh, tối đa 132. Chưa cô lập nguyên nhân chi tiết. [Giới hạn hồi quy](../../tests/renderer-deltas7.json) giữ số kênh, max và alpha theo ca trên máy này. Ca mới hoặc vượt giới hạn làm review thất bại. Bốn trường và sáu option zero trên fixture nhỏ giữ INCONCLUSIVE. Chín phép thử bổ sung có phản ứng A/B/A khi tách blob, đổi Warp và Spin.

[PNG offline KITE](runs/qa7-05a2c4b-02/kite-ui.json) và [TIDAL](runs/qa7-05a2c4b-02/tidal-ui.json) tính chung 17 preset × 2 ảnh đều khớp full canvas. Receipt lệch Node ở cả hai. Receipt Scans không lệch ở phép thử này. [Chart có ROI](runs/qa7-05a2c4b-02/downloads.json) dùng 256.502 pixel ngoài watermark, chỉ ngoại hình. Shift có SD vân 7,86 so với 4,61, khoảng đỉnh xanh 3,60 so với 3,67, biên trung vị 2 px cả hai. Comics có 3.255 đoạn tối so với 2.894, 45.708 pixel tối so với 43.622, biên 4 px cả hai. Không đổi Noise hoặc suy ngược frame. [Landmark và mask](runs/qa7-05a2c4b-02/mechanisms.json).

Muốn nâng trạng thái cần hai PNG hợp lệ tại cùng SHA input, crop, size, profile, alpha, seed, frame và snapshot panel độc lập, có UID, mask, blend, opacity, asset và ảnh từng tầng. [Case](../../scripts/case.js) hash bảng asset sắp theo ID. [Hai bitmap cùng ID](runs/qa7-05a2c4b-02/assets7.json) đã thử lưu và mở lại. [So manifest](../../scripts/chart.js) kiểm binding và metadata. Hash không xác minh nguồn gốc, cần người có quyền kiểm chứng capture. Synthetic chỉ test đường so. Ảnh gốc đục và watermark vẫn ở thư mục riêng.

## Performance và phạm vi đo

Mac cục bộ, Chrome 159.0.8154.113, viewport 1440×900, Fluxform 3840×2160. [Sáu lượt kéo](runs/qa7-05a2c4b-02/rig) theo cặp cold và warm. Đếm mutation sau khi vẽ draft vào canvas, không đo thời điểm màn hình vật lý quét pixel. Gate trên máy này yêu cầu ≥15 draft/s, p95 ≤100 ms và refine ≤1.000 ms. Tất cả sáu lượt qua. Kết quả giữa các lần có dao động vì chạy chung máy với các kiểm tra khác.

| Shift 4K, trung vị ba lượt | Draft đầu ms | Draft/s | p95 ms | Refine ms | Xuất, tải và giải mã ms |
|---|---:|---:|---:|---:|---:|
| Cold | 233 | 28,97 | 34,6 | 84,4 | 1.480 |
| Warm | 33 | 34,72 | 34,0 | 91,3 | 1.495 |

Cả sáu lần thả rồi xuất ngay đều dùng lại buffer full đúng nguồn, crop, graph và asset. PNG giải mã khớp canvas 4K. [Chạy riêng với stack đứng yên](runs/qa7-05a2c4b-02/latency7.json) có trung vị gửi lệnh tới Blob 1.111,5 ms, Blob tới tải và đọc file 19,2 ms. Phần đầu gồm clone, chuyển buffer và encode. Chưa tách đồng hồ riêng cho thuật toán nén.

| CPU tạo cache mới, ms | 0.6 median | 0.7 median | 0.7 p95 |
|---|---:|---:|---:|
| Shift | 2.897 | 2.436 | 3.098 |
| Dither | 350 | 344 | 355 |
| Grid Split | 1.156 | 988 | 1.003 |
| Halftone | 1.389 | 1.728 | 1.783 |
| DOF | 11.287 | 11.501 | 11.596 |
| Gaussian Blur | 2.085 | 2.193 | 2.318 |
| Abstract Comics | 10.520 | 10.507 | 11.014 |

[Trước](before.json) và [sau](after.json) có ba cặp tạo mới và cache hit mỗi stack. Với n=3, p95 là số lớn nhất. Cache hit nguyên graph 0–0,2 ms chỉ là tra kết quả đã lưu. Halftone chậm hơn trong lượt này. DOF và Comics vẫn tốn trên 10 giây khi dựng full mới. Có thời gian từng lớp, dung lượng cache và mẫu JS heap. Chưa có bộ đếm toàn bộ allocation hoặc VRAM. [Batch](runs/qa7-05a2c4b-02/multipart.json) 20 ảnh, peak RSS cộng tiến trình Chrome 2.183.856 KiB, có thể tính lặp bộ nhớ chung. [Scan 2K](runs/qa7-05a2c4b-02/scan7.json) trên đầu ra 256×256 khoảng 24 ms lần đầu, cache 0–0,1 ms và tắt 0,1–0,8 ms.

[WebGL2 thật](gpu.json) chỉ ở proxy Grid Split đủ điều kiện và DOF. Chín ca 320×240 lệch CPU tối đa 1 mức RGB8, alpha 0. Bài 41×36 kiểm riêng shift nửa pixel, lỗi compile DOF, mất context, GPU trở lại và ép CPU. Proxy 960×540 khi đổi opacity trả Worker khoảng 49–50 ms cho Dither, 114–119 cho Halftone, 32–33 cho DOF, 300–302 cho Comics. Đây là thời gian Worker, chưa đo kéo thực từng stack như Shift. Chưa thêm shader, ping-pong GPU hay renderer full GPU. Không cam kết byte của draft thu nhỏ.

## Chạy lại và kiểm tra độc lập

[Release sạch](logs/release.log) và [kiểm cuối](logs/final.log) chạy trên bản clone 05a2c4b phủ diff đang giao, không có thư mục riêng. Node 24.22.1, 97 test, build trùng HTML, Chrome Vite và offline, phím tắt, full QA. Đã cập nhật [workflow](../../.github/workflows/still.yml) chạy kiểm release trên push và PR. Chưa gửi code, chưa có kết quả GitHub Actions từ xa. [Hash sạch cuối](clean/final-build.json) trùng inputsHash workspace. Sau full suite chỉ cập nhật công cụ kiểm và báo cáo, giữ nguyên renderer, chạy lại comparator và các kiểm tra liên quan.

[Log workspace](logs/initial-workspace.log) có hai lỗi harness. Prefix ban đầu đưa Uint8Array chưa chuẩn hóa vào cache, khác quy tắc Uint8ClampedArray của trình duyệt. Bài sprite chưa gắn bitmap vào UID tạo sau import. Đã sửa cả hai, chạy lại [prefix](logs/prefix.log), [active và options](logs/active.log), rồi chạy trọn bộ ở clone sạch. Ca có dữ liệu riêng chạy thêm tại workspace. Hai PNG hãng không nằm trong HTML hay ZIP.

```sh
npm ci
npm test
npm run build
npm run e2e
npm run offline
node tests/editor.js --offline --keys
export RASTER_RUN="qa7-$(date +%s)"
RASTER_PARALLEL=1 npm run qa:full
node scripts/review7.js
node tests/polish7.js
node tests/night7.js
node tests/scan7.js
node tests/latency7.js
node tests/profile6.js
RASTER_GATE=1 node tests/editor.js --perf --warm
```

Muốn so lại 0.6 cần checkout có object 05a2c4b. Tạo thư mục .private/base06 và giải nén `git archive 05a2c4b app Raster.html` vào đó trước khi chạy full. Dùng `node tests/profile6.js --before` cho profile. Cần RASTER_RUN mới mỗi lượt full. Để giữ bản ghi cũ, chạy trong clone riêng vì gpu.json, panels và after.json là đầu ra cố định. Portrait7 và NIGHT do nhóm Raster tạo bằng code thử nghiệm trong [factory7](../../scripts/factory7.js) và [night7](../../tests/night7.js). Không đưa file font vào app.

### Ghi chú kiểm tra theo kích thước

Mở file v6 Red Lights trên Orbital, prefix 1–3 không đổi. Film Grain ở tầng 4 đổi 6.623 pixel do sửa Crystals trên kênh màu, Classic Film phía trên cho chênh lệch cuối 1.682 pixel. Shift không đổi trên năm fixture prefix. Riêng Portrait7 đổi 1.849 pixel tại Grid Split sau khi thống nhất rounding. Không dùng kết quả một kích thước để suy cho các kích thước khác.
