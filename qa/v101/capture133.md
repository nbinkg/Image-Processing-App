# CAP133 · Bloom #24

Baseline `7a4eb08`. [Ledger nghiệm thu](ledger133.json) · [So 1:1](../../.private/cap133/compare.png) · [Cặp PNG native 0/7](../../.private/cap133/native-pair.png) · [SHA, profile và sai số](../../.private/cap133/results.json).

| Ca | Kết luận tại state đã thử |
|---|---|
| Pink Paint Brush full, mặc định, ảnh thật 480×640 | PASS do Nam duyệt ở 1:1. Factory hiện tại và project mở lại giữ nguyên RGBA CAP132 `a20fabf6…`. Không ghim revision. Chart full vẫn NEAR theo CAP132. |
| Bloom Pink, vạch 1×20 px tại x=120 và 121 | PASS thị giác cho phản ứng dịch vạch. Quầng mở rộng ở cả hai. Không sửa Radius hoặc lấy mẫu. |
| Bloom MSX ASCII, 135-ui3, state 0:01.3 | PASS thị giác trên ramp, RGB/CMY và ảnh thật với tone 7. Tone 0 là đối chứng trên ramp. Không suy rộng sang mode khác. |
| MSX ASCII full và Pink LED full | HOLD. Chưa có cặp full MSX cùng state. LED không khóa được frame, không xuất lại. |

**Vạch sáng.** Chart 480², y=320–339. Pink dùng threshold 0.19, intensity 1.08, knee 0.4, factor 0.85, Screen, tone 0. Đo R trung bình y=325–334, đếm cột cao hơn 5 mức so với nền nội suy giữa x=90 và 150. Native 4 → 22 px, Raster 4 → 23 px. Rìa x=115 tăng 25.0 → 31.1 và 25.2 → 31.5. Chênh một cột ngay sát ngưỡng đo không thấy rõ ở 100%.

**MSX.** Panel và wrapper trùng nhau ngoài tone 0/7. Threshold 0.81 (207/255), intensity 2.94, knee 0.40, factor 0.22, Add, Normal 100%, không mask. PNG tone 0 cho tâm trắng 255, tone 7 khoảng 199. V4 cũ đi đường dự phòng Screen, factor 1. Chỉ sửa mapping và bật Bloom tuyến tính với Clip vẫn làm mất chi tiết vùng sáng. Mode 7 mới dùng cùng hệ số nén theo độ sáng tuyến tính cho cả ba kênh trước khi cắt trắng. Đây là mô hình thực nghiệm. Cờ nội bộ `ToneIndex=7` áp cho slot có bằng chứng, không thêm UI. Dữ liệu cũ `UnresolvedTone=7` vẫn dùng fallback. Reset về Bloom Add chuẩn.

| RGB MAE ngoài watermark | CAP132 | Đồng bộ nhưng Clip | CAP133 tone 7 |
|---|---:|---:|---:|
| Ramp và cạnh | 26.0951 | 10.2813 | 0.4674 |
| RGB/CMY | 4.8301 | 1.4424 | 0.4992 |
| Ảnh thật chưa dùng chỉnh tone | 32.3732 | 20.0365 | 0.3776 |

Áo trắng giữ chữ hồng, nếp vai và mây không còn cháy. Cắt y < 360 trên chart, y < 500 trên ảnh thật. Tái dùng 3 PNG native (bloom132 pink, mode7 và pink131 photoFull). Thu 4 ảnh thiếu (phase133 pink, tone133 mode0, color133 mode7 để kiểm xanh dương và xanh lá, hold133 mode7). Đã kiểm receipt, SHA, kích thước và panel. Không đánh đồng với khớp từng byte native.

[16 test](../../.private/cap133/scoped.log) · [15 slot](../../.private/cap133/contract.json) · [15 preset × 3 fixture](../../.private/cap133/regression.json) · [Chrome](../../.private/cap133/browser.log). 45/45 graph cũ giữ RGBA, chỉ MSX mới đổi. Preview, Node và PNG tải thật khớp 4 ca trên cả hai bản. Lượt đầu kiểm SHA chặn chart cùng tên từ pink131, đã đổi đường dẫn fixture về bloom132.

Tái lập từ cache local, không capture thêm.

```sh
mkdir -p .private/cap133/head
git archive 7a4eb08 app/src package.json | tar -xf - -C .private/cap133/head
node scripts/capture/measure133.js
node --test --test-concurrency=1 tests/{capture132,capture133,screen103,fidelity101}.test.js
node tests/consumers132.js --bloom133
npm run build
node tests/pink131-browser.js --bloom133
```
