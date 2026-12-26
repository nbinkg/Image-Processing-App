# CAP127 · Gaussian Blur 72

**Dùng v2 cho Add, Reset chủ động và 65 slot thuộc 48 preset tham chiếu.** Bản local trên `dd00afcbfdb1fad5e477800bf74b9496b97f7f9e`, engine `ed0383244b24`, [HTML offline](../../Raster.html) SHA-256 `9b0cc51a3195bd7530c642872b70b120f5a367ac45449bf2156f82f1c1fef5ac`. Chưa commit. Các liên kết .private chỉ mở được trong worktree QA.

## Bằng chứng Gaussian

[Ảnh đối chứng 1:1](../../.private/cap127/proof.png) có ba cột Effect.app, dd00afc và v2. Từ trên xuống xem vạch trái 2,97 px, độ trải theo trục ở −1,16, mép alpha ở +1,16, da Normal và chi tiết Screen. Phần alpha trong suốt cần xem trên nền tương phản. Hai hàng cuối dùng cùng một ảnh thật độc lập, chỉ mở sau khi khóa mô hình. Khi xem ở 100% không thấy khác biệt đáng kể giữa cột đầu và cuối. Không ca nào được gắn nhãn pixel-exact.

[Trạng thái, SHA, profile và ROI](../../.private/cap127/blur.json) · [Capture](../../scripts/capture/batch126.js) · [Replay](../../scripts/capture/measure127.js). Still, crop toàn ảnh, không mask, wrapper Normal 100%. Opacity trong 100% trừ Screen 59%. Đọc PNG ngoài watermark, y < 416 trên 512², y < 176 trên 256², y < 500 trên 480×640. Không có seed hoặc pha thời gian trong Gaussian. Đối chứng photo có A/B/A cùng state và preview ở A.

| Cỡ · Strength / Aspect | MAE RGB cũ → v2 | Max v2 | Đỉnh vạch biên native / cũ / v2 | Đỉnh X,Y native → cũ → v2 | Impulse native / cũ / v2 |
|---|---:|---:|---|---|---|
| 512 · 14 / 0 | 2,483 → 0,198 | 2 | 131 / 84 / 131 | 7,9 → 7,9 → 7,9 | 0 / 1 / 0 |
| 512 · 4,31 / 0 | 1,610 → 0,059 | 2 | 140 / 92 / 140 | 24,24 → 20,20 → 24,24 | 2 / 2 / 2 |
| 512 · 2,97 / 0 | 1,359 → 0,050 | 2 | 145 / 97 / 145 | 35,35 → 28,28 → 35,35 | 5 / 3 / 5 |
| 256 · 2,97 / 0 | 2,104 → 0,086 | 2 | 145 / 97 / 145 | 35,35 → 28,28 → 35,35 | 5 / 3 / 5 |
| 512 · 4,31 / −1,16 | 8,431 → 0,136 | 2 | 166 / 97 / 166 | 76,8 → 28,14 → 78,8 | 2 / 2 / 2 |
| 512 alpha · 4,31 / +1,16 | 8,161 → 0,108 | 3 | 131 / 88 / 131 | 8,78 → 14,28 → 8,79 | 2 / 2 / 2 |
| Photo · 14 / 0 | 1,293 → 0,115 | 1 | — | — | — |
| Photo · 4,31 / −1,16 Screen | 1,641 → 0,083 | 1 | — | — | — |

**PASS thị giác** trên tám điều kiện trên. **NEAR** về số đo. V1 lặp clamp sau mỗi lượt box, hệ số trục quá yếu và làm lan alpha. [V2](../../app/src/blur.js) dùng sigma theo pixel nhân/chia exp(Aspect), clamp nguồn một lần mỗi trục, chuẩn hóa trọng số, giữ float giữa hai trục. Hỗ trợ giả thuyết này bằng toàn profile. Tại 2,97 px, 9 mẫu từ tâm vạch lần lượt là `35 33 28 21 15 9 4 1 0` ở native, `28 27 25 21 16 11 7 4 2` ở v1 và `35 33 28 21 14 9 4 1 0` ở v2. Gaussian 6σ còn MAE 1,116 khi Add, [3σ / 4σ](../../.private/cap127/model-3-4.json) còn 0,995 / 1,113. Dùng cửa sổ giảm trơn từ 1,75σ đến 2,75σ để mô phỏng đuôi. Đây là xấp xỉ thực nghiệm. Không khẳng định công thức hãng.

Native tại (127,274) chuyển đỏ 230/30/10 thành 118/15/5, alpha vẫn 255 ngay sát pixel trong suốt. Lọc RGB thẳng đã xóa màu ẩn, giữ alpha nguồn giảm số pixel sai alpha từ 17.864 về 0. Giữ nguyên helper gaussian cũ và các effect khác. **UNVERIFIED** ở giới hạn slider, các blend ngoài hai ca trên, alpha kết hợp Screen và toàn bộ preset chưa có PNG đúng state.

## Tương thích và tích hợp

- [Registry](../../app/src/graph.js) lưu Strength bằng Radius, Add 14 px, inspector mới 0,3–50 bước 0,01. Dữ liệu cũ vẫn đọc 0–60. Layer không có marker, Archived và wrapper cũ vẫn chạy box. Tổng 66 slot trên 49 preset bao gồm BridglandDamnman giữ nguyên. 62 slot bật trong 47 preset. Không sửa recipe.
- [Đối chiếu HEAD](../../.private/cap127/consumers.json) trên 49 consumer cộng Echo và Teal Original, mỗi graph bốn fixture. 204/204 snapshot cũ giữ RGBA, 204/204 graph mới mở lại đúng. 182 lượt fresh đổi pixel trong 47 preset. Bỏ riêng marker mới tái lập ảnh cũ. [Teal](../../.private/cap127/teal.json) trước Film Grain và Paper 1,884 → 1,759. Có Grain trước Paper 3,821 → 3,749. Cả stack 3,757 → 3,687. **NEAR**, còn residual ngoài Gaussian.

## Echo · giữ Noise v4

[Graph và phép đo](../../.private/cap127/echo.json) kiểm SHA CAP105 nguồn và #4,5,11,12. Khớp bốn hash sau resize CAP124. Cùng v4, seed 27, Amount 1,25, Size 0,5, Chroma 0,46. Resize bilinear trước hoặc sau khi render. Mỗi ô ghi RMS luma / R−G.

| Vùng | Native | Trực tiếp 540×720 | 1113×1483 → 540×720 |
|---|---:|---:|---:|
| Trời #11−12 | 8,40 / 6,16 | 8,36 / 6,20 | 5,73 / 4,26 |
| Mũ #11−12 | 3,40 / 3,02 | 3,42 / 3,15 | 2,36 / 2,08 |
| Trời #5−4 | 8,21 / 6,32 | 8,02 / 6,11 | 5,94 / 4,59 |
| Mũ #5−4 | 1,54 / 2,41 | 1,09 / 1,54 | 0,82 / 1,17 |

Trời [358,7,520,65], mũ [234,91,300,124]. **NEAR** solo trực tiếp. **FAIL** về cường độ sau thu nhỏ. Đã cô lập suy hao do thứ tự resize trong Raster. Chưa xác minh thứ tự của hãng. Vùng mũ full vẫn yếu khi render trực tiếp, cần cặp cùng trạng thái ngay trước/sau Noise, tách Curves và Paper. Không tăng gain. Zoom #9 là vấn đề khác.

## GPU · chỉ thử nghiệm

[Chrome 159, WebGL2](../../.private/cap127/gpu.json) trên chart opaque 512², Gaussian Normal 100% riêng, hai trục, trung gian RGBA32F, một upload và một readback. Năm lần ấm sau lượt đầu, không cache kết quả. Trung vị ms CPU / GPU ở 14 px là 54,3 / 3,3, ở 2,97 là 16,3 / 1,9 và ở 4,31 Aspect −1,16 là 30,5 / 2,8. Chi phí thiết lập 145,4 ms cộng lần đầu 42 ms so CPU 64,1 ms. Lần lượt lệch 3 / 0 / 1 byte, tối đa 1. **HOLD** cho production. Chưa đo toàn editor hoặc 4K. [Pilot CAP126](../../.private/cap127/legacy-quick.json) chỉ nhận prefix cũ, qua fallback và context loss, KITE vẫn lệch 2 byte. CPU quyết định kết quả.

## QA và thời gian local

- #33 **UNVERIFIED**, [API trả 404](../../.private/cap127/ci33.json), thiếu phiên đọc được run. Tái hiện sáu control phẳng trên ramp CI, năm trên chart riêng. [Probe](../../scripts/probe.js) dùng ramp RGB không clip, Source Edge với Offset 2 cho Distance, Edge với Outline 3 cho hai control viền. RR/RG/RB và Distance/OutlineType/OutlineStrength lần lượt đổi 16240/16244/16235 và 981/21873/6960 byte, repeatDelta đều 0 trên cả hai fixture. Không đổi default 6/13 hoặc gate.
- [Wave 7,72](../../.private/cap118/7-72-ed0383244b24/wave.json) exit 1 đúng bốn CHANGED_REVIEW. [Review hash đầy đủ](../../.private/cap127/review.json) qua cả bốn, giữ nguyên golden. Levels Add/Edit 24–235 → 0–255, Gamma 1 / 1,67 tái lập y hệt CAP126. Gaussian 14 / 20,96 chỉ đổi revision. Cả bốn là preview. 6 PNG Levels giữ max ≤1, 8 Gaussian trùng lần đo riêng.
- 3 PNG native mới, 19 tái dùng gồm 5 Gaussian, 4 Teal, 4 Echo và 6 Levels. Capture mới theo profiler 6,819 s. [Replay cuối](../../.private/cap127/final.log) 4,478 s gồm 0,449 s render 16 ảnh Gaussian, khoảng 2,02 s đọc, render và resize Echo. Probe 0,87 s, wave 3,25 s, consumer 9,24 s. [80 test](../../.private/cap127/unit.log) 11,46 s, build 0,81 s, [Chrome offline](../../.private/cap127/offline.log) 5,71 s với 7 PNG khớp canvas và CPU kể cả Undo và mở worker mới. [E2E](../../.private/cap127/e2e.log) 23,79 s. Hai bài GPU 2,08 và 2,52 s. Mac tuần tự. Không chạy Linux hay full QA.
- Chạy lại bằng `node --test tests/capture127.test.js`, `RASTER_RUN=probe127 node scripts/probe.js --matrix-threshold`, `npm run build && node tests/solo119-browser.js 72`, `node tests/gpu127.js`. Với kho private chạy `npm run qa:wave -- --scope=7,72` rồi riêng `node scripts/capture/measure127.js --review-wave`. Consumer cần git archive dd00afc của app/src và package.json ở .private/cap127/head trước khi chạy `node tests/consumers118.js .private/cap127/ 72`.

### Bốn thay đổi preview được kiểm riêng

SHA-256 của buffer RGBA đã render. 7-add và 7-edit giữ nguyên cặp hash đã kiểm ở CAP126. Cả bốn graph cũ và mới đều có trong review.json. Tái lập bằng đúng chart của baseline.

| Ca | Trước | Sau |
|---|---|---|
| 7-add | `1b13aa26e6bb2f0d6050dd76923162ccba0f3a29a1a329a0e3330d0ea2978e46` | `de83a901246ee1e97d6309dc7b25060ff88c6513bed8264e04382c5e0899467c` |
| 7-edit | `afac30041b3c519c35ea2a51f07ba959e543d3f843ec4a06eb149f20ffacb0e7` | `580cb9f7866bcc6b8fff724c042b7cc1d6bb28911bd4aa6d03331ce098e370d3` |
| 72-add | `ba84da833ce8c81438cc1d36eb01dfc6a4c6d034fc904abda5caff3f29ced2d9` | `2c89085b94075e11e5127ad64f3738dbe60b4c6e889e83786970ad21e7c34ca1` |
| 72-edit | `aae273f34f3d06a9293370c63086bcbf360a9e6270cc63a672ed49aa5e03f061` | `7a528bde7e24ebfd1ae4280fa057d23c0c6f3e7cecd1db03ef09a5eb9adb70d9` |

Bloom, Halation và Halftone tiếp tục HOLD. Chưa làm Layer Mix.
