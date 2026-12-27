# CAP131 · Pink Paint Brush

Baseline `d0ea2375adfaf7630e921ba532f4bb0a61e1306e` (CAP130). Patch local, giữ nguyên factory. Mở [project thử](../../.private/cap131/Pink-CAP131.project.json) bằng Open Project trong [Raster.html](../../Raster.html). Project và các ảnh đối chứng chỉ dùng cho QA local.

[Bảng ảnh 1:1](../../.private/cap131/compare.png) · [PNG và state](../../.private/capture/pink131/manifest.json) · [graph, hash và số đo](../../.private/cap131/results.json). Ba cột lần lượt là Effect.app, CAP130 và CAP131 thử nghiệm. Xem ở 100% tại cạnh lưới, tròng kính, bóng dưới cằm và mái ngói.

## Kết quả

So RGB MAE theo mức 0–255 trên PNG giải mã. Các dòng solo dùng cùng đầu vào native ngay trước layer. PASS giới hạn ở vùng đã soi, NEAR còn thấy sai khác nhỏ, HOLD còn lệch rõ hoặc thiếu đối chứng. Dấu gạch là chưa đo.

| Ca | Chart 480×480 trước → sau | Ảnh thật 480×640 trước → sau | Kết luận |
|---|---:|---:|---|
| 23-ui6 · Displacement #44 v3 | 10.382 → 0.102 | 5.9218 → 0.0661 | PASS ở state này |
| 23-ui5 · Texture Blur #65 v2 solo | 11.2409 → 0.668 | 5.3422 → 0.3586 | NEAR ở biên sáng |
| #44 rồi #65 | 12.7315 → 0.6133 | 6.8006 → 0.3713 | NEAR |
| Bloom #24 solo | 14.1318 → 14.1318 | — | HOLD, sai màu rõ đầu tiên trên chart |
| Gradient Map #11 solo | 5.234 → 5.234 | — | HOLD, có sai lệch độc lập |
| 23-ui2 · Layer Mix #75 v5 solo | 4.4186 → 0.0699 | — | PASS trên chart, chưa có solo ảnh thật |
| Pink Paint Brush toàn stack | 9.7047 → 5.8219 | 14.2798 → 12.952 | HOLD |
| Paper Towel Print toàn stack | — | 0.1866 → 0.1866 | PASS, giữ CAP130 |

Bản cũ lệch ngay #44. Sau patch, nét ngói và kính đã rõ lại. Sai khác nhỏ đầu tiên còn thấy ở #65, tại (185,25) kênh G của chart là 171 so với 122. Đến Bloom, chênh lệch màu lớn xuất hiện cả khi cấp đúng PNG sau #65. Ảnh thật còn tối dưới cằm và ở kính, thiếu sắc hồng trong bóng. Chưa có prefix ảnh thật sau Bloom để quy toàn bộ hiện tượng cho layer đó. Không sửa Bloom, Gradient hay màu cuối.

## Bằng chứng và cơ chế

Mở Pink một lần. Đối chiếu riêng ba panel với cùng PNG [nguồn CDN](https://cdn.effect.app/textures/40687a89-d469-450e-be51-0803972f673c.png), 1254×1254, 3 846 235 byte, SHA-256 `2e4197884d001d847afd32346a4fe219ba6ed9efb5668c3e1b14ad4a16ca237b`. Tái dùng một file CAP128 theo SHA. Chưa có xác nhận quyền phân phối PNG này. Không nhúng vào bản build. Graph thử dùng chung một asset. Các revision chỉ chạy khi graph yêu cầu rõ. Không đổi preset mặc định hay tự nâng graph đã lưu.

[Readback từng panel](../../.private/capture/pink131/pink.json). Cả nhóm và 6 layer bật ở baseline, wrapper Normal 100%, không mask. Không gán frame/seed không đọc được. Điểm curve theo phần trăm, trục y hướng lên.

| Slot | State riêng |
|---|---|
| 23-ui6 · s3207fa3e0702 | Tile, Zoom 1.20, XY, Blur 1.6, Amount 0.27, curve identity |
| 23-ui5 · s96e88dbc3534 | Tile, Zoom 1.43, Strength 0.083, Highlight Boost 0.23, Texture Influence 0.90, curve (0,0) (35.71,0) (70.98,82.14) (100,100) |
| 23-ui2 · s300d48466bd9 | Tile, Zoom 0.83, rotation 0°, Soft Light, opacity nội bộ 0.39, RGB (0,0) (36.61,27.68) (62.95,61.61) (100,100), Gray This Layer toàn dải, Underlying high 81.08% mềm, Key tắt, không matte |

- **#44.** V2 với đúng file còn MAE 4.5373. Cấp trực tiếp map PNG đã quan sát vào XY của v2 cho sai số tối đa 1 mức ở cả Blur 0 và 1.6. Lệch chủ yếu ở lấy mẫu map. V3 lọc Tile bằng mip nội suy, làm mờ map trước dịch XY. MAE map Blur 0 từ 6.9732 xuống 0.1193, Blur 1.6 còn 0.1505.
- **#65.** Panel cho Strength 0–0.5 bước 0.001. Tắt Highlight Boost, giữ texture, curve, influence. Trừ ảnh Strength 0 (identity), đo trung bình hai phía vạch x = 92, 240, 388 ở y = 220–354. Độ trải RMS bằng căn của tổng r²ΔI chia tổng ΔI, r = 1…65. Native 0.25 → 0.50 cho 3.828 → 7.435 px, CAP130 7.408 → 8.087, thử nghiệm 3.865 → 7.517. Mức giảm tại tâm native 166.69 → 192.47, thử nghiệm 168.07 → 194.20. Chỉ đổi hệ số trộn với một bán kính cố định sẽ giữ nguyên độ trải chuẩn hóa. V2 dùng mẫu đĩa trong RGB tuyến tính, bán kính phụ thuộc Strength, đường chéo và map. Đây là mô hình xấp xỉ. Phép đo còn thiếu để cô lập phần highlight là một PNG #65 trên cùng đầu vào sau #44, Strength 0.083, chỉ tắt Highlight Boost.
- **#75.** Giữ Tile không mip cho ca này. Áp curve lên RGB của texture và chuyển mềm ở ngưỡng cao của nền. Độ mềm là xấp xỉ. Sai số tối đa 4 mức trên chart. Không suy rộng sang các slot khác.

## Phạm vi và tái lập

17 PNG native mới, gồm 16 Pink (6 prefix, 3 vạch, 3 map/warp, 3 ảnh thật, 1 Preview texture cuối) và đúng 1 Paper Towel Print toàn stack. Tái dùng 1 PNG ảnh nguồn CAP130 và 1 PNG texture CAP128, 0 PNG outcome cũ trùng state. Replay 17 receipt từ cache. Đã kiểm lại state và preview baseline khi đổi ảnh và trước Preview texture. Không đo lại Paper Towel solo.

- Chart SHA-256 `76da78e96e0c258bfdff9480684465290a2d01a6f5281715be30215b074fe3fb`, ảnh thật `ec81737edfa59da32fd943ed2d5d5a76c6eee5e30871dc15e6b9c4123ae7bd31`. Full crop. Bỏ watermark, giữ y < 360 / 500. Khi dùng PNG trung gian giảm xuống y < 304 / 450 cho #65, 270 cho Bloom và 340 cho phép cấp map.
- [CI #37](https://github.com/nbinkg/Image-Processing-App/actions/runs/52046278048) kết thúc failure ở bước 21. Log chi tiết trả 403 nên chưa kết luận lỗi hosted. Local tái hiện `Relink scan` tại tests/workers.js. Fixture nay gọi scanKeys và resolveStock với bundledMix trước khi gửi cả preview và export. Vẫn kiểm lỗi thiếu file và sai SHA. [Worker](../../.private/cap131/workers.json) 663/663 khớp RGBA sau sửa fixture.
- 11/11 test scoped. [Hồi quy](../../.private/cap131/regression.json) 15 slot #44, 14 slot #65, 66 slot #75, 54 graph gồm look khóa × 3 fixture = 162/162 RGBA giữ nguyên. [Web](../../.private/cap131/web.json) và [offline](../../.private/cap131/offline.json) 7 cặp PNG tải thật khớp RGBA, gồm lưu/mở lại. Build SHA-256 `868cc9d48879d948211de09cfa1cd196300bfaf37d75c26a47e8fd635777860c`.

Chạy tuần tự từ root với cache riêng và snapshot CAP130 tại `.private/cap131/head`. Không cần mở lại Effect.app.

```sh
node scripts/capture/measure131.js
node --test --test-concurrency=1 tests/capture{129,130,131}.test.js
node tests/consumers131.js
npm run build
node tests/pink131-browser.js
```
