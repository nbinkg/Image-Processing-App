# Timing · Raster 0.8

Apple M3 Max · Node v24.22.1 · ms. Portrait7 vẽ phủ khung. Cột v7 và v8 chạy cùng công thức đã lưu v7, CPU. Đổi opacity lớp cuối thành 0.71, cache hai buffer. SHA-256 RGBA trùng cho cả 6 ảnh và 6 lần sửa. Cột Match mới dùng recipe v8, không so tốc độ như một tối ưu thuần.

| Preset | Ảnh | n warm | Lần đầu v7 → v8 | Warm p50 v7 → v8 | Sửa cuối v7 → v8 | Lớp chạy | Match warm | Match sửa |
|---|---|---|---|---|---|---|---|---|
| riso print | 512×512 | 7 | 1334.2 → 410.9 | 1358.7 → 348.1 | 1427.4 → 33.3 | 10 → 1 | 298.6 | 35.6 |
| faded copy | 512×512 | 7 | 398.5 → 240.7 | 357.3 → 205.9 | 538.7 → 84.3 | 4 → 1 | 217.9 | 94.0 |
| riso print | 1920×1080 | 3 | 10760.2 → 2807.2 | 10658.9 → 2539.3 | 11224.0 → 235.4 | 10 → 1 | 2276.7 | 253.9 |
| faded copy | 1920×1080 | 3 | 2897.4 → 1424.7 | 2865.1 → 1431.6 | 2998.4 → 637.5 | 4 → 1 | 1492.2 | 617.7 |
| riso print | 3840×2160 | 1 | 43704.9 → 10096.0 | 43129.8 → 10323.3 | 43163.6 → 975.5 | 10 → 1 | 8659.8 | 992.5 |
| faded copy | 3840×2160 | 1 | 11386.5 → 6883.4 | 11503.7 → 6710.7 | 12721.3 → 2959.0 | 4 → 1 | 7041.7 | 2391.6 |

Warm CPU là chạy lại toàn graph không cache sau lần đầu. 4K chỉ có một lần warm và một lần edit mỗi cấu hình. Không suy p95. RSS đỉnh tiến trình đo bằng process.resourceUsage, gồm cả các lần đo trước trong tiến trình. Faded 4K v8 được chạy nối sau ngắt trong tiến trình khác. Đỉnh quan sát v7 / v8 / Match (MiB) 757.2 / 610.1 / 851.4. Có tác vụ QA đồng thời, thời gian là quan sát cục bộ.

## Kéo Stroke của Shift trên 4K

Bộ kéo trước tối ưu ô Dither, Shift không chứa Dither. Mỗi dòng gộp ba lần kéo khoảng 2 giây. p50/p95 lấy trên các bản nháp đã vẽ, từ input đầu tiên đang đợi đến requestAnimationFrame sau cập nhật. FPS là số draft hiển thị / thời gian kéo. Refine và xuất là trung vị ba lượt. Bấm xuất ngay sau thả, đối chiếu PNG giải mã với full đã ổn định.

| Chế độ | Số draft | p50 ms | p95 ms | FPS | Refine ms | Xuất + đọc + decode ms |
|---|---|---|---|---|---|---|
| 0.7 | 174 | 33.9 | 34.6 | 29.3 | 99.0 | 1384.4 |
| 0.8 | 186 | 33.9 | 34.6 | 29.0 | 98.9 | 1344.4 |
| 0.8 warm | 190 | 33.9 | 34.8 | 32.0 | 96.5 | 1417.8 |

## Chrome 159.0.8154.113 · Fluxform 3840×2160

Trung vị ba vòng. Cold tạo cache rỗng, warm gọi lại nguyên graph đã cache. Chỉ đo render trên main thread, không tính encode, tải file hay vẽ UI. Cột giữa trước tối ưu Dither 2×2. Kiểm hash RGBA cold và warm cùng graph.

| Effect hoặc preset | Cold v7 | Cold v8 trước | Cold v8 sau | Warm v8 | RGBA so v7 |
|---|---|---|---|---|---|
| Shift | 2319.3 | 2298.6 | 2921.5 | 0.2 | = |
| Dither | 331.2 | 1043.7 | 286.0 | 0.2 | ≠ |
| Grid split | 955.9 | 941.5 | 1069.4 | 0.0 | = |
| Halftone screen | 1254.2 | 1249.9 | 1281.1 | 0.1 | = |
| Depth of field | 10602.4 | 10809.6 | 10863.5 | 0.0 | = |
| Gaussian blur | 1846.6 | 1980.3 | 1951.6 | 0.1 | = |
| Abstract Comics | 9782.8 | 9959.7 | 9948.6 | 0.2 | = |

