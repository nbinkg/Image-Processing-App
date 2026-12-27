# CAP135 · Ba cặp Layer Mix

Baseline `e09a7d7fed469978f3037ea4e357d19353bbdac5`. [So 1:1](../../.private/cap135/compare.png) · [Graph và RGBA](../../.private/cap135/results.json) · [Regression](../../.private/cap135/regression.json) · [Build](../../.private/cap135/build.json). Ảnh và manifest giữ local.

| Slot | Stock · chế độ · Zoom · Mix | MAE chart trước → sau | MAE ảnh thật trước → sau | Soi 1:1 |
|---|---|---:|---:|---|
| [Receipt 13-ui7](../../.private/capture/pair135-13/manifest.json) | 45d1343 · Overlay Stretch · 1,4 · 1 | 14,7875 → 0,0402 | 14,5947 → 0,0390 | PASS v6 |
| [Receipt Scans 12-ui11](../../.private/capture/pair135-12/manifest.json) | 45d1343 · Overlay Stretch · 1,4 · 1 | 14,7875 → 0,0402 | 14,5947 → 0,0390 | PASS v6 |
| [Bronze Vessel 122-ui15](../../.private/capture/pair135-122/manifest.json) | af41349 · Screen Fill · 1 · 0,89 | 50,5103 → 0,0346 | 52,2728 → 0,0354 | PASS v4 |
| [Tracing Paper 127-ui3](../../.private/capture/pair135-127/manifest.json) | af41349 · Screen Fill · 1 · 0,89 | 50,5103 → 0,0346 | 52,2728 → 0,0354 | PASS v4 |
| Bronze Vessel 122-ui13 | 70b4ef · Screen Fill · 1,3 · 1 | 27,8701 → 0,0299 | 29,7254 → 0,0301 | PASS v4 |
| Tracing Paper 127-ui1 | 70b4ef · Screen Fill · 1,3 · 1 | 27,8701 → 0,0299 | 29,7254 → 0,0301 | PASS v4 |

Chart128 a1f78585… 480×320 (y < 216), holdout ec81737… 480×640 (y < 500), x toàn chiều rộng. Cả hai dùng crop toàn ảnh. 0 PNG native cũ cùng state. 12 tải mới, từng slot có hai receipt độc lập. Sáu SHA PNG khác nhau. Chỉ gộp hàng ảnh sau khi so trùng RGBA của cả ba cột. Không có mask, Normal 100%, xoay 0°, RGB curve thẳng, Blend If Gray, Key tắt, Matte None, Invert tắt. Frame Receipt Scans 0:00.3 trên chart và 0:00.0 trên ảnh thật. Frame khác và mọi seed native UNKNOWN. Không suy rộng sang full preset hoặc frame khác. Max RGB 1/255, alpha khớp trong ROI. Không thấy lệch vị trí vân, vùng chuyển sáng hay mật độ hạt ở 100%.

- Receipt trước đây dùng Scratches gây vạch dọc trắng trên trời, da và áo. Trên chart chỉ thay JPEG ở v4 cho MAE 47,4132. Thêm hai tay nắm mềm This Layer high 9,82% và Underlying low 54,46% còn 1,6884. Lấy toàn texture ở Stretch còn 0,2669 nhưng v4 cắt ở giữa dốc trên, lệch đỉnh 41. V6 cho dốc tiếp tục qua trung điểm, giữ Zoom trong graph cho các fit khác. Shoulder 0,5 là mô hình Raster đã kiểm tại hai state này. Chưa nghiệm thu toàn dải slider. [Thử UV](../../.private/cap135/fit.mjs).
- Screen trước đây dùng Dust, lộ đốm trắng và thiếu lớp xám trên mặt, mũ, vùng tối. Thay đúng JPEG, giữ v4, Blend If mặc định. Hai JPEG mới 4240×3083 và 4240×2770 tổng 5.945.192 byte. [Registry](../../app/src/mixStock.js) giữ SHA đầy đủ. Mỗi bản chứa một lần từng JPEG, bao gồm 45d1343 đã có.
- Tracing Paper, chỉ 2 scan trên chart, worker Chrome. [Trước](../../.private/cap135/cache-old.json) / [sau](../../.private/cap135/after.json) cùng file và graph. LRU 64 MiB đuổi file thứ hai khi nạp lại file đầu. Giữ riêng asset đang hoạt động, xét giới hạn sau vòng lookup, 96 MiB khi nhiều ảnh, 64 MiB khi một ảnh. 9 lượt đầu 18 → 2 decode. Cold 768,6 → 695,6 ms, median warm 5 lượt 550,3 → 1,9 ms, median 3 lần chỉnh Mix cuối 558,6 → 98,0 ms. Đây là thời gian từ gửi job đến buffer, gồm transfer. 11/11 hash giữ nguyên. Bỏ lần lượt từng scan, RGBA giữ lại 94,67 → 49,87 → 0 MiB. Tổng RSS các PID Chrome QA lấy mẫu mỗi 50 ms đạt đỉnh 1.725,4 → 1.269,6 MiB, gồm trang và bộ nhớ có thể chia sẻ. Không phải peak riêng worker.
- Replay 5,622 s. [12 test](../../.private/cap135/test.log) 23,881 s gồm 66 slot và golden Receipt lịch sử. 41 preset (39 có slot bật) × 3 fixture 16,673 s. 123/123 project cũ giữ RGBA, 123/123 graph mới giữ RGBA sau mở lại. Chỉ bốn factory trong bảng đổi. Build 1,409 s, cảnh báo kích thước bundle. [Offline](../../.private/cap135/offline.json) 12,883 s và [web](../../.private/cap135/web.json) 13,097 s. 17 PNG tải thật mỗi bản khớp preview full và Node, gồm sáu slot × hai ảnh, Receipt cũ và mở lại, Crumpled, Pink, Paper Towel. Không kiểm native toàn stack trong CAP135.

## Tái lập tuần tự với cache local

```sh
mkdir -p .private/cap135/head
git archive e09a7d7 app/src package.json | tar -xf - -C .private/cap135/head
node scripts/capture/measure135.js
node tests/scan135-perf.js .private/capture/pair135-13/raster-holdout.png
node --test --test-concurrency=1 tests/capture{110,128,129,135}.test.js
node tests/consumers132.js --pairs135
npm run build
node tests/mix128-browser.js --pairs135
node tests/mix128-browser.js --pairs135 --web
```
