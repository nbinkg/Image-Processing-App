# CAP124 · Vignette hiện hành và bảng mực Risograph

**Dùng Vignette v2 cho Add, Reset chủ động và 6 instance hiện hành mới.** Giữ 3 Vignette Archived, mọi snapshot đã lưu và kernel Risograph v4. Khôi phục ID của mực tại factory cho 12 instance. 10 preset đổi màu ở bản mực đang bật. Tổng cộng **15 preset** đổi ảnh vì Grainy Riso nằm trong cả hai nhóm.

[Ảnh Native / CAP123 / CAP124 ở 1:1](../../.private/cap124/review.png) · [Graph, kích thước, ROI, hash và timing](../../.private/cap124/results.json) · [18 panel theo slot](panels124.json) · [So saved và fresh](../../.private/cap124/consumers.json). Link dưới `.private` chỉ mở trên máy QA. Xem ảnh ở 100%, mỗi ô rộng 342 px, crop trực tiếp. Ba hàng cuối cố ý giữ nguyên hai cột Raster vì Teal và Echo không đổi.

## Hai nguyên nhân riêng của Grainy Riso

RGB MAE theo mã 8 bit, ngoài watermark. Trên chart 512² dùng y < 416, khi prefix native là input dùng y < 400. Ảnh thật 480×640 dùng y < 500. Cùng nguồn, crop toàn ảnh, layer bật, wrapper Normal 100%, không mask. Các số đo là theo ca, không phải tỷ lệ giống hãng.

| Ca | CAP123 | CAP124 | Nhận xét khi soi 1:1 |
|---|---:|---:|---|
| Vignette của Grainy trên chart | 22,266 | 0,325 | Phần trắng chuyển dần vào bậc xám, hết mảng tối gãy |
| Vignette riêng trên ảnh thật | 8,338 | 0,321 | Mũ, kính và nền trên ảnh dọc giữ được độ sáng |
| Riso trên prefix native | 9,617 | 0,160 | Chỉ đổi ID mực |
| Riso trên ảnh thật, tắt Vignette | 8,875 | 0,077 | Vùng tối không còn ngả đỏ tím |
| Grainy Riso đầy đủ | 25,765 | **0,296** | Thử riêng Vignette mới ra 9,603. Chỉ đổi mực ra 19,591 |
| Figure in Blue, Riso riêng | 13,201 | 1,438 | Màu nền và ô xám đã sát hơn. Chưa xác minh cả stack |
| Y2K Flash, Vignette riêng | 7,652 | 0,461 | Mất ám xanh ở góc tối khi trả đúng Overlay nội bộ |
| Add Vignette | 17,236 | 1,124 | Còn sai khác dither cường độ thấp ở đen |
| Vignette trên alpha 0/64/128/192/255 | 26,816 | 0,492 | Alpha không lệch pixel nào. MAE trên nền trắng và đen đều 0,248 |

Trên Grainy đầy đủ, RMS texture native 22,105 và Raster 22,092. Tương quan ngang 0,662 ở cả hai. Sai số trung bình khối 8×8 từ 25,429 xuống 0,230. Không thấy chênh lệch đáng kể về màu, mật độ và cỡ hạt ở hai hàng Riso của Grainy. Chưa có PNG toàn stack trên ảnh dọc. [13 ca dry](../../.private/cap123/results.json) đã render lại cùng graph, giữ nguyên hash RGBA ở cả 13.

### Vignette

- Trước đây giá trị bị thiếu rơi về Transparency 0, Dither 0, Normal. Đường cũ dùng Transparency để giảm alpha. Trên native với trắng và Blend 0,70, Transparency 0 cho identity chính xác trong ROI khi tắt dither. Với 0,30 và 0,85, màu thay đổi nhưng alpha được giữ. MAE v2 lần lượt 0,102 và 0,197. Cờ Transparent riêng của Raster vẫn cho phép làm mờ alpha.
- Từ chart, đảo hàm smoothstep của các mẫu chưa bão hòa cho bán kính ngoài theo trục ngang 288,68 và 288,77 px ở hai mức trên. Mô hình 0,65 × 512 / √1,34 cho 287,50 px. [Fit](../../.private/cap124/fit.mjs) trong ánh sáng tuyến tính sRGB cho sai số vị trí 0,61 px ở 0,85 so với 0,76 khi dùng gamma 2,2. Dùng tâm pixel, cùng đơn vị chiều cao cho cả hai trục, tỷ lệ căn bậc hai của Aspect, nhân cường độ với Transparency. Đã kiểm ảnh dọc độc lập. Đây là mô hình thực nghiệm.
- Y2K Flash cùng màu #000526, Blend 0,60. Chuyển riêng composite Normal → Overlay bên trong cho MAE v2 0,551 / 0,461, wrapper giữ Normal 100%. Dither tác động cả vùng tâm. [Residual ON trừ OFF kênh đỏ](../../.private/cap124/dither.json) có RMS 0,456 / 0,612 native / Raster, tương quan không trừ trung bình tại dịch 4 px là 0,590 / 0,235. Raster dùng nhiễu xác định theo tọa độ, chưa tái hiện chu kỳ của native. Chênh lệch nhỏ ở nền đen, chưa xác nhận phase. Không suy rộng sang shape khác, góc khác 0 hoặc blend chưa đo.

| Instance hiện hành | Transparency | Dither | Composite | Độ phủ bằng chứng |
|---|---:|---|---|---|
| Grainy Riso | 0,85 | Bật | Normal | PNG chart, alpha, ảnh thật |
| Y2K Flash | 1 | Bật | Overlay | PNG chart riêng |
| Y2K Ghost Glow | 1 | Bật | Normal | Panel và preview |
| Handheld Portra | 1 | Tắt | Normal | Panel và preview |
| Ghosts | 1 | Bật | Normal | Panel và preview |
| Kodak Gold 200 | 0,30 | Bật | Normal | Panel và preview |

Đã đọc từng slot với cả center, aspect, softness, màu và Blend. Bốn hàng cuối chưa có PNG đúng từng instance. Marathon, Modulation Dither và Orb giữ Archived không marker kể cả Reset. Snapshot chưa đánh dấu, legacy9/10 giữ mặc định cũ. Reset chủ động trên layer thường mới dùng v2.

### Bảng mực

Lỗi chung ở chuyển ID sang hex, không đổi cách lấy mẫu hay dịch bản in. Tên và ID đọc từ panel. RGB là ước lượng đã kiểm qua plate khô CAP120. `resolveFactory` chỉ dịch ID đã đo khi tạo mới. Không thay hex người dùng. Ink A/B/C Grainy trước đây là #ff469d, #2355ad và #ffe014.

| ID | Mực | RGB Raster |
|---:|---|---|
| 0 | Black | #000000 |
| 4 | Blue | #0078bf |
| 13 | Yellow | #ffe800 |
| 20 | Bright Red | #f15060 |
| 30 | Fluorescent Pink | #ff48b0 |

Đổi đầu ra trên 4 fixture ở Riso Print, Grainy Riso, Star Confetti, Gritty Risograph, Figure in Blue, Washed Green, Heatwave, A Kind of Blue, Bubble Type và Bvel Wave. Pencil Drawing và Wet Paper giữ pixel. Bản D tắt cũng có thể nhận đúng ID khi người dùng bật lại. Mực chưa đo như Black Simulated, Green và Fluorescent Red giữ xấp xỉ trước. Chưa kết luận parity các preset chỉ từ đọc panel.

## Film Grain Archived và Echo

**Teal and Peach Match, HOLD phần hạt.** Cùng chart, Curves → Gaussian → Curves → Film Grain Archived → White. Trước Paper, bật / tắt Film cho MAE 9,232 / 1,884. Sau Paper là 9,070 / 1,861. Đưa chính PNG native trước Film vào Film Raster và so ngay trước Paper, MAE 8,589. Phần lệch lớn đã xuất hiện độc lập ở Film. Còn khác biệt nhỏ trên cạnh màu khi tắt Film. Chưa xác định layer sớm hơn gây phần dư.

| Vùng xám, y 70–178 | RMS luma native / Raster | RMS đỏ trừ xanh lá | Tương quan ngang cách 1 px |
|---|---:|---:|---:|
| Tối x 68–117 | 1,36 / 7,95 | 1,44 / 2,78 | 0,64 / −0,02 |
| Giữa x 258–307 | 2,93 / 11,68 | 2,53 / 4,10 | 0,66 / 0,00 |
| Sáng x 390–439 | 1,58 / 8,85 | 1,44 / 3,06 | 0,66 / 0,00 |

Đo chênh lệch bật trừ tắt trên cùng prefix native. Hạt Raster mịn theo kích thước nhưng gắt, thiếu liên kết giữa pixel kề nhau. Lệch cả cường độ, tỷ lệ chroma và phân bố sáng tối. Bias luma tuyệt đối ≤0,26. [Readback](../../.private/cap123/teal%20and%20peach.json) có Kodak Portra 800, Amount 0,48 và Shadows/Mids/Highlights 0,60/0,85/0,30. Raster dùng GrainStock Raster, Digital, Size 1 và Chroma 0,2. Một cặp ON/OFF chưa xác định được công thức stock, scale, response theo Amount hay phép trộn. Không đổi Film thường, Curves, Paper hoặc recipe.

**Echo giữ CAP123.** Render nguồn 1113×1483 rồi resize 540×720, y < 572. Base #12 MAE 0,003. Zoom #9 đã lệch 3,081 trước Noise, hai mask #7 còn 1,783. Không Noise #4 còn 3,436 với Paper 6. Full với Noise 2/4 lần lượt 7,808/7,712 khi Paper 2 và 6,824/6,728 khi Paper 6. Riêng Noise #11 trừ base ở trời có RMS luma native/v4 8,40/5,73, tại mũ 3,40/2,36. Bật trừ tắt trong stack #5−#4 là 8,21/5,94 và 1,54/0,82. Trời Raster ít hạt hơn. Chưa tách được ảnh hưởng resize và seed. Chưa có bằng chứng quy hết sai lệch vùng tối cho Noise. Giữ graph và các hash CAP123.

**Wave kế tiếp duy nhất đề xuất** là Film Grain Archived. Giữ prefix Teal, so Kodak Portra 800 tại Amount 0 và 0,48 trên hai kích thước, thêm một mức trung gian để phân biệt scale với transfer. Đo tương quan lân cận, luma và chroma theo bậc xám trước khi đổi engine.

## Hồi quy và CI #30

Tái hiện cả hai lỗi gốc và ba lần clamp trên Mac trước khi sửa. `scripts/probe.js` chọn Fill cho Paper. `tests/active6.js` kiểm riêng Paper disabled ở Source Fill/Edge và đọc lại project Noise v2 ngoài miền v4. Với v4, Size 9,47 → 3, Mids và Highlights 2,34 → 1 từng gây VALUE_MISMATCH. Shadows 2,34 về mặc định 1 nên không commit. Fixture cuối nhập 2,35 / 0,78 / 0,42 / 0,37 tương ứng, đọc lại đúng cả bốn. Không đổi giới hạn hoặc bỏ assertion.

- [So trước và sau](../../.private/cap124/active-diff.json) · [Final](../../.private/cap124/cap124final/active6.json). Cùng RASTER_RUN=cap124final cho probe và active6. 894 dòng gồm 825 LOCAL_PASS, 4 PREVIEW_ONLY, 5 MIGRATION_ONLY, 60 NODE_DIFFERENCE. Không còn DISABLED, NO_COMMIT hoặc VALUE_MISMATCH. 60 cặp hash Node/Chrome giữ nguyên trước và sau. Cả 60 PNG khớp worker và Undo khôi phục đúng. Theo đường render gồm ASCII 9, Scatter 24, Text 15, Blob 12. Chưa chứng minh nguyên nhân font riêng từng dòng.
- **Chưa xác minh 26 dòng của runner GitHub #30**. Không có active6.json của lượt đó trong workspace. Bước upload của still.yml đứng sau bước fail, không có điều kiện always. Không đồng nhất 26 với 60 trên Mac. Không chạy lại GitHub Actions hoặc Linux.
- [Regression](../../.private/cap124/finaltest.log) 48 test, thêm [ca Overlay độc lập](../../.private/cap124/fixtures.log) trong 6 test CAP124 chạy lại. [Contract](../../.private/cap124/extra.log) đã chạy cả kiểm tra slot cô lập trên fixture nhỏ do bộ lọc không loại được test đó. Không render toàn bộ preset, không đổi golden. [24 graph × 4](../../.private/cap124/consumers.json) giữ RGBA đã lưu 96/96 khi so trực tiếp renderer HEAD. Fresh đổi đúng 15 graph, giữ Echo, ba đường Teal và 3 Archived.
- [14 PNG Chrome](../../.private/cap124/finalbrowser.log) kiểm Vignette cũ và Riso v3 → Reset → Undo → Add → chỉnh → Reset → Save/Open worker mới. Build, [offline](../../.private/cap124/offline-final.log) và [dev](../../.private/cap124/dev-final.log) qua cả crop, mask, relink, batch, PNG 720×1200 sau giải mã và JPEG. Không có tuyên bố parity từ các test nội bộ.

### Tái lập trên Mac QA

Bắt đầu từ HEAD `386387a5b31f499819da0f950dd1c78759b80a05` với diff local. Engine `6180eccba79d`, SHA-256 HTML `b8ccf73b0faebde50cad400562b829efd9ec15666e1d2b180a8328cf065cd208`. Dùng archive CAP123 và manifest đã có. Không gọi exporter native trong lệnh replay.

```sh
npm run build
node --test --test-concurrency=1 tests/{capture124,capture123,capture122,capture121,print120,noise114,echo105,capture110,capture108,graph,screen103}.test.js
node tests/solo119-browser.js 25 58 --grain
node tests/consumers118.js .private/cap124/ 25 58
export RASTER_RUN=cap124replay
node scripts/probe.js && node tests/active6.js
node scripts/capture/measure124.js
npm run offline && npm run e2e
```

26 PNG đối chứng cũ được tính trực tiếp gồm 13 dry, 2 Grainy chart, portrait, Figure, 2 Teal và 7 Echo. 10 PNG mới gồm 6 chart Vignette, alpha, ảnh thật và cặp Teal OFF. Manifest dưới `.private/capture/{vignette124-chart,vignette124-alpha,vignette124-photo,teal124}`. Lần Add đầu runner chưa nhận stem file. Đã đối chiếu đúng receipt, SHA và UI trước/sau tải trên phiên còn mở, bổ sung allowlist tên hẹp, không tải lại. Giữ nguyên file gốc. Frame không có readback giữ UNKNOWN.

Mac M3 Max, Node 24.22.1, CPU 512², một lượt nóng máy rồi 7 lượt xen kẽ cho mỗi graph, kiểm hash từng lần. P50 Vignette 27,87 → 20,71 ms, Grainy đầy đủ 118,03 → 108,88 ms. Đo render, không tính decode/encode. Bắt đầu 06:57:06 UTC, kết thúc test trình duyệt 07:16:15, tổng 19 phút 09 giây đến hết test, cộng thời gian viết báo cáo. Lượt cuối probe ~25 s, active6 ~38 s, offline và dev ~23 s mỗi lượt. Không tách thời gian suy nghĩ với thời gian chờ khi chúng chồng nhau.
