# CAP123 · Shared operators và Risograph nhiều mực

**Đã đặt Risograph v4 làm standard cho Add, Reset và factory mới.** Căn cứ là các bản B/C, vùng chồng mực, hai tỷ lệ khung, Grainy trên đúng prefix và ảnh thật độc lập. Chưa đạt ngoại hình toàn bộ Grainy Riso. Factory mới của Echo và Teal and Peach dùng chung standard với Add. Project và preset cá nhân không tự nâng revision.

[Raster offline](../../Raster.html) · [Một bảng đối chứng 1:1](../../.private/cap123/review.png) · [Graph, input, ROI, hash RGBA và metric](../../.private/cap123/results.json) · [So với HEAD](../../.private/cap123/consumers.json). Các link .private chỉ dùng trên Mac QA. Xem ảnh ở 100%, từ trái qua phải là Effect.app, CAP122 với v3 thử nghiệm cho Riso, CAP123. Hai hàng cuối dùng revision thật của Echo và Teal ở từng bản. Hàng 1 xem da, mảng tối và nền giấy. Hàng 2–3 xem cùng mép ô khi thay prefix và mực. Hàng 4 xem bậc xám. Hàng 5–6 xem trời, mũ và độ mịn của hạt trên ô màu.

## Phạm vi và provenance

- main trên Mac, HEAD `d1af3a47a5ce505d11018ee4f0fa1a9013566aaf` + patch local. Engine `60c9ad5c8292068791a3fd27b86bef1543011afb27f9f79ef653b020f04c5d7c`. SHA-256 HTML `360e370acead41305aa92fd2192eb2e4969e12e581d118dfebac2dd52145567d`. Không chạy CI từ xa, không commit hay phát hành.
- Tái dùng 51 file PNG gồm 32 CAP120 và 6 CAP122 (kể cả A/B chặn stock), 10 Echo CAP105 (#4–13), một chart Noise CAP114 và hai file PRISM8 Teal trùng hash, chỉ đo một lần. Kiểm lại hash render Echo CAP121, không tính thêm capture. Dùng đủ 12/12 mới gồm B, C, AB, BC, regB, regC, ABC dọc và ngang, ảnh thật, Figure in Blue solo, Teal trước và sau Paper. Chrome QA đã đóng. Một lượt B báo trùng sự kiện tải, chỉ ghi nhận một file mới sau khi kiểm lại state, SHA và receipt trên cùng trang.
- [Receipt](../../.private/capture/) trong riso123-{chart,rect,land,portrait,figure} và teal123. PNG sRGB, crop toàn ảnh, solo bật Normal 100% không mask. Giữ wrapper, thứ tự, mask từng graph. Không suy seed hoặc frame ẩn. So RGB MAE trên thang 255, dùng các hàng từ 0 đến trước cut theo manifest. Chart 512² cắt ở 416, khi dùng prefix làm input cắt 400, dọc 380, ngang 220, ảnh thật 500 và Echo 572. Không tính watermark, không thay file gốc. MAE hỗ trợ đọc ảnh và phân tách cơ chế. PASS thị giác chỉ cho trạng thái đã kiểm, không chứng nhận pixel-exact.

## Quy tắc revision

| Đối tượng | CAP122 | CAP123 | Đối chứng |
|---|---|---|---|
| Echo mới | Zoom 2 ghim, Noise 2, Paper 2 | Zoom 2 từ registry, Noise 4, Paper 6 | Giữ Curves, Shape, Range và params |
| Teal and Peach Match mới | Paper không marker | Paper 6 | Giữ Film Grain Archived, chỉ đổi Paper |
| Paper và Noise hiện hành | Hai ngoại lệ Paper, một Noise | 31/31 Paper v6, 42/42 Noise v4, kể cả lớp tắt | 30 và 40 lớp bật |
| Riso mới | Không marker, v2/v3 thử | v4 cho 12/12 slot | Hue lightness + normalized registration. Các mode khác giữ nhánh có sẵn |
| Cross Hatch | Curves current, Halftone Archived | Giữ nguyên | Không áp Archived cho group |
| Đã lưu, kể cả Riso không marker, v2/v3 | Theo graph đã lưu | Giữ nguyên đến khi Reset rõ ràng | Kiểm mở lại cả preset và project |
| Teal Original và BridglandDamnman | Look lịch sử | Giữ nguyên | Đối chiếu golden cùng hai fixture |
| Layer Mix | 3 retain-material | HOLD, giới hạn cặp slot và material đã biết | Chưa có texture đối chứng cùng identity |

833 slot factory native có 56 nhãn Archived trong 46 preset. Giữ dispatch đã có theo instance. Với 6 Halftone Archived, nhánh areaScreen thử nghiệm vẫn bị loại. Không suy shader từ nhãn. [Changelog Effect.app ngày 22/06/2026](https://effect.app/changelog) phân biệt Dither cũ và mới. Vintage Poster, Digital Gobelen, Grunge giữ nhãn Archived và cách render Raster v5 hiện có, **UNVERIFIED** về đối ứng native lịch sử. Không tự gán số version giữa hai ứng dụng.

Ba HOLD là Abstract Comics `sf093818192a0/m83c8d0230212` và Faded Copy `s85490c7f2701/mbb8db95e449f`, `sc9ddd3d989c0/m1a7e414490e8`. Cần stock có quyền, SHA và kích thước khớp, so Fill/Tile, scale, blend trên cùng ảnh rồi kiểm đường tải và Save/Open trước khi bỏ wrapper. Resolver chặn ghim mới kể cả khi trùng số standard ngày hôm nay. Không đọc lại factory để mở graph cá nhân.

## Echo và Teal

| Echo đầy đủ #5 | Noise 2 | Noise 4 |
|---|---:|---:|
| Paper 2 | 7,808 | 7,712 |
| Paper 6 | 6,824 | **6,728** |

**NEAR Echo.** Render 1113×1483 rồi resize 540×720 như CAP121. Base 0,003. Đã lệch ở Zoom Blur không mask 3,081, Shape 2,563, Range 2,173, cả hai 1,783. Paper riêng 3,726 → 2,165, Noise riêng 6,405 → 6,321. Không Noise 4,792 → 3,436, không Paper 8,110 → 7,996. Phần cải thiện chủ yếu đến từ Paper. Màu ở bóng mũ và độ hạt trên trời còn khác. Không quy toàn bộ cho Zoom. Không chỉnh Curves, mask hoặc noise theo ảnh.

**PASS Paper riêng, FAIL Teal toàn stack trên chart.** [Readback](../../.private/cap123/teal%20and%20peach.json) cho thấy Film Grain Archived nằm dưới White, lượng 0,12, Scale 1, Brightness 0, Contrast 1, Distortion 0, DistortionScale 800. Paper trên prefix native 2,096 → 0,015. Full 9,956 → 9,070. Trước Paper đã lệch 9,232. Hạt Raster li ti và sắc hơn rõ, RMS texture toàn ảnh 9,91 so với 2,82. Chưa có PNG từng prefix sớm hơn để tách Film Grain khỏi Curves/Haze. PRISM8 3,445 → 3,138 chỉ là APPEARANCE_ONLY do thiếu state.

## Risograph

Hai giả thuyết đã thử. [Dịch pha, phản chiếu và đổi trục](../../.private/cap123/fit.log) đạt tương quan 0,9997 ở A nhưng dưới 0,18 ở B/C. Nhân phản xạ hai bản solo rồi chia theo giấy dự đoán AB và BC với MAE 0,257 và 0,181, cực đại 2 và 1. Sai lệch lớn xuất hiện trước overprint. Giữ phép chồng mực.

Đo hướng phổ và kiểm trên [320×480](../../.private/cap123/rect.log), [480×320](../../.private/cap123/land.log) ủng hộ lấy tâm pixel sau dịch đăng ký, xoay B −60° và C −120° trong tọa độ y xuống, rồi cộng (0,37; 0,62) và (0,71; 0,19) lần chiều cao trước khi chia scale. Cả hai chiều khung đạt tương quan >0,998 ở phép kiểm pha, giả thuyết theo chiều rộng không phù hợp. Đây là mô hình đo được. Giữ WebP 1920² của CAP122, SHA-256 `5a5d2b611d5771de267e9491e6359d4032ffb59641bc8d19b98ce59114c869b3`, mip, bilinear, Softness, transfer và giấy. A giữ sampler v3. D có grain **UNVERIFIED**, cả 12 consumer tắt D nên giữ pha v3 cho D.

| Đối chứng Effect.app | MAE v3 | MAE v4 | Kết luận |
|---|---:|---:|---|
| 13 ca dry, gồm D | 0,003–0,057 | như v3 | PASS, RGBA Raster giữ v2/v3, lệch native tối đa 1 mã |
| A Scale 0,10 / 0,18 / 1,09 | 0,787 / 0,724 / 0,508 | như v3 | PASS |
| A Grain 1, Softness 0 / 0,25 / 0,50 | 0,193 / 0,160 / 0,161 | như v3 | PASS |
| B / C Scale 1,09, Grain 0,85, Softness 0,50 | 14,048 / 8,370 | 0,673 / 0,370 | PASS |
| B (+0,007, −0,004) / C (−0,005, +0,009) | 14,016 / 8,409 | 0,672 / 0,372 | PASS, đỉnh tương quan (+4,+2) và (−3,−5) px |
| AB / BC | 12,176 / 18,909 | 0,857 / 0,898 | PASS |
| ABC dọc / ngang | 23,686 / 23,530 | 0,536 / 0,567 | PASS |
| Add / Edit Grain 0,71 | 6,649 / 5,919 | 1,451 / 2,281 | NEAR, còn khác nhỏ về mật độ |
| Ảnh thật 480×640, ABC Grain 1, Scale 1,09, Softness 0,37 | 27,077 | 0,077 | PASS, độc lập với fit pha |
| Grainy Riso trên đúng prefix và mực đối chứng | 24,335 | 0,160 | PASS |
| Cùng prefix, mực factory | 27,379 | 9,617 | FAIL màu |
| Prefix Raster, mực đối chứng | 35,303 | 19,591 | FAIL prefix |
| Grainy Riso factory đầy đủ | 37,835 | 25,765 | FAIL, mặc định CAP122 thật không marker là 36,075 |
| Figure in Blue solo với readback / mực factory | 6,654 / 14,959 | 1,438 / 13,201 | NEAR / FAIL, toàn stack UNVERIFIED |
| Bubble Type trên prefix native | 0,048 | 0,048 | PASS khoanh vùng A |

Ảnh thật dùng setting Grainy trên nguồn từng dùng kiểm Paper, giữ ngoài quá trình fit Riso nhiều mực. RMS texture native / v4 là 25,206 / 25,207, tương quan ngang cùng 0,720. Trên prefix Grainy là 22,315 / 22,321 và 0,665 / 0,665. Vignette riêng đã lệch 22,266. Mực Grainy factory #ff469d / #2355ad / #ffe014 khác bộ quy đổi từ panel CAP120 #ff48b0 / #0078bf / #ffe800. Đây là mapping đối chứng, chưa có bằng chứng toàn bảng pigment. Không đổi palette sản phẩm, giấy hay recipe để bù.

## Regression và cách kiểm lại

- [Lỗi ban đầu](../../.private/cap123/repro.log) do page.evaluate không có cache module của Worker. Tách loadStock dùng chung, nạp White và Black qua paperFiles, chuẩn bị cả WebP khi gọi trực tiếp. Rà profile6, gpu6, scan7 không có nhánh trực tiếp cần hai stock này. [Chrome boundaries](../../.private/cap123/boundFinal.log) **1.825/1.825**. Chưa xác minh GitHub Actions.
- [49 test](../../.private/cap123/t2.log), [30 test](../../.private/cap123/targeted.log), [12 test](../../.private/cap123/extra.log) qua. Ba kỳ vọng cũ ở v9/v10 ban đầu lỗi do giả định đầu mút mixer không marker 0/255. Kiểm tuần tự cả hai đường, giữ 0/255 và xác nhận 32/223 cho spot với InkScatter 0,125. Không sửa golden. Giữ 31 hash v3 đã có, Noise E và hai hash Echo CAP121.
- [69 graph × 4](../../.private/cap123/consumers.json) gồm các consumer 58, 61, 76, Original và BridglandDamnman. Giữ 276/276 RGBA khi mở lại, preset cá nhân trả cùng graph với project. Khôi phục marker cũ riêng của các slot đã đổi trong từng graph trả về byte cũ. Chỉ 14 fresh factory thay đổi trên cả bốn fixture gồm Echo, Teal and Peach, Riso Print, Grainy Riso, Pencil Drawing, Star Confetti, Gritty Risograph, Figure in Blue, Washed Green, Heatwave, A Kind of Blue, Bubble Type, Bvel Wave và Wet Paper.
- [28 PNG Chrome offline](../../.private/cap123/workflow.log) qua 4 chuỗi White, Black, Noise, Riso v3 → Reset v4, Undo, Add, chỉnh, Reset, Save/Open worker mới. So canvas full, RGBA giải mã và revision. [Build](../../.private/cap123/build.log), [offline](../../.private/cap123/offline.log), [E2E](../../.private/cap123/e2e.log) qua, gồm PNG 720×1200, JPEG, mask, crop, undo, relink, batch. [Wave](../../.private/cap123/wave.log) 121 render 17,0 s, 4 kiểm tra qua nhưng lệnh trả 1 do hai thay đổi PREVIEW_ONLY 58-add/58-edit. Đã xem PNG thật riêng tương ứng. Chạy lại có --allow-changes sau review, 121 cache hit trong 3,74 s, không cập nhật baseline. [CPU](../../.private/cap123/bench.json) ảnh thật 480×640, stock đã nạp, 1 warm-up rồi 7 lượt xen kẽ, median 93,9 → 104,4 ms, tăng 10,6 ms. Không gồm encode.

File chính trong app/src gồm graph.js, recipe-settings.json, recipes.js, risoStock.js, spatial.js, worker.js và loadStock.js. Đồng bộ scripts/lock.js, qa/v101/lock.json, Raster.html. QA dùng scripts/capture/{historicalEcho,noise,paper,preload,measure122,measure123,riso123,wave118}.js, tests/{boundaries,consumers118,solo119-browser,operators/echo,white107/fixtures}.js và các test capture110/121/122/123, echo105, noise114, operators106, print120, white107, v4/7/8/9/10.

Chạy từ root, tuần tự, cần kho receipt riêng cho phép đo và bản git archive HEAD app/src package.json trong .private/cap123/head cho differential. Chỉ dùng --allow-changes khi đã xét hai preview nói trên.

```sh
npm run build
node tests/boundaries.js
node --test --test-concurrency=1 tests/{capture123,capture122,print120,noise114}.test.js
node tests/solo119-browser.js 58 61 76 --grain
node tests/consumers118.js .private/cap123/ 58 61 76
npm run qa:wave -- --scope=58 --checks --allow-changes
node scripts/capture/measure123.js
npm run offline
npm run e2e
```

**Wave duy nhất đề xuất tiếp theo là Vignette**. Bắt đầu từ prefix đầu của Grainy Riso, cùng chart và ROI, tách Transparency, Dither và nhãn Archived theo instance. Chưa sửa operator này trong CAP123.

Thời gian thực tế khoảng 22 phút, 05:20:21–05:42 UTC ngày 26/12/2026 theo đồng hồ Mac. Khoảng 10 phút đầu cho tái hiện, capture và kiểm hai giả thuyết, phần còn lại cho rollout, regression và bằng chứng. Thời gian chờ xen kẽ lúc viết kiểm thử nên không cộng riêng. Khi rà dữ liệu đã tách dryB, dryC, dryAB khỏi B, C, AB có grain và chặn trùng key. Lần replay cuối lưu 62 hàng so sánh, trong đó đủ 13 hàng khô.
