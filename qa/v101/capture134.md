# CAP134 · Crumpled Paper

Baseline `53c1ccf811c7fddd45ef75ec126d20eba55c59ff`. [So 1:1](../../.private/cap134/compare.png) · [Ảnh thật full](../../.private/cap134/photo-full.png) · [Panel](../../.private/capture/crumpled134/pink.json) · [4 receipt](../../.private/capture/crumpled134/manifest.json) · [Graph, SHA và phép đo](../../.private/cap134/results.json).

| Ca | Chart 480×320 | Chân dung 480×640 | Kết luận 1:1 |
|---|---:|---:|---|
| 125-ui2 · #44 v3 | 31,0626 → 0,1786 | 10,0022 → 0,0627 | PASS, cạnh mũ, kính và lưới hết răng cưa do Fibres |
| 125-ui1 · #75 v4 trên A native | 14,6283 → 0,0125 | 16,2269 → 0,0107 | PASS, đúng nếp giấy, chênh tối đa 1 mức |
| Full từ nguồn sạch | 33,0818 → 0,1951 | 20,4804 → 0,0737 | PASS, nếp gấp khớp ở nền trời, áo và logo |

Số liệu là RGB MAE trên thang 255, y < 216 và y < 500, cùng kích thước và crop full. A là PNG sau #44, B là PNG sau cả hai. Cấp A vào #75 của cả hai bản. Ở góc xoay 0°, #75 chỉ đọc RGB nền tại pixel hiện tại nên watermark trên A nằm ngoài vùng đo. Vẫn có chênh lệch cục bộ ở cạnh sắc, tối đa 18 mức trên chart full và 9 trên ảnh thật. PASS thị giác giới hạn ở hai ca này.

## Nguyên nhân và state

Cả hai slot cũ dùng Fibres thủ tục. Lệch từ #44 với Amount 7 và Angle 28°. Hai panel thật cùng trỏ đến [JPEG](https://cdn.effect.app/textures/396edd79-b95f-4259-84f0-0dfc3a556b1c.jpg) 4240×2832, 1 977 908 byte, SHA-256 `9eb7d4f16b39938c2545dc892960419ba57463359615889e965b8f8c64929e7d`. Đã kiểm response và file cache CAP128. Nam xác nhận được phân phối trong Raster. [Một file nguồn](../../app/src/mix/9eb7d4f16b39938c2545dc892960419ba57463359615889e965b8f8c64929e7d.jpg), [một lần nhúng mỗi build](../../.private/cap134/build.json).

- Hai layer bật, không Archive, Normal 100%, không mask. Nhóm bật, không mask. Frame và seed không đọc được. Không gán giá trị giả định.
- #44 Fill, Zoom 1, XY, Amount 0,22, Map Blur 3,8, curve đi từ (0,75) đến (100,0) theo trục y hướng lên. Không có rotation trên panel. Angle 0 của Raster chọn hướng XY. [Đối chứng chart](../../.private/cap134/probe.log) cho MAE 3,9133 khi bỏ blur và 46,94 khi đọc ngược trục y.
- #75 Fill, Zoom 1, rotation 0°, Overlay 100%, RGB identity, Gray, Key tắt, Matte None. [Blend](../../.private/capture/crumpled134/detail1.png) có hai tay nắm This layer ở x=0/100%, top=71,43/64,29%. Chưa suy công thức độ mềm cho các màu ngoài dải JPEG này. Không cần đổi kernel ở state đã đo.
- Sửa dữ liệu factory và đăng ký scan theo SHA để dùng cơ chế sẵn có. Không thêm nhánh theo tên preset. Không đổi cách mở project cũ.

## Kiểm tra

Không có PNG outcome cũ đúng state. Dùng lại 2 input CAP130 và 1 JPEG CAP128. Thu 4 PNG mới, không xuất lặp. Replay 4,698 s. [17 test](../../.private/cap134/check.log) 11,117 s. [44 preset gồm 42 đang bật](../../.private/cap134/regression.json) × 3 fixture trong 7,805 s, 132/132 graph cũ giữ RGBA, chỉ Crumpled Paper tạo mới đổi. Build 1,139 s. Chrome [offline](../../.private/cap134/offline.json) 7,465 s và [web](../../.private/cap134/web.json) 7,683 s. Sáu cặp canvas/PNG mỗi bản khớp RGBA với Node, gồm factory, reopen, legacy, áp preset đã lưu sang ảnh thật, Pink Paint Brush và Paper Towel Print. Thời gian Chrome gồm thao tác UI, lưu và xuất.

Tái lập tuần tự với cache local.

```sh
mkdir -p .private/cap134/head
git archive 53c1ccf app/src package.json | tar -xf - -C .private/cap134/head
node scripts/capture/measure134.js
node --test --test-concurrency=1 tests/capture{128,129,130,131,134}.test.js
node tests/consumers132.js --scans134
npm run build
node tests/mix128-browser.js --crumpled134
node tests/mix128-browser.js --crumpled134 --web
```
