# CAP130 · Displacement #44

Patch local trên `c3ff49443dfc77004674ad53e7574e5c343d3bb4`. [Bảng 1:1](../../.private/cap130/compare.png) · [Graph và sai số](../../.private/cap130/results.json) · [Kiểm riêng trường dịch](../../.private/cap130/debug.json) · [Hồi quy](../../.private/cap130/consumers.json). Link .private dùng trong worktree QA. PNG native giữ nguyên watermark và nằm ngoài Git.

**Bật v2 cho đúng một slot mới** `se085599ffd45` / `9-ui4` trong Paper Towel Print. Đọc lại từ [manifest CAP129](../../.private/capture/mix129-towel/manifest.json) và các lượt solo. Texture `ptp.jpg`, JPEG 2048×2048, SHA-256 `519c6051b7a440b1513af5433c2c4ae7dc74647e4d22d6704d1860e63f7cbf8a` trùng response, [file đã phân phối](../../app/src/mix/519c6051b7a440b1513af5433c2c4ae7dc74647e4d22d6704d1860e63f7cbf8a.jpg) và hai slot #75. Ba layer dùng một key. Fill, Zoom 1, XY, Map Blur 0, Amount 0.36, Normal 100%, enabled, không mask, Debug off. Map Curve có hai điểm x 0/100, CSS top 55.36/41.96%, tương ứng y 44.64/58.04%. Crop toàn ảnh, still. Không có seed điều khiển file này.

## Cơ chế

Trước đây Raster dùng Cotton procedural, Scale 36, Seed 5709, Amount 4 px và Angle 28°, đẩy theo một hướng rồi lấy mẫu nguyên. Cột giữa giữ nguyên factory đó ở cả hai ca dịch. Riêng đối chứng zero đặt 0 cả hai bên.

- JPEG Fill căn giữa, mip và lọc theo tâm pixel bằng hàm đọc texture có sẵn. Trên 103.680 pixel hợp lệ, độ sáng encoded 0.299R + 0.587G + 0.114B qua 256 ô LUT sai 625 pixel so với [Debug Map](../../.private/capture/disp130-map/manifest.json), mỗi sai lệch 1 mã. Chưa xác định chính xác sai số lọc ở ngưỡng ô.
- Ở XY, mô hình đo được lấy mẫu ngược song tuyến tính tại (x + Wd, y + Hd) với d = (map/255 − 0.5) × Amount × 0.1. Khi map sáng, mẫu đến từ dưới phải và chi tiết đi lên trái. Trên ramp tránh bước nhảy, trung bình +0.56/+0.37 px ở 480×320 và +0.28/+0.18 ở 240×160, Amount 0.36. Tăng lên 1.08 cho +1.64/+1.11 tại 480×320. Nạp bản đồ Debug làm input kiểm toán riêng, sai số tối đa 1 mức màu ở cả hai mốc. Phần sai số lớn cục bộ bắt đầu ở lấy mẫu map.
- Ảnh base giữ nguyên. Bật #44 ở Amount 0 vẫn làm mềm biên. Mô hình clamp tâm rồi trộn tâm và 4 láng giềng trục trong sRGB tuyến tính, smoothstep với độ rộng 8 px theo cạnh ngắn, khớp ROI cả hai hướng. Giả thuyết 2.5% cố định sai ở 240×160 và 400×640.
- Angle 0 của v2 là vector XY chưa xoay. Rotation thêm và Reset Amount 1 là lựa chọn Raster. Mốc panel có bước .01, khoảng 0–10. Chỉ nối metadata cho điều khiển có sẵn. Proxy không nhân Amount lần hai. Add chung và graph không marker giữ đường cũ. Không sửa #75, Curves hoặc màu preset.

## Soi tại 100%

MAE RGB tính trên byte giải mã, lấy mọi cột, từ y=0 đến trước hàng chỉ định. PASS là đánh giá thị giác trên ROI được nêu. Chỉ hai ca zero của #44 đạt ROI_EXACT.

| Ca | Hàng dừng | CAP129 → CAP130 | Kết luận |
|---|---:|---:|---|
| Grid 480×320 và dọc 400×640, zero | 216 / 500 | 0.535 / 0.463 → 0 / 0 | PASS, ROI_EXACT cả mép |
| Grid 480×320, 0.36 | 216 | 31.342 → 0.040 | PASS, đường chéo và giao điểm giữ hình |
| Grid 240×160, 0.36 | 84 | 34.138 → 0.045 | PASS, cả viền trên |
| Grid 480×320, 1.08 | 216 | 20.716 → 0.061 | NEAR, còn vài chấm khác sáng trên nét 1 px. 245/103680 pixel lệch hơn 3, đỉnh 52 |
| #44 solo, ảnh độc lập 480×640, 0.36 | 500 | 6.669 → 0.029 | PASS, vành mũ, gọng kính, mái ngói và cổ áo hết răng cưa rõ. 11/240000 pixel lệch hơn 3 |
| #44 nhận đúng PNG sau Gaussian native | 200 | 2.106 → 0.034 | PASS, max 1. Chừa thêm 16 hàng cho dịch, nội suy và láng giềng |
| Preset đầy đủ, chart 480×320 | 216 | 2.244 → 0.161 | PASS, chuyển sắc và viền ô dưới vân giấy. Max 3 |

Sai khác số đầu tiên vẫn ở #72 Gaussian với MAE 0.088, max 2. Cộng dồn sau #44 là 0.109, sau [hai #75](../../.private/capture/mix129-towel-pair/manifest.json) là 0.106, sau Curves là 0.161. Nếu cho hai #75 và Curves lần lượt nhận prefix native, MAE riêng là 0.002 và 0.052. Không nhận ra tầng nào còn lệch đáng kể trên chart. Ảnh thật chỉ đo solo.

## Phạm vi và tái lập

Tái dùng 4 PNG CAP129. Thu 8 PNG mới qua Chrome QA gồm base, debug, [grid 0/0.36/1.08](../../.private/capture/disp130-grid/manifest.json), [grid nhỏ](../../.private/capture/disp130-small/manifest.json), [grid dọc](../../.private/capture/disp130-portrait/manifest.json) và [ảnh thật](../../.private/capture/disp130-photo/manifest.json). SHA nguồn chart `a1f78585624b48bcdd81d5406ee54c0ea59634ae614858505bdab4f5b292a307`, ảnh thật `ec81737edfa59da32fd943ed2d5d5a76c6eee5e30871dc15e6b9c4123ae7bd31`. Từng manifest có SHA nguồn, PNG, readback, vùng loại trừ và receipt.

15 slot / 14 bật / 14 preset. HOLD 14 slot còn lại do thiếu xác nhận asset và state riêng. Thin Paper Print, Riso Print, Pink Paint Brush, Scribble (2), Emulsion Lift, Damaged JPEG, Scribble Frames, Broken Glass, Bronze Vessel (tắt), Interlacing, Crumpled Paper, Folded Paper, TV giữ nguyên. Chưa xác minh native X/Y riêng, Stretch, Tile, Zoom khác 1, map blur khác 0, alpha và stock khác.

5 test scoped đạt. 18 graph × 4 fixture gồm Echo, Teal Match, Original và BridglandDamnman giữ RGBA sau mở project cũ. Chỉ factory Paper Towel Print đổi. 12 cặp tải [web](../../.private/cap130/web.json) và [offline](../../.private/cap130/offline.json) khớp RGBA với nhau và canvas full, gồm chỉnh Amount, Undo, Redo, Reset, project và preset mở lại. Graph cũ giữ SHA RGBA b6072f77… và factory mới 450f6f90… trên chart. [Raster.html](../../Raster.html) SHA-256 `955229e0c0bcb85dc5ac5b32e2e53b27d00699277e91a44c7d83af399335cf90`. Lock chỉ đổi hash nguồn liên quan và graph mới. Không thay golden.

Chạy tuần tự với manifest local và snapshot c3ff494 trong .private/cap130/head. Nếu thiếu snapshot, dùng git archive cho app/src và package.json, liên kết hai thư mục stock không đổi từ checkout. Các lệnh này không yêu cầu xuất native lại.

```sh
node scripts/capture/measure130.js
node tests/consumers118.js .private/cap130/ 44
node --test --test-concurrency=1 --test-name-pattern='44 |all five scan|actual CPU dispatch' tests/capture130.test.js tests/operators106.test.js
npm run build
node tests/mix128-browser.js --displacement
node tests/mix128-browser.js --displacement --web
```
