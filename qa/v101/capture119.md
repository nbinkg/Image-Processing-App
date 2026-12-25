# CAP119 · Color Matrix, Gradient Map, Threshold

Mốc `b8cc5c2905ef8c6e798b6b46630290d58442ce9d` → patch local, engine `044471b0dc53`, [HTML offline](../../Raster.html) SHA-256 `bcbd68a90850e98eaa7f7e5941ccdc2c3c0a0a00bd0090de87af3f51c43deeff`.

[Đối chứng 1:1](../../.private/cap119/sheet.png) · [38 ca và hash](metrics119.csv) · [Ledger local](../../.private/cap118/6-11-13-044471b0dc53/ledger.csv) · [Trạng thái từng ca](../../.private/cap118/6-11-13-044471b0dc53/wave.json). Native, manifest và ảnh so sánh nằm ngoài Git. Cột giữa ảnh dùng Add cũ cho hold, mode cũ gần nhất cho ca chỉnh.

| Operator | PNG mới | MAE RGB Add trên chart, CAP118 → đồng bộ tham số trên engine cũ → CAP119 | Holdout Add trước → sau | MAE chênh phản ứng Edit |
|---|---:|---:|---:|---:|
| Color Matrix | 4 | 100,056 → 0,005 → 0,005 | 72,798 → 0,002 | 0 |
| Gradient Map | 10 | 111,720 → 11,078 → 0,073 | 121,816 → 0,055 | 0,146 |
| Threshold | 24 | 54,783 → 44,711* → 0 | 46,553 → 0 | 0 |

Đạt thị giác trên các ca đo. 23 ROI khớp RGBA từng byte, 15 ROI lệch tối đa 1/255 mỗi kênh. *Threshold cũ thiếu nền nguồn, Round và Diamond, cột giữa chỉ là phép thử gần nhất. Không so toàn ảnh có watermark. Đo y < 416 cho ramp, RGB, ô màu, cạnh và chart điểm nối 512², y < 448 cho [atlas3](../../samples/atlas3.png) 360×560. Mỗi PNG có một layer bật, Normal 100%, không mask, crop toàn ảnh, không scale. So phản ứng bằng trung bình trị tuyệt đối của (Edit − Add) Raster trừ (Edit − Add) native theo từng kênh tại cùng pixel.

- **6** · Sửa 9 hệ số và 3 offset Add/Reset. Kernel cũ đã đúng trên ramp và ma trận kiểm tra. Hai preset lưu đủ hệ số giữ nguyên. RR −0,50 → 0,06 đổi 3.264 pixel mỗi bên dù preview CAP118 không có phản ứng. Tái dùng 6 preview Add/Edit để sàng lọc, tách khỏi PNG.
- **11 v2** · Đỏ → đen → #0080ff. Với OKLCH, giữ góc hue tại đen, clip gamut, lấy mẫu bảng 256 màu, chuyển chu kỳ ở khoảng +0,001. Kiểm Linear, Smooth, Constant, bốn stop lệch vị trí, Shift âm/dương, Repeat 1–4. Giảm viền đổi màu ở chỗ lặp. Giữ sRGB và graph chưa có marker.
- **13 v2** · Đọc checked thật, tách Blend nội bộ 5 giữ nguồn và 0 nền giấy. Luma RGB mã hóa 0,299/0,587/0,114, so với ngưỡng chuẩn hóa float32. Edge tô cả hai phía, Outline vuông/tròn/thoi. Offset và Distance theo thang sáng, không thu nhỏ theo draft. Cập nhật mapping 12 instance từ [panel từng frame](../../.private/cap119/slots.json), giữ wrapper. Blend strength 0,5 chỉ được kiểm qua opacity của layer solo trên nền đục. Contour vẫn là đường cũ.

**CHƯA XÁC MINH** · PNG nguyên stack của 31 preset, ảnh có alpha native, các blend khác 0/5, toàn dải slider và vị trí stop/pivot lịch sử thiếu readback. Không suy ra setting lưu từ Shift tại frame của Acid Gradient (−0,19), Bvel Wave (0,66), Luma Pulse (0,87). Các mô hình trên là kết quả thực nghiệm.

## Kiểm lại

```sh
npm run build
npm run qa:wave -- --scope=6,11,13 --checks --allow-changes
```

Dùng kho reference local. Baseline kiểm bằng git hash của từng file trong `.private/cap119/head/app/src` từ `git archive b8cc5c2 app/src package.json Raster.html`. Chỉ cho phép sáu thay đổi preview đã rà, gate PNG riêng vẫn kiểm sai số tối đa ở 38 ca này. Thu mới qua Chrome QA mất 43,20 s mở ảnh, 14,53 s Add, 22,38 s chỉnh và tải, gồm 6,58 s tải. [Replay](../../.private/cap119/resume2.log) 44/44 cache hit, 2,14 s so với 5,68 s chưa cache, chưa tính test.

[Regression](../../.private/cap118/6-11-13-044471b0dc53/consumers.json) · 36 slot, 33 bật. 31 preset + Echo và ba look Teal × 4 fixture, 140/140 graph cũ giữ RGBA. 29 preset mới đổi ảnh qua 11/13, phục hồi node cũ cho lại đúng ảnh cũ. [Nhóm Noise và Dither](../../.private/cap119/consumers.json) 54 graph, 14 giao với wave, 40 còn lại giữ ảnh. 222 unit, E2E, offline và [12 lần tải PNG](../../.private/cap118/6-11-13-044471b0dc53/solo119-browser.js.log) qua. Đã chỉ rõ Fill cho hai test mask/SetLum và phục hồi marker cũ trong replay CAP110, giữ golden.

[Chrome offline](../../.private/cap119/bench.json) · 1024×768, 9 lượt sau khởi động. P50 ms draft / full gồm nạp nguồn / export tính lại và encode. Matrix 21,6 / 83,7 / 103,8 → 21,5 / 82,3 / 103,5. Gradient Shift 0,28 Repeat 3 từ 11,8 / 46,4 / 65,4 → 6,9 / 23,7 / 39,8. Edge Outline 3 từ 11,3 / 49,7 / 71,3 → 10,2 / 31,4 / 46,6. Warm full 0,3–0,7 ms. Đối chiếu draft với proxy tương ứng và PNG giải mã với full. Đây là đo trên cùng máy, không phải dự báo 4K.

**Wave tiếp** · Thermal (12), Modulation (38), Scatter (43). Xác minh đơn vị, nguồn ảnh phụ và seed trước khi so.
