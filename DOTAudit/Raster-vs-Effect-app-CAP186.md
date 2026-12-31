# Raster vs Effect.app — Bảng trạng thái engine CAP186

**Snapshot:** 30/12/2026 · CAP186 · `d5d6946821acbc5e4a9d9c604f48d6546a951deb`

## 1. Tổng quan

| Hạng mục | Trạng thái |
|---|---:|
| Danh mục effect | 77/77 |
| C — Cần độ chính xác cao | 32 |
| V — Chấp nhận tương đồng thị giác | 33 |
| H — Kết hợp chính xác và linh hoạt | 10 |
| T — Effect theo thời gian/video | 2 |
| C đã nghiệm thu trong phạm vi đối chứng | **29/32 (90,6%)** |
| C còn NEAR/HOLD | **3/32** |
| Slot phụ thuộc texture đã nghiệm thu | **89/89** |
| QA local CAP186 | PASS trong phạm vi kiểm thử |
| CI #93 (CAP186) và #94 (main mới nhất) | **SUCCESS toàn bộ** |

### Phân loại yêu cầu

- **C — Critical:** cơ chế xác định, thông số, màu sắc và kết quả cần khớp chính xác với Effect.app trong phạm vi sử dụng tương ứng.
- **V — Visual:** chấp nhận tương đồng thị giác khoảng 80–85%, không bắt buộc tái tạo từng pixel. Đây là tiêu chí thị giác, không phải ngưỡng MAE/SSIM.
- **H — Hybrid:** cơ chế xác định và thông số phải chính xác; thành phần ngẫu nhiên/thẩm mỹ có thể khác nếu giữ đúng đặc tính.
- **T — Temporal:** nghiệm thu riêng khi phát triển video.

**Cả 77 effect đều phải có Inspector thực, control đúng cơ chế và khả năng tùy biến bằng hoặc tốt hơn Effect.app.** Preset là setting và layering của effect gốc; không sửa bù riêng từng preset.

### Chú thích fidelity

| Ký hiệu | Ý nghĩa |
|---|---|
| 🟢 PASS | Đã nghiệm thu native trong phạm vi đối chứng hoặc được Nam chấp nhận |
| 🟡 NEAR | Đã cải thiện, còn sai lệch hoặc hành vi chưa đóng |
| 🔴 HOLD | Có vấn đề hoặc thiếu bằng chứng để nghiệm thu |
| ⚪ UNVERIFIED | Chưa xác lập PASS native cho effect gốc |
| 🟣 ARCHIVED | Có bằng chứng riêng cho revision lịch sử |
| ⚫ BYPASS | Không xử lý ảnh tĩnh theo cơ chế temporal |

## 2. Adjust — 11 effect

| ID | Effect.app / Raster | Yêu cầu | Fidelity | Ghi chú |
|---:|---|:---:|:---:|---|
| 0 | Color Grading | C | 🟢 PASS | v5; CAP179, Nam duyệt phạm vi Heatwave và đối chứng. |
| 1 | Hue Curves | C | 🟢 PASS | v3; HSV/OKLab, Nam duyệt phạm vi đối chứng. |
| 2 | Curves | C | 🟢 PASS | ApplyMode và nội suy đã kiểm. |
| 3 | Exposure | C | 🟢 PASS | ROI exact ở state đo; chưa suy rộng làm tròn toàn engine. |
| 4 | Hue/Saturation | C | 🟢 PASS | Preserve OFF + Invert ON đã đối chứng. |
| 5 | Color Balance | C | 🟢 PASS | Keep Luma đã xác minh. |
| 6 | Color Matrix | C | 🟢 PASS | Cơ chế màu trong phạm vi đã đo. |
| 7 | Levels | C | 🟢 PASS | Luma và invert. |
| 8 | RGB Gain | C | 🟢 PASS | Phạm vi đối chứng hiện có. |
| 9 | Color Temperature | C | 🟢 PASS | v2; các cặp Kelvin đã kiểm, chưa chứng minh toàn dải. |
| 10 | Contrast | C | 🟢 PASS | v3; 9/9 ROI exact tại state CAP175. |

## 3. Color — 5 effect

| ID | Effect.app / Raster | Yêu cầu | Fidelity | Ghi chú |
|---:|---|:---:|:---:|---|
| 11 | Gradient Map | C | 🟢 PASS | Mapping gradient đã đối chứng. |
| 12 | Thermal | C | 🟢 PASS | 10/10 Gradient Type đã đo. |
| 13 | Threshold | C | 🟢 PASS | Blend mode đã kiểm; Divide còn sai tối đa một mức tại state đo. |
| 14 | Monochrome | C | 🟢 PASS | Cơ chế và mặc định Add/Reset đã xác minh. |
| 15 | Duotone | C | 🟢 PASS | Phạm vi đối chứng hiện có. |

## 4. Film — 10 effect

| ID | Effect.app / Raster | Yêu cầu | Fidelity | Ghi chú |
|---:|---|:---:|:---:|---|
| 16 | Instant Film | H | ⚪ UNVERIFIED | Cần xác minh đặc tính màu phim; texture có thể linh hoạt. |
| 17 | Infrared Film | H | ⚪ UNVERIFIED | Cần xác minh màu giả lập và phản ứng control. |
| 18 | Classic Film | H | ⚪ UNVERIFIED | Cần xác minh tone và màu phim. |
| 19 | Halation | V | ⚪ UNVERIFIED | Ưu tiên đặc tính quầng sáng và phản ứng slider. |
| 20 | Film Grain | V | 🟣 ARCHIVED | Có bằng chứng revision lịch sử, không chứng nhận toàn bộ effect hiện hành. |
| 21 | Black & White | H | ⚪ UNVERIFIED | Cần xác minh tonal response. |
| 22 | Vintage Film | H | ⚪ UNVERIFIED | Đặc tính màu và grain. |
| 23 | Star Glow | V | ⚪ UNVERIFIED | Nam đồng ý không cần pixel-exact. |
| 24 | Bloom | C | 🟢 PASS | Shared kernel và Tonemapper đã đối chứng tại state liên quan. |
| 25 | Vignette | C | 🟢 PASS | v2, phạm vi đã kiểm. |

## 5. Retro — 8 effect

| ID | Effect.app / Raster | Yêu cầu | Fidelity | Ghi chú |
|---:|---|:---:|:---:|---|
| 26 | Apple II | V | ⚪ UNVERIFIED | Nam đồng ý linh hoạt outcome. |
| 27 | MacPaint | V | ⚪ UNVERIFIED | Nam đồng ý linh hoạt outcome. |
| 28 | VHS | H | 🔴 HOLD | Horizontal sampling và sharpening chưa khép. |
| 29 | ASCII | V | ⚪ UNVERIFIED | Cần nghiệm thu đặc tính chữ và control. |
| 30 | Dither | C | 🟡 NEAR | Pixel Step và palette cải thiện; Pattern 21/Perceptual còn sai lệch. |
| 31 | CRT Screen | V | ⚪ UNVERIFIED | Cần nghiệm thu thẩm mỹ màn hình. |
| 32 | NTSC | H | ⚪ UNVERIFIED | Cần xác minh cơ chế tín hiệu; noise có thể linh hoạt. |
| 33 | LED Screen | V | ⚪ UNVERIFIED | Cần nghiệm thu cấu trúc thị giác. |

## 6. Glitch — 8 effect

| ID | Effect.app / Raster | Yêu cầu | Fidelity | Ghi chú |
|---:|---|:---:|:---:|---|
| 34 | Pixel Sort | V | ⚪ UNVERIFIED | Chưa xác lập native PASS. |
| 35 | Grid Split | C | 🔴 HOLD | Edges mode có bằng chứng tốt; default placement và noise/merge chưa khép. |
| 36 | JPEG Glitch | V | ⚪ UNVERIFIED | Ưu tiên đặc tính artifact. |
| 37 | Frame Drop | T | ⚫ BYPASS | Nghiệm thu khi phát triển video. |
| 38 | Modulation | V | ⚪ UNVERIFIED | Chưa xác lập native PASS. |
| 39 | Glitch | V | ⚪ UNVERIFIED | Chưa xác lập native PASS. |
| 40 | RGB Shift | C | 🟢 PASS | CAP180, phạm vi đã đối chứng. |
| 41 | Stripe | V | ⚪ UNVERIFIED | Chưa xác lập native PASS. |

## 7. Distort — 13 effect

| ID | Effect.app / Raster | Yêu cầu | Fidelity | Ghi chú |
|---:|---|:---:|:---:|---|
| 42 | Crystal Prism | V | ⚪ UNVERIFIED | Nam chấp nhận tương đồng thị giác. |
| 43 | Scatter | V | 🔴 HOLD | Có vấn đề đã ghi nhận; cần đánh giá lại theo tiêu chí V. |
| 44 | Displacement | C | 🟢 PASS | Asset, sampling và state đã đối chứng. |
| 45 | Reeded Glass | V | ⚪ UNVERIFIED | Nam đồng ý không cần pixel-exact. |
| 46 | Elastic Grid | V | ⚪ UNVERIFIED | Chưa xác lập native PASS. |
| 47 | Cubify | V | ⚪ UNVERIFIED | Nam đồng ý không cần pixel-exact. |
| 48 | Ripple | V | ⚪ UNVERIFIED | Nam đồng ý không cần pixel-exact. |
| 49 | Transform | C | 🟢 PASS* | Riêng revision Archived Bilinear đã đo; không chứng nhận mọi mode. |
| 50 | Polar to Rectangular | V | ⚪ UNVERIFIED | Nam đồng ý linh hoạt outcome. |
| 51 | Pinch | V | ⚪ UNVERIFIED | Chưa xác lập native PASS. |
| 52 | Perspective | C | 🟢 PASS | CAP180, phạm vi đã đối chứng. |
| 53 | Swirl | V | ⚪ UNVERIFIED | Nam đồng ý linh hoạt outcome. |
| 54 | Rectangular to Polar | V | ⚪ UNVERIFIED | Chưa xác lập native PASS. |

## 8. Print — 8 effect

| ID | Effect.app / Raster | Yêu cầu | Fidelity | Ghi chú |
|---:|---|:---:|:---:|---|
| 55 | Paper Texture | H | ⚪ UNVERIFIED | Cần xác minh vật liệu và phản ứng control. |
| 56 | Bevel | V | ⚪ UNVERIFIED | Nam đồng ý không cần pixel-exact. |
| 57 | Paper Cutout | V | ⚪ UNVERIFIED | Ưu tiên đặc tính giấy và hình dạng. |
| 58 | Risograph | C | 🟢 PASS | Nam duyệt grain; cơ chế và named ink đã được kiểm. |
| 59 | Ink Bleed | V | ⚪ UNVERIFIED | Chưa xác lập native PASS. |
| 60 | Halftone Screen | C | 🟡 NEAR | Fine Round/Line cải thiện; coverage và đặc tính screen chưa khép. |
| 61 | Paper Scan | C | 🟢 PASS | Asset và operator đã đối chứng. |
| 62 | Emboss | V | ⚪ UNVERIFIED | Chưa xác lập native PASS. |

## 9. Blur — 10 effect

| ID | Effect.app / Raster | Yêu cầu | Fidelity | Ghi chú |
|---:|---|:---:|:---:|---|
| 63 | Camera Shake | H | ⚪ UNVERIFIED | Cơ chế kiểm soát chuyển động và seed cần đúng. |
| 64 | Motion Trails | T | ⚪ UNVERIFIED | Raster có mô hình ảnh tĩnh; nghiệm thu temporal riêng. |
| 65 | Texture Blur | C | 🟢 PASS | v6; Pastel và texture liên quan đã nghiệm thu. |
| 66 | Depth of Field | C | 🟢 PASS | Native solo trên ảnh opaque trong phạm vi đã kiểm. |
| 67 | Circular Blur | V | ⚪ UNVERIFIED | Đã chuyển sang tiêu chí tương đồng thị giác. |
| 68 | Motion Blur | V | ⚪ UNVERIFIED | Đã chuyển sang tiêu chí tương đồng thị giác. |
| 69 | Radial Blur | V | ⚪ UNVERIFIED | Đã chuyển sang tiêu chí tương đồng thị giác. |
| 70 | Zoom Blur | V | 🔴 HOLD | Hold theo tiêu chí cũ; chưa đánh giá lại đầy đủ theo tiêu chí V. |
| 71 | Blur/Sharp | C | 🟢 PASS | Đối chứng chart và ảnh thật. |
| 72 | Gaussian Blur | C | 🟢 PASS | Sampling và boundary trong phạm vi đã đối chứng. |

## 10. Overlay — 4 effect

| ID | Effect.app / Raster | Yêu cầu | Fidelity | Ghi chú |
|---:|---|:---:|:---:|---|
| 73 | Text | V | ⚪ UNVERIFIED | Nam đồng ý linh hoạt outcome; Inspector vẫn cần đầy đủ. |
| 74 | Blob Tracker | H | ⚪ UNVERIFIED | Nam chốt Hybrid. |
| 75 | Layer Mix | C | 🟢 PASS | Asset, compositing, Key/Despill và các state liên quan. |
| 76 | Noise | V | 🟢 PASS | Phạm vi thống kê/thị giác đã nghiệm thu. |

## 11. Tổng hợp theo category

| Category | Tổng | C | C đã duyệt | C còn lại | V | H | T |
|---|---:|---:|---:|---:|---:|---:|---:|
| Adjust | 11 | 11 | 11 | 0 | 0 | 0 | 0 |
| Color | 5 | 5 | 5 | 0 | 0 | 0 | 0 |
| Film | 10 | 2 | 2 | 0 | 3 | 5 | 0 |
| Retro | 8 | 1 | 0 | 1 | 5 | 2 | 0 |
| Glitch | 8 | 2 | 1 | 1 | 5 | 0 | 1 |
| Distort | 13 | 3 | 3 | 0 | 10 | 0 | 0 |
| Print | 8 | 3 | 2 | 1 | 4 | 1 | 0 |
| Blur | 10 | 4 | 4 | 0 | 4 | 1 | 1 |
| Overlay | 4 | 1 | 1 | 0 | 2 | 1 | 0 |
| Tổng | 77 | 32 | 29 | 3 | 33 | 10 | 2 |

### Tổng trạng thái fidelity

| Trạng thái | Số effect |
|---|---:|
| 🟢 PASS | 30 |
| 🟡 NEAR | 2 |
| 🔴 HOLD | 4 |
| ⚪ UNVERIFIED | 39 |
| 🟣 ARCHIVED | 1 |
| ⚫ BYPASS | 1 |

## 12. Ba effect C còn tồn đọng

| Effect | Trạng thái | Vấn đề |
|---|---|---|
| #30 Dither | 🟡 NEAR | Perceptual, Pattern 21 và một số phản ứng quantization |
| #35 Grid Split | 🔴 HOLD | Placement, noise phase, merge/hide và state mặc định |
| #60 Halftone Screen | 🟡 NEAR | Coverage, cấu trúc chấm/vạch, một số texture và mode |

29/32 là tỷ lệ số effect nhóm C đã nghiệm thu trong phạm vi hiện có, không phải tỷ lệ pixel giống trên mọi ảnh hoặc preset.

## 13. Engine và tech stack tại CAP186

| Hạng mục | Trạng thái |
|---|---|
| Kiến trúc | Rust/WASM + WebGL2, JavaScript host/UI |
| Backend mặc định | Auto, ưu tiên GPU ở chuỗi đủ điều kiện |
| GPU thực đo | 168/779 lượt gọi effect (21,6%) trong tập kiểm thử |
| WASM thực đo | 592/779 lượt |
| Canvas liên quan layout/text | 19/779 lượt |
| JS reference kernel | 0/779 lượt quan sát; fallback còn tồn tại ngoài phạm vi đã thử |
| Rust ownership | Một phần graph/session, mask, cache, compositor và stock sampling |
| GPU memory | Budget thích ứng 32–512 MiB thay giới hạn 96 MiB cố định |
| 4K / 6000×4000 | Đối chứng preview và tải PNG web/offline thành công trên các stack đã đo |
| Project lịch sử | 145/145 RGBA exact |
| Browser Worker | 144/144 exact trong phép đối chứng backend |
| Texture | 89/89 giữ nguyên |
| Thiết bị benchmark | Chrome trên Apple M3 Max |
| Release | Phù hợp làm nền private beta; chưa chứng nhận public stable |

## 14. Lưu ý nghiệm thu

- CAP184–186 chủ yếu chuyển kiến trúc backend, không bổ sung nghiệm thu native Effect.app mới.
- PASS operator không đồng nghĩa PASS toàn bộ preset, toàn dải slider hay mọi kích thước.
- UNVERIFIED không có nghĩa effect bị lỗi; chỉ chưa đủ bằng chứng native để gắn PASS.
- PASS* của Transform chỉ giới hạn revision Archived Bilinear đã đối chứng.
- Nhóm V/H cần đánh giá theo tiêu chí mới, không bắt buộc lặp lại toàn bộ quy trình pixel-exact.
- CAP186 có thể làm mốc private beta nếu giữ bản backup, asset registry và project compatibility. CI xanh không đồng nghĩa mọi effect đã khớp native.

## Nguồn đối chiếu

- [Danh mục Effect.app](https://effect.app/explore)
- [Báo cáo CAP183 — fidelity](https://github.com/nbinkg/Image-Processing-App/blob/d5d6946821acbc5e4a9d9c604f48d6546a951deb/qa/v101/capture183.md)
- [Báo cáo CAP186 — kiến trúc](https://github.com/nbinkg/Image-Processing-App/blob/d5d6946821acbc5e4a9d9c604f48d6546a951deb/qa/v101/capture186.md)
- [Ledger CAP186](https://github.com/nbinkg/Image-Processing-App/blob/d5d6946821acbc5e4a9d9c604f48d6546a951deb/qa/v101/ledger186.json)
- [CI #93](https://github.com/nbinkg/Image-Processing-App/actions/runs/52735122372) · [CI #94](https://github.com/nbinkg/Image-Processing-App/actions/runs/52736098444)

