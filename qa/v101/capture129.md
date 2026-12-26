# CAP129 · Layer Mix 75

Local trên main `9209452a3eba88a5dbb46df99aa1aa8c565b96ee`. [Raster.html](../../Raster.html) · [Bảng ảnh 1:1](../../.private/cap129/compare.png) · [21 ca theo từng ROI](../../.private/cap129/results.json) · [Graph, cache và receipt](../../.private/cap118/75-8eeb8c469f3a/wave.json). Các link .private chỉ mở trong worktree QA. Không đưa ảnh native hay ảnh người dùng vào app.

## Quyết định

**Bật v4 cho 6 slot đã xác minh khi áp preset mới.** Web và HTML cùng dùng [registry](../../app/src/mixStock.js) và [bộ nạp](../../app/src/loadMix.js). Cùng graph có cùng revision dù không có biến offline. Mỗi file được kiểm SHA và nhúng đúng một lần trong main. Khi thiếu, lạ hoặc hỏng file đã khai báo, báo lỗi và giữ project. Giữ Add không stock và custom v2, graph v3 đã lưu dùng đúng cách lấy mẫu cũ. File có sẵn của người dùng được ưu tiên và kiểm SHA. Không còn cần chạy bản local riêng.

Chủ dự án xác nhận được phân phối lại ba JPEG này trong Raster ở CAP129. Hash trùng với file hiển thị trong UI và response ảnh từ cdn.effect.app/textures của [CAP128](assets128.csv). Quyền và trạng thái trong CSV là lịch sử. Bảng dưới áp dụng cho lần tích hợp này.

| SHA-256 · [source](../../app/src/mix) | Pixel | Slot |
|---|---|---|
| `519c6051b7a440b1513af5433c2c4ae7dc74647e4d22d6704d1860e63f7cbf8a` | 2048×2048 | 9-ui3, 9-ui2 |
| `8b6557e2c4897ff90a744125f91c6e9e6afd9fa2e5de9996907fc9748790c845` | 1920×1254 | 13-ui6, 91-ui5 |
| `45d1343de7d0945063a1e56336fd4b96d5a181968b3132ebb06d063b2c75f91c` | 1920×1304 | 83-ui6, 89-ui2 |

60 slot khác giữ định nghĩa procedural lịch sử. 48 chưa có PNG đúng state, 2 xung đột setting, 2 giữ legacy Faded Copy, 8 thiếu asset. Chưa nghiệm thu các slot này. Receipt 13-ui7 là instance khác 13-ui6, còn thiếu kiểm chứng gate.

## Bằng chứng operator

Dùng 21 PNG CAP128. Chart 480×320 lấy y < 216, ảnh thật 480×640 lấy y < 500. Cùng source ngay trước operator, crop full, không mask, outer Normal 100%, rotation 0, kiểm từng Blend If và opacity nội bộ. Bảng ảnh dùng cột giữa là v3 trừ dòng 02 so bản chính CAP128 procedural. Xem ảnh ở 100%, chú ý hạt bụi, đầu trắng và vệt ngang sát mép trên. MAE RGB tính trên thang 255.

| Ca | Trước v3 → v4 | Nhận xét 1:1 |
|---|---|---|
| Paper Towel Print Overlay 52% và Multiply 11%, Tile 1 và 1,31 | Cặp 0,00189 → 0,00189 | PASS. Cấu trúc vân giữ nguyên, Overlay trùng hash CAP128 |
| Receipt 13-ui6, Screen 100%, Fill 1 | Chart 0,08743 → 0,02934. Ảnh thật 0,07448 → 0,01790 | PASS trên hai ca. Peak 90 → 1 và 31 → 5. Ảnh thật còn 21 pixel lệch trên 2 mức, không thấy mất vệt |
| Dot Matrix Screen 52%, Tile 1 | Ảnh thật 0,00050 → 0,00050 | PASS. Giữ nguyên vị trí đốm |
| Bvel Wave Screen, Fill 1,40 | Ảnh thật 0,03979 → 0,00781 | PASS. Peak 1 |
| Contour Lines Stretch | RGB wedge 0,03041 → 0,01101 | NEAR. Sát ngưỡng vẫn còn vệt ở đầu trắng, peak 14 trên wedge và 11 trên ảnh thật |
| Normal 100% ảnh giấy | Stretch 0,32635 → 0,03406. Fill 0,26423 → 0,04029 | PASS ở cỡ đã thử, peak 1 |

**Nguyên nhân Receipt.** Cùng SHA, tọa độ và Screen. Đổi clamp thành repeat ở mép làm peak ảnh thật lên 227. Làm tròn LOD theo 1/16 cũng xấu hơn. [Thử nghiệm](../../.private/cap129/diagnose.log). Với cùng file, một phép [lấy mẫu WebGL2 riêng](../../.private/cap129/probe.mjs) trên Chrome ANGLE Metal và Screen tính độc lập cho peak 1 trên cả hai input. [Đo mip đầu](../../.private/cap129/mip.mjs) trên 960×627 texel cho thấy các giá trị đúng nửa mức được làm tròn về giữa dải. Ở 253,5 kết quả là 253, còn Uint8ClampedArray của v3 làm tròn đến số chẵn 254. Tại (185,0) sau nội suy, 254,58 của v3 lọt vào dải Blend If 254–255, gây mất độ phủ. v4 chỉ đổi cách làm tròn lúc thu nhỏ mip. Giữ UV, bộ lọc theo tâm, Screen và gate. Không chạy GPU trong app, không suy thuật toán hãng trên mọi thiết bị.

## Stack Paper Towel Print

4 PNG mới qua runner cùng chart. [Hai prefix và full](../../.private/cap129/stack-results.json) · [Cặp từ input native](../../.private/cap129/pair-results.json) · [Panel và receipt](../../.private/capture/mix129-towel/manifest.json). Gaussian 6,99 / −0,01 → Displacement → Overlay → Multiply → Curves. Cả năm ON, Normal 100%, không mask. Không có frame xác định. Dùng preset factory nguyên trạng ở cả hai bên khi so, ghi riêng chỗ setting không tương đương.

- Gaussian riêng MAE 0,08848. Sau **Displacement 44** tăng đến 2,13157, chi tiết bên dưới bị dịch. Native dùng ptp.jpg, Fill 1, XY, Amount 0,36. Raster dùng Cotton procedural, Amount 4, Angle 28. Chưa chứng minh tương đương đơn vị hoặc cô lập được kernel 44. Không sửa trong CAP129.
- Sau cặp Layer Mix là 2,03499. Thay đầu vào bằng đúng PNG native vừa ra khỏi Displacement rồi chỉ render hai Layer Mix, MAE còn **0,00202**. Hai phép blend theo từng pixel, vùng watermark bị loại hoàn toàn.
- Full 2,24389. Kết quả **còn lệch**. Không suy parity cho Curves hoặc cho những preset chỉ kiểm solo. Bản web và HTML ra cùng full RGBA `b6072f77c826c5b658b4685f6d82b1ca56be00d93eb81b7f0ea0d2d78487653e`.

## Hồi quy và chạy lại

- [Web](../../.private/cap129/web.json) và [HTML offline](../../.private/cap129/offline.json) trên Chrome cùng máy, 22/22 PNG khớp RGBA từng cặp và canvas, kể cả preset/project, Reset, Undo/Redo, Delete, custom relink, embedded và Receipt v3. [Build không có .private](../../.private/cap129/rebuild.json) dùng lại dependency đã cài, 18.418.120 byte, SHA-256 `bcdb5ea9b6b69e73f975f17682e25795119f6aafb471ce3c7b627ffcc4079bc8`.
- [Consumer](../../.private/cap129/consumers.json) kiểm 41 preset và 4 look khóa trên 4 fixture nhỏ, 180/180 snapshot HEAD và 20/20 graph stock v3 giữ RGBA. So với factory procedural cũ, 18/20 ảnh ở 5 preset thay đổi. So với stock v3, 7/20 thay đổi ở Receipt và Bvel trên bộ nhỏ. Không thay graph ngoài 6 slot. Không cập nhật golden.
- [9 test](../../.private/cap129/unit.log) gồm 66 instance và [7 test liên quan](../../.private/cap129/scans.log) qua. Wave cold 10,38 s, warm 2,80 s với 66 cache hit. Web 11,28 s, offline 11,40 s, consumer 9,08 s. Không chạy toàn catalog, Linux hoặc CI.

Build từ source dùng `npm ci && npm run build`. Test từ checkout dùng `node --test --test-concurrency=1 tests/{capture110,capture128,capture129}.test.js`. Trên worktree có receipt, chạy tuần tự.

```sh
npm run qa:wave -- --scope=75
node tests/mix128-browser.js
node tests/mix128-browser.js --web
node scripts/capture/stack129.js
node scripts/capture/stack129.js --bridge
node scripts/capture/sheet129.js
mkdir -p .private/cap129/head
git archive 9209452 app/src package.json | tar -x -C .private/cap129/head
node tests/consumers118.js .private/cap129/ 75
```
