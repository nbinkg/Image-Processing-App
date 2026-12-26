# CAP122 · Paper Scan v6 và hạt mực Risograph

Mac, Chrome offline, một tác vụ nặng mỗi lần. HEAD `c2bc5a586e3d91465cff3f9368f7178c32f0b8ac` + working tree local, không commit. Engine `a504e605f9b5`, HTML `06476e2447c6`. Các liên kết .private chỉ có trên máy QA.

**Paper Scan v6 đã thành mặc định. Risograph v3 sẵn sàng để duyệt hạt, chưa chuyển mặc định.** Chưa nghiệm thu phối màu nhiều bản in hay toàn bộ recipe.

## Đọc ảnh ở 100%

[Bảng native / CAP120 v2 / v3](../../.private/cap122/review.png) · [Native / Add hiện hành / v3](../../.private/cap122/default.png) · [Softness](../../.private/cap122/softness.png) · [Bật và chặn texture](../../.private/cap122/control.png). Mỗi pixel crop ứng với một pixel PNG. Xem ảnh gốc ở zoom 100%. Cột giữa của bảng đầu là v2 thử ở CAP120. Add Riso hiện hành vẫn không đánh marker.

[Mở project v2](../../.private/cap122/photo-v2.project.json) · [v3](../../.private/cap122/photo-v3.project.json) · [Preset chỉ có Riso v3 ba mực](../../.private/cap122/add.preset.json) · [Một mực lớn](../../.private/cap122/large.preset.json). Mở bằng [Raster.html](../../Raster.html). Reset Riso đưa về Add hiện hành.

| Vùng cần nhìn | RGB MAE v2 → v3 trên ROI, thang 255 | Quan sát ở 1:1 |
|---|---:|---|
| Chart, A, Grain .85, Softness .50, Scale .10 / .18 | 2.867 → .787 / 4.335 → .724 | Vân li ti tách rõ hơn ở mức .10. Ở .18 độ kết cụm thay đổi |
| Như trên, Scale 1.09 | 9.483 → .508 | V2 có đốm tròn mềm. V3 có mép xốp và khoảng giấy nhỏ giữa mảng mực |
| Scale .18, Grain 1, Softness 0 / .25 / .50 | 3.716 → .193 / 3.915 → .160 / 4.973 → .161 | Xem lỗ trắng trong mực, chấm đỏ trên giấy, rồi độ chuyển mềm ở giữa |
| Ảnh thật 480×640, A, .50 / .85 / .50 theo Scale / Grain / Softness | 10.832 → .618 | Cổ áo, da và vùng sáng bên vai giữ hạt sắc hơn. RMS / lag X sau trừ trung bình khối 8 px là 12.43 / .536 native, 11.78 / .634 v2 và 12.47 / .536 v3 |
| Bubble Type, prefix native, .10 / 1 / .38, Contrast 3 | 1.247 → .048 | Viền tròn và chấm hồng rời trên giấy. Sai số trung bình có nhiều nền phẳng |
| Grainy Riso, prefix native, 1.09 / 1 / .37, Contrast 1.15 | 26.282 → 24.335 | Cải thiện độ sắc của hạt. Vẫn khác các cụm xanh, hồng và vùng tối. RMS native 22.32, v2 19.88, v3 22.68 |
| Ba mực Add, Atlas3, Kite | 7.749 → 6.649 / 10.031 → 8.443 / 8.524 → 7.276 | Có sai khác vị trí và cách các hạt chồng màu. Chưa xác minh pha B/C/D |

[PNG native ảnh thật](../../.private/capture/riso122-photo/photo-83dec9e442c6.png) · [PNG tải v2](../../.private/cap122/photo-v2.png) · [PNG tải v3](../../.private/cap122/photo-v3.png) · [Graph, SHA, texture, block, ROI](../../.private/cap122/results.json) · [Dữ liệu 32 ca cũ](../../.private/cap118/58-a504e605f9b5/wave.json).

## Cơ chế Riso

- Đã kiểm lại 32 receipt CAP120, gồm 3 base, 27 solo và cặp Grainy Riso. Khớp cả 28 SHA buffer v2 có thể so từ [CSV trước](metrics120.csv). 13/13 ca không hạt giữ nguyên RGBA v2, lệch native nhiều nhất một mã trong ROI.
- Thu đúng 6 PNG mới bằng Chrome QA. Hai lượt kiểm request, một Shift A, một ảnh thật chưa dùng chỉnh hạt, hai Bubble Type. Hai lần chờ/đọc sự kiện bị dừng trước Export nên không sinh download. Dùng full crop, PNG, Normal 100%, ROI bắt đầu ở y=0 và kết thúc trước 416/512, 500/640, 400/512 cho replay prefix, các cỡ khác theo manifest. Bỏ watermark, giữ nguyên PNG gốc.
- [Tải bình thường](../../.private/cap122/normal.json) và [chặn](../../.private/cap122/blocked.json) trên hai tab mới, vô hiệu cache và service worker của tab. Control A với Scale .18, Grain .85 và Softness .50 trùng SHA PNG của 58-grain. Cùng input và readback `a010a073b221`. Chỉ chặn URL ảnh bằng DevTools, ghi nhận inspector chặn và không nhận bytes. App vẫn render mực đỏ, vân đổi thành các ô lặp giống chart. Không dùng ảnh lỗi thay texture. Kiểm bổ sung trên ảnh tải bình thường cho thấy tương quan với texel thật.
- [Nguồn được chủ dự án xác nhận quyền dùng](https://effect.app/effects/riso-pattern.webp), WebP 1920², SHA-256 `5a5d2b611d5771de267e9491e6359d4032ffb59641bc8d19b98ce59114c869b3`. File nội bộ trong app/src/paper. Không đọc mã hãng. Worker giải mã khi có lớp v3 cần hạt. Không mở định dạng WebP cho ảnh người dùng.
- Sàn pitch v2 1.45 giữ cùng vân ở .10 và .18. Tương quan giữa hai ảnh trên G ô xám 128 là .998 so với .007 native. V3 dùng vị trí tâm pixel theo Scale, lặp ô rộng 1920 × Scale px khi GrainSize 1, lọc song tuyến và trộn hai mức mip. [Thử UV](../../.private/cap122/shift.log) trên bậc xám cho tương quan giữa trường suy từ độ phủ và mẫu texture .984 / .999 / .9998 / .999 tại .10 / .18 / .50 / 1.09. Giữ điều khiển Raster Seed dưới dạng dịch pha, GrainSize nhân scale.
- [Thử Softness](../../.private/cap122/inspect.log). Từ max, nghịch đảo smoothstep rồi áp lại bề rộng .25 dự đoán soft với sai số G .55 mã. Dùng ngưỡng cứng dự đoán hard sai 1.13 mã. Giữ transfer v2. Trên x=258..317, y=72..171, tương quan ngang một pixel tại .10 / .18 / 1.09 lần lượt native .405 / .484 / .793, v2 .582 / .583 / .862, v3 .409 / .488 / .792. Ở Hard, tỷ lệ G <159 trên ô xám là 30.7% / 29.3% / 30.8%.
- Shift A (+.01, −.01) ở 512². Tương quan 0.009 khi so cùng tọa độ, 0.970 khi bù 5 px theo cả hai trục. Vân đi cùng bản in. [Tách ba mực từ Add](../../.private/cap122/plates.log) ủng hộ các trường ít tương quan. V3 dùng các gốc tile riêng, mới xác nhận gốc A. Cần cặp solo B/C và chồng mực ở Scale lớn, cùng đăng ký để kiểm tiếp. Không chỉnh bảng mực hoặc giấy.
- [Bubble Type](../../.private/capture/riso122-bubble/manifest.json) pause 0:00.4, bỏ Frame Drop trong cả hai lần, chỉ toggle Riso. Ảnh đầu vào trước Riso của factory Raster đã lệch MAE 9.108. Toàn stack v2 → v3 là 3.345 → 2.816. Chưa cô lập từng nguyên nhân phía trước như Text, Scatter và hai Layer Mix. Cột so ở trên dùng đúng prefix native và mực 30 theo CAP120, khác màu ước tính cũ của factory. Hai mực tắt chưa có ánh xạ màu chuẩn. Không sửa preset.

## Paper Scan và hồi quy

Người dùng đã duyệt v6 trên ảnh thử. Add và Reset chủ động dùng v6 với cả hai stock, Distortion 0–20 px và tùy chỉnh Raster giữ nguyên. Không đổi kernel distortion. 27 factory khi áp mới dùng v6 ở 29 slot, 28 bật. Gồm Solarized print, Torn photo, Receipt scans, Receipt, Thin paper print, Vintage print (3), Print stamp, Richter glitch, Pink paint brush, Pointillism, Stippling, Y2K brush, Photo booth, Y2K Street, Y2K Summer, Kill Bill, Gritty risograph, Vintage soft focus film, KITSCH, hrungy light glow, Dot matrix, Grunge dither, Mixed media, Bronze Vessel (tắt), Folded paper, Marathon và Modulation Dither.

Echo v2. Teal and Peach Match giữ slot chưa có marker bằng policy retain-approved. Original và BridglandDamnman giữ wrapper cũ. Mở project đã lưu giữ nguyên graph. Không có Riso factory nào chuyển v3. [42 graph × 4 fixture](../../.private/cap122/consumers.json) so với c2bc5a5, kiểm cả save/reopen và 12 consumer Riso thử v3. Cả 168 trường hợp cũ giữ nguyên RGBA. Gritty risograph có cả hai operator.

[Chrome offline](../../.private/cap122/browserFinal.log) qua 14 PNG Paper và 4 Riso. Paper Add, chỉnh Distortion 12, Reset, Save, reload worker, Open vẫn có texture. Kiểm cả Black, White và Undo. [Hai project ảnh thật](../../.private/cap122/project.log) tải PNG khớp canvas và buffer sau giải mã trong Raster. [62 test mục tiêu](../../.private/cap122/targeted.log), build, [offline](../../.private/cap122/offline.log) và [e2e](../../.private/cap122/e2e.log) qua. Lần unit đầu có 7 lỗi kỳ vọng revision và chuẩn bị stock cho Node, đã sửa và chạy lại các file liên quan. Không chạy lại full audit.

[Thời gian mở](../../.private/cap122/open.json) tới frame full, Chrome offline, context mới luân phiên. Lượt đầu 1103 → 1109 ms. Sau warm-up, median 5 lượt 1134 → 1123 ms, có một lượt mới 1522 ms. HTML tăng 11.18 → 12.27 MB. [Worker](../../.private/cap122/bench.json) 1024×768 cùng graph v6 trên HTML CAP121 và CAP122. Cold một lượt, sau đó 9 lượt. Full và draft giữ cùng SHA. Thời gian ms.

| Mode | Cold | Full p50 | Export PNG p50 | Export p95, max mẫu nhỏ |
|---|---:|---:|---:|---:|
| White | 254.4 → 245.8 | 127.7 → 126.6 | 194.3 → 194.3 | 210 → 207.1 |
| Black | 228 → 231.9 | 127.3 → 125.7 | 170.5 → 169.6 | 181.5 → 182.3 |

## Tái lập local

Dùng đúng archive c2bc5a5 ở .private/cap122/head và kho receipt có sẵn. Node gọi render trực tiếp cần nạp stock qua scripts/capture/preload.js cho Paper và prepareRiso với decodeStock cho v3. Không cần xuất native lại.

```sh
npm run build
npm run qa:wave -- --scope=58
node scripts/capture/measure122.js
node tests/consumers118.js .private/cap122/ 58 61
node tests/solo119-browser.js 61 58 --grain
node --test --test-concurrency=1 tests/{v5,v10,v101,echo105,operators106,white107,capture110,print120,capture121,capture122}.test.js
```

Thời gian ước lượng theo log máy, 04:38:38–05:00 UTC 26/12/2026. Khoảng 17 phút làm, 2 phút chờ và 2 phút làm lại. Phần làm lại gồm mở nhóm Distortion, chờ Network.loadingFinished, kiểm blockedReason, nạp stock Node và sửa decoder WebP offline. Không có telemetry tách chính xác thời gian hoạt động.
