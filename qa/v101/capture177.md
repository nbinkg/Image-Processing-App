# CAP177 · Adjust & Color · QA_PENDING

Nền 2849fb3. [Ledger](ledger177.json) ghi SHA input, output, manifest, state, ROI và bản build. 14 PNG Effect.app mới và 7 ảnh tái dùng. Chỉ kiểm operator solo. Chart 480×320 lấy y < 216, ảnh thật 480×640 lấy y < 500. Các liên kết ảnh cần kho đối chứng local.

| Effect | Kết quả và phạm vi |
|---|---|
| #0 Color Grading v3 | **PASS cơ chế Strength**. [Strength 0,5 và dự báo từ endpoint native](../../.private/cap177/grade177-transfer.png). Khớp trong 1 mức RGB sau khi giới hạn endpoint, giải mã sRGB, trộn tuyến tính rồi mã hóa lại. Chỉ đổi nhánh Oklab của graph mới, giữ nguyên đầu ra ở 0 và 1. **HOLD** toàn bộ wheel, phân vùng và gamut. |
| #1 Hue Curves | **PASS chart** [OKLab Sat35](../../.private/cap177/hue177-oklab100.png). Pure red 224/82/67, MAE 0,286, max 2 trên 103.680 pixel. [Sat65 cũ](../../.private/cap177/hue169-D.png) trong gamut max 2 nhưng ngoài gamut MAE 11,919, max 68. Đỏ native 247/0/52 và Raster 255/0/0. **HOLD**, chưa có quy luật xử lý gamut và holdout cho thay đổi mới. |
| #4 Hue/Saturation v3 | **ROI_EXACT** ở Add Hue 262°, Sat 1, Preserve ON, Invert OFF và khi đổi sang OFF/ON. Nhánh mới đảo cả RGB sau xoay và xử lý saturation quanh Y601, trước clamp. [Ảnh thật Hue 27°, Sat 1,09](../../.private/cap177/control177-4-photo.png) MAE 10,31 → 0. Ba ca cũ max 1. |
| #5 Color Balance v3 | **ROI_EXACT** Keep Luma ON, Zone All. Bảo toàn tổng R + 2G + B trong miền lũy thừa Gamma sau nhân gain. Chart +0,4/−0,7/−1 Gamma 2. [Ảnh thật −0,14/−0,87/−0,69 Gamma 3,06](../../.private/cap177/control177-5-photo.png) MAE 21,26 → 0. Giữ đường cũ cho Zone riêng và Gamma dưới 0,2. |
| #13 Threshold v3 | **ROI_EXACT** Source Fill 128, Ink #1465b2, Blend 1 Multiply, 2 Screen, 3 Overlay, 4 Soft light. Bao gồm phần trắng ngoài mực. [Soft light #b73484, Strength 0,72](../../.private/cap177/control177-13-photo.png) ROI_EXACT trên ảnh thật. **NEAR** Divide 6, max 1 kể cả [mẫu số 0, Strength 0,5](../../.private/cap177/control177-13-zero.png). Chưa có native cho mọi tổ hợp Edge. Inspector giữ Ink 5 và chế độ nền giấy 0. |
| #14 Monochrome v2 | **PASS Add/Reset** với 0,683/1,155/0,199, Normalize ON, tint trắng. Readback mới khớp [Cotton solo đã lưu](../../.private/cap177/tone146-cotton.png), ROI_EXACT. Giữ kernel. |

Ảnh #4/#5/#13/#14 lần lượt là native, CAP176, CAP177. CAP176 chưa có năm blend này nên cột giữa #13 dùng Source Fill cũ. #14 dùng mặc định Add cũ. Ảnh #1 là native và Raster. Ảnh #0 kiểm riêng phép trộn, dùng endpoint đo được trong script QA. Engine tự tính endpoint của Raster.

## Phép thử Strength

Giữ Shadow radius 0,30 hue 175°, pivot −3/−0,5/1,2/2 và Falloff 0,5 của grade174-shadow. Chỉ xuất thêm Strength 0,5. Dùng mô hình wheel gần đúng CAP174 để phân nhóm clipping và ước lượng hai giả thuyết cuối. Chỉ tính vùng có trọng số Shadow ≥ 0,01. Mỗi ô ghi MAE RGB / sai số lớn nhất theo byte.

| Vùng | Tuyến tính sau clamp | Trộn encoded | Trước clamp | Nửa wheel |
|---|---:|---:|---:|---:|
| Trong gamut, 39.148 px | 0,208 / 1 | 0,483 / 11 | 0,249 / 1 | 0,255 / 1 |
| Clip, 9.360 px | 0,239 / 1 | 1,942 / 11 | 2,914 / 17 | 3,085 / 18 |

## Hồi quy và bàn giao

- 70 slot trong 59 preset, 66 slot bật. Thêm 11 look bảo vệ. 210/210 graph cũ sau mở lại khớp RGBA trên 3 fixture, 89/89 slot texture đúng registry. Chỉ 8 preset mới áp thay đổi pixel ở Strength trung gian của #0 gồm Y2K Flash, Y2K Summer, Backrooms, Fallen Angels, Twilight, Emulsion Lift, Handheld Portra và Slow Shutter. Chưa đo full preset native.
- 94 test scoped đạt. 160 panel, 895 descriptor. 68 control trong probe sáu effect có phản ứng và lặp lại ổn định. Với InkBlend dùng mực màu vì Multiply với đen trên nền trắng trùng Ink. Chrome kiểm sửa số, slider, Undo, Save/Open, dựng năm state bằng Add/Reset và xuất PNG. 10 cặp web/offline khớp RGBA. Đã chạy WASM và mixed WebGL2 #5 → CPU #0/#4/#5/#13 → WebGL2 #6. Các nhánh mới dùng JS.
- Thử tải dồn có giới hạn. 13/13 PNG thực 48×32 giải mã đúng kích thước. Save Project có 11 lần gọi tải JSON trong 998 ms, nhận 10 file đúng, lần 11 hết 5 s chờ. Chưa xác định nguyên nhân sau bước gọi tải. Không sửa luồng xuất. Giữ #12 và #9 CAP176, equal-K Gamma 2,2 vẫn NEAR, chưa có phép phân biệt mới.
- Thu và đọc panel 151,33 s, replay 1,62 s, build 7,74 s, consumer 41,00 s, Inspector 9,09 s, PNG web/offline 34,53 s. Web 96.208.542 byte, Raster.html 98.097.280 byte. CI #83 trên baseline tách riêng. Full QA chờ batch tích hợp trước nghiệm thu.

## Chạy lại local

Cần checkout CAP176 app/src trong .private/cap177 và các capture gốc. Với workspace mới, giải nén git archive 2849fb3 app/src vào thư mục đó và cung cấp Hue.json cùng Monochrome.json từ readback. Giữ nguyên manifest và ảnh gốc.

```sh
node qa/v101/replay177.mjs
node qa/v101/consumers175.mjs --tone177
node --test --test-concurrency=1 tests/capture{110,139,146,148,153,156,174,176,177,173}.test.js tests/solo119.test.js tests/still.test.js tests/round3.test.js tests/graph.test.js tests/v{4,5}.test.js
npm run build
node tests/wasm156.js
node qa/v101/fields174.mjs --tone177
node tests/export162.js --tone177
RASTER_RUN=cap177-panels-$(date +%s) node tests/panels5.js
RASTER_RUN=cap177-probe-$(date +%s) node scripts/probe.js --tone177
```
