# CAP126 · Levels v2 và thử nghiệm GPU cho Teal

Bản local trên `b61fe4e947e557e6fcb7f8eebc49f74fbce337e9`, engine `52adc0e1c1d7`, [HTML offline](../../Raster.html) SHA-256 bắt đầu bằng `a057c724d756`. **Dùng Levels v2 cho Add, Reset chủ động và factory mới. Giữ CPU cho editor và export.** Không đổi stock, Paper, Noise, màu mực, Gaussian hoặc các preset riêng lẻ.

[Ảnh 1:1](../../.private/cap126/proof.png) · [Đo theo ca và SHA](../../.private/cap126/results.json) · [Panel theo slot](panels126.json) · [Manifest](../../.private/capture/) · [Regression](../../.private/cap126/consumers.json). PNG và receipt chỉ có trên máy QA. Mỗi hàng ảnh đọc từ trái sang phải theo thứ tự Effect.app, Raster cũ, phương án kiểm tra. Ba hàng đầu là Levels v2 (đảo kép cũ trên chart, đảo sáng trên ảnh thật, gamma 1,34). Hai hàng kế thử giảm radius 0,5 ở 2,97 và 4,31 với Aspect −1,16. Hai hàng cuối là Halftone hiện hành so với v2 thử nghiệm ở rough và capped. Hai phương án cuối vẫn HOLD.

| Operator | Kết quả quan sát và quyết định | Phạm vi |
|---|---|---|
| 7 Levels | **PASS trong các ca solo bên dưới.** Hai đầu mút đã biểu diễn chiều biến đổi. Sáu slot còn sót Invert của recipe phác thảo. Resolver bỏ đảo lần hai ở các cặp ngược có nguồn panel và không có Invert tường minh. Luma Only v2 dùng (R+2G+B)/4 rồi cộng độ lệch chung. Midpoint vẫn là lũy thừa 1/γ, mở đúng khoảng 0,2–5 bước 0,01 và đưa Add về 0–255. | 26 slot, 18 preset. Angelic, Old Painting, Soft Editorial ×2, Cute Fungus, Type Distreess II hết đảo kép. A Kind of Blue có hai instance đảo hai đầu khác nhau. |
| 58 Risograph | **PASS trace.** Bỏ đối số Portra thừa trong Object.hasOwn. Test so đồng thời mã HEX, tên và CAP120_DRY_SPOT cho mực có ID đo được. | 12 slot. Không đổi màu Riso. |
| 72 Gaussian | **FAIL ở biên và Aspect.** Đơn vị pixel ổn định ở hai kích thước đã thử. Gán Strength trực tiếp hoặc trừ 0,5 đều chưa tái hiện biên. | 66 slot / 49 preset. Giữ nguyên. |
| 60 Halftone | **FAIL về cạnh hạt.** Line và Cotton hiện hành chỉ bật K, Total ink 300%, roughness 0,43 / 0,60. UI hiện hành khác 6 Archived. | 9 slot. Chưa gán đồng loạt 3 hay thay Ragged. |
| 24 Bloom, 19 Halation | **UNVERIFIED cho PNG.** [A/B/A preview](../../.private/cap126/light.log) thay đổi rồi trở lại ở cả 4 biến. MSX ASCII có Factor 0,22, blend index 1 và tonemapper 7 so với Add 0,60 / 0 / 0. Handheld Portra có Local 0,070, Global 0,105, Hue 0,26. Không đủ căn cứ đổi sang Radius, Spread hay RGB. | 15 và 7 slot. Giữ HOLD. |

## Đối chứng

Chrome 159 trên Mac, một workload nặng mỗi lượt. **14 PNG tái dùng** gồm 10 ca Teal và Portra CAP123–125, 4 Halftone CAP120. **9 PNG chẩn đoán mới** gồm 4 Levels và 5 Gaussian, thêm 2 Levels trên một holdout độc lập. Không tải lại ảnh cũ. Runner kiểm SHA nguồn, receipt tải mới, trạng thái trước và sau export, kích thước, crop toàn ảnh, Normal 100%, không mask. Nhóm nhiều ảnh có A/B/A. Seed và frame không đọc được giữ UNKNOWN. ROI từ y=0 đến trước 416 trên chart 512², 176 trên 256² và 500 trên ảnh 480×640. Chỉ so alpha native đục trong các ROI này.

- **Levels**. Đảo input ở Angelic trên chart giảm MAE RGB 129,628 → 0,015. Nếu chỉ bỏ Invert vẫn còn 10,924 do trọng số luma cũ. Midpoint 4 với Luma Only và midpoint 4 đảo output theo RGB đều ROI_EXACT. Đảo input với gamma 1,04 và OutputBlack 0,14 lệch tối đa 1 do đổi điểm đen sang byte 36. Ảnh thật đảo input 3,775 → 0,285, gamma 1,34 từ 0,279 → ROI_EXACT. Không thấy lệch màu đáng kể ở 1:1 sau sửa. Không có PNG Add trung tính riêng hoặc PNG cả 18 stack. Receipt Scans tại 0:00.6 và Strobe tại 0:00.3 khác giá trị lưu. Giữ nguyên giá trị theo frame của recipe.
- **Gaussian**. Tại 2,97, độ rộng vạch ở nửa đỉnh x/y khoảng 7,17 px native và 8,80 px CPU ở cả hai độ phân giải. Điểm sáng đơn 5 / 3. Vạch ở x=0 đo native / CPU bằng 131 / 84 tại Strength 14, 140 / 92 tại 4,31 và 145 / 97 tại 2,97. Giảm 0,5 đưa MAE 2,97 từ 1,359 về 0,587 nhưng vạch biên vẫn chỉ 99. Ở 4,31 và Aspect −1,16 đỉnh x/y là 76/8 thay vì 28/14, MAE 8,431 → 9,288 với giả thuyết trừ 0,5. Đây là ca solo Normal, không phải toàn stack Faded Copy với Screen. Chưa biết hàm Aspect đầy đủ hoặc kernel native.
- **Halftone**. So mức thay đổi giữa hai PNG trên cùng nền. K → rough (0 → 1), MAE giữa trạng thái native / Raster hiện hành / v2 là 8,82 / 41,29 / 7,75. V2 vẫn tạo biên tròn, mảng trắng khác native và MAE so với native rough 17,40. Add → capped (300 → 200%) là 1,69 / 8,64 / 4,79. Tổng mực không thể chạm 3 bản khi chỉ bật K. Không dùng ca này để suy ra giới hạn CMYK.
- **CAP125**. Teal trước Film Grain và Paper có MAE 1,884. Full Teal 3,757 và hash cũ giữ nguyên. Portra 800 v2 chờ người dùng duyệt. Không suy ra parity toàn bộ bốn consumer.

## GPU · giữ pilot sau cờ thử nghiệm

[Backend](../../app/src/curveBlurPilot.js) chỉ được truyền qua ctx.curveBlurPilot trong [test Chrome](../../tests/gpu126.js). Đo nguyên prefix Teal Curves → Gaussian → Curves trên CPU hiện hành đã khóa, radius 2,97, opacity trong 0,23. Chỉ nhận 3 node Natural / Normal, không mask, wrapper 100%, Aspect 0, radius 1–3. Sáu lượt box premultiplied RGBA32F và hai lượt chuyển qua bảng Curves, làm tròn về byte giữa operator. Một upload ảnh, một readback cho mỗi cache miss, cache riêng. Mất WebGL2, thiếu float FBO, graph ngoài phạm vi hoặc lỗi GL quay về CPU.

| Input | N warm | CPU đầu / p50 / p95 ms | GPU đầu / p50 / p95 ms | Texture cấp phát |
|---|---:|---:|---:|---:|
| 512² | 12 | 58,0 / 35,9 / 51,2 | 158,1 / 2,9 / 7,1 | 10 MiB |
| 1920×1080 | 8 | 280,7 / 298,4 / 320,6 | 22,5 / 10,8 / 14,1 | 79,1 MiB |
| 3840×2160 | 5 | 1269,9 / 1218,6 / 1255,4 | 61,1 / 34,8 / 41,3 | 316,4 MiB |

[Số liệu](../../.private/cap126/gpu.json). Không cache, đo render tới khi có RGBA ở CPU, gồm truyền dữ liệu, loại trừ decode và encode. GL context tạo trước, lượt 512 đầu gồm compile, hai kích thước sau cấp lại texture cùng program. Ảnh lớn lặp dữ liệu chart để so cùng tải. P95 với ít mẫu gần số lớn nhất. Cache hit CPU và GPU p95 0,1 ms, không truyền ảnh. Cache CPU 4K giữ 94,9 MiB, pilot giữ 31,6 MiB ngoài texture. Không đo peak RSS.

Trọng số opacity theo phần trăm nguyên loại bỏ 294 kênh lệch do tie trên chart. PNG 512 giải mã khớp [CPU](../../.private/cap126/gpu0.png) và [GPU](../../.private/cap126/gpu1.png) cùng hash prefix CAP125. Chart lớn và fixture alpha 113×77 tại 1, 2,97 và 3 cũng khớp. [Radius 0,5](../../.private/cap126/subpixel.json) lệch 5 kênh nên đã loại khỏi gate. **NEAR trên KITE** còn 2 giá trị RGB lệch 1, alpha khớp. Chưa chứng minh tích lũy float cho mọi ảnh tương đương tổng trượt Float64 CPU. Hiệu quả khi warm rõ, chưa duyệt thay CPU.

## Regression và chạy lại

- [35 graph × 4 ảnh](../../.private/cap126/consumers.json) giữ RGBA khi mở snapshot CAP125. Fresh thay đúng 10 preset trên 40 lượt, gồm Vintage Print, Old Painting, Soft Editorial, A Kind of Blue, Cute Fungus, Angelic, Bronze Vessel, Type Distreess II, MSX ASCII và Emboss Dirt. Echo, Teal Match, Original, BridglandDamnman và các consumer Portra còn lại không đổi. Gamma cũ 0,1–3 vẫn mở và sửa được.
- [54 test mục tiêu](../../.private/cap126/final.log) 6,17 s. Phục hồi marker và Invert cũ khi dựng graph CAP110, giữ golden. Probe Luma Only với gamma 1,34 đổi 19.625 byte, repeat 0. [Build](../../.private/cap126/build.log) 0,82 s, [7 PNG offline](../../.private/cap126/browser-final.log) 5,21 s, [E2E](../../.private/cap126/e2e.log) 23,28 s. Mở lại gamma 4 ở worker mới khớp bản đã sửa. Differential 7,43 s, benchmark GPU 15,57 s. Runner ghi 16,51 s mở, Add, sửa và tải ở 6 nhóm, chưa gồm khảo sát panel. Replay cuối 2,93 s gồm 1,36 s render.
- [qa:wave](../../.private/cap118/7-19-24-72-52adc0e1c1d7/wave.json) trả **exit 1** đúng hai dòng CHANGED_REVIEW. Replay riêng dựng lại hash preview cũ của 7-add và 7-edit (24–235) và mới (0–255). Block MAE giảm 9,102 và 9,797. 9 preview khác bất biến. Không dùng allow-changes, không thay baseline. GitHub Actions #32 **BLOCKED** do [HTTP 404](../../.private/cap126/ci.json) và thiếu phiên GitHub có quyền đọc. Chưa xác minh release checks. Không chạy Linux, full catalog hoặc phát hành.

```sh
npm run qa:wave -- --scope=7,72,19,24
node scripts/capture/measure126.js --review-wave
node tests/consumers118.js .private/cap126/ 7
npm run build
node tests/solo119-browser.js 7
node tests/gpu126.js
```

Replay cần kho ảnh local. Snapshot tại .private/cap126/head lấy từ git archive b61fe4e app/src package.json. **CAP127 đề xuất** cô lập Bloom Factor ở cùng blend và tonemapper, sau đó đo Local/Global Diffusion trên impulse và Hue trên vùng sáng. Giữ riêng vấn đề biên Gaussian và tách mực CMYK.
