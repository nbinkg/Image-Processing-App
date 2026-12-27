# CAP142 · Layer Mix #75 và Faded Copy

Từ `30a633f`. **Hai slot Faded Copy mới dùng stock thật, v4.** Chỉ hai slot này đổi. Không sửa Dither, Gaussian, #71, #0, #60, UI, renderer tổng hoặc preset người dùng.

[Bảng PNG solo 1:1](../../.private/cap142/compare.png) · [Preview toàn stack với mô hình hiển thị](../../.private/cap142/display.png) · [Preview cạnh buffer gốc](../../.private/cap142/full.png) · [Hai probe v4/v6](../../.private/cap142/probes.png) · [Ledger và SHA](ledger142.json)

## Đối chứng

Mỗi cột 480 px. Xem ở 100%, chú ý mật độ vân ở trời, gò má, vai áo và vùng đen. Dùng nguồn sạch full crop cho từng solo, cùng chart128 480×320 và ảnh thật độc lập 480×640. So RGB 8 bit trên toàn chiều rộng với y < 216 và y < 500, loại watermark. Alpha đục. 6 lượt tải PNG mới, 6 receipt hoàn tất, 0 PNG cũ trùng toàn state. Dùng lại chart, ảnh thật, ba JPEG đã có theo SHA và runner cũ. Không dùng screenshot trong số đo PNG.

| Slot | State đã đọc | MAE trước → sau, chart / ảnh thật | Kết luận |
|---|---|---|---|
| 11-ui3 · s85490c7f2701 | Tile, Zoom 1, Mix 1, 1775f6e2 | 27,537 → 0,02379 / 19,284 → 0,02527 | PASS 1:1 cả hai, max 1 |
| 11-ui1 · sc9ddd3d989c0 | Fill, Zoom 1,4, Mix 1, 45d1343d | 4,479 → 0,00802 / 4,542 → 0,00781 | PASS 1:1 cả hai, max 1 |
| 12-ui10 · s4f5c52f94d06 | Tile, Zoom 1,92, Mix 0,52, 8b6557e2 | 9,423 → v4 0,17131, v6 0,00437 | v4 NEAR, v6 PASS chart max 1. HOLD factory |
| 83-ui3 · s97b0f3ed0421 | Tile, Zoom 1, Mix 0,32, 8b6557e2 | 6,835 → v4 0,29170, v6 0,29113 | NEAR chart, còn sai vùng tối, max 39. HOLD factory |

Bốn panel đều là Layer Mix hiện hành, Screen, Rotation 0°, RGB tuyến tính hai điểm, Blend If Gray. Wrapper Normal 100% đang bật, không mask. Key tắt (#00c745, 0,05 / 0,1 / 1), Matte None, Invert tắt. Seed không đọc được. [Faded](../../.private/capture/mix142-11/manifest.json) không có frame xác định, đã kiểm preview full trước và sau dãy bật/tắt. [Receipt Scans](../../.private/capture/mix142-12/manifest.json) và [Contour Lines](../../.private/capture/mix142-83/manifest.json) ở 0:00.2. Sau mỗi PNG chỉ đổi Mix 0,52 ↔ 0,32 rồi trở lại. Cả hai preview A/B/A đổi rồi khôi phục đúng hash. Không áp Zoom 1,46 lịch sử cho frame này. Thiếu holdout cho cả hai. Với Receipt Scans, v4 cắt ngang vùng chuyển ở High 0,7009, v6 còn đóng góp trên mức đó. Với Contour, cần cô lập riêng tay nắm ảnh tại x=0%, y=3,7% trước khi kết luận cơ chế.

## Nguyên nhân và phạm vi

Hai slot Faded đang dùng Dust/Specks cùng legacy9/10 và retain-material của Raster. Panel không có nhãn Archived. Tải đúng file chỉ giải quyết một phần. Với ui3 và JPEG đúng, bỏ gate cho MAE chart 18,922. Dùng một độ mềm chung theo ảnh cho 4,027 trên chart và 3,089 trên ảnh thật. Khi tách hai vùng chuyển, sai số lớn nhất chỉ còn 1 mức trên cả hai ảnh. Đã khóa [cấu hình](../../.private/cap142/freeze.json) trước ảnh thật.

- Ảnh có Low 0,2589 và độ rộng 0,45535. Texture có UnderLow 0,2946 và độ rộng 0,08035. Đọc từ hai tay nắm Gray, đối chiếu đáp ứng từng vùng. Hai đầu trên ở 1. ui1 dùng gate mặc định.
- `spatial.js` cho phép độ rộng riêng UnderShoulder trên scan. Graph v4/v6 chấp nhận số trong [0,1]. Thiếu trường này vẫn liên kết theo Shoulder. Không có nhánh theo preset. Add cùng stock/params chọn v4. Reset giữ file và revision, trả gate về mặc định.
- `mixStock.js`, `recipe-settings.json`, `graph.js` bỏ đúng hai ngoại lệ factory, giữ guard Abstract Comics. Stock mới f48547a0… 1920×1282, 2.960.777 byte, đã được Nam xác nhận quyền phân phối. Tái dùng d8b5fa81… 1920×1304 và 806e23c3… 1920×1254. Nguồn URL và SHA đầy đủ trong ledger. Mỗi stock xuất hiện đúng một lần mỗi bundle.
- Full Faded **NEAR preview, HOLD PNG**. So lần lượt base → Gaussian 4,31 / −1,16 Screen → Tile → Crystals 18, pattern 21, distance 1, strength 2, gamma 0,6, step 1 → Fill. [Chart](../../.private/cap142/chart.png) và [ảnh thật](../../.private/cap142/photo.png) giữ nguyên buffer Raster. Screenshot CSS 481 px đã tách vạch 1 px ở base thành 2 cột và khác màu. Bảng display chỉ mô phỏng lệch ngang nửa pixel và đổi sRGB sang Display P3 trên hai cột Raster, giữ nguyên cột native. Đây là giả thuyết hiển thị kiểm bằng base, không sửa export. [Chẩn đoán](../../.private/cap142/display.json) trên ảnh thật có đỉnh chênh 2 / 3 / 3 / 92 / 87. Điểm lệch lớn cục bộ đầu tiên xuất hiện sau Dither. Không đủ căn cứ kết luận kernel Dither sai. Muốn tách ảnh hưởng lượng tử hóa đầu vào cần PNG prefix trước và sau Dither, cùng PNG toàn stack.

## Hồi quy và tái lập

19 test scoped đạt sau khi sửa fixture giả lập v3 từng đưa trường v4 vào graph cũ. 18 đạt lượt đầu và một test chạy lại đạt. Kiểm riêng cả việc từ chối UnderShoulder trên v3. Contract #75 gồm 66 slot / 41 consumer, trong đó 16 slot Scan, 50 còn material. [Union](../../.private/cap142/regression.json) một lượt 65 graph × 3 fixture, 195/195 lượt mở graph cũ giữ RGBA so với code HEAD, 195/195 graph mới Save/Open ổn định. Chỉ fresh Faded đổi ảnh. Có #71 v2, CAP136, Echo, Pink, Crumpled, Paper Towel, Teal Match/Original và BridglandDamnman.

22 cặp PNG Chrome tải thực [offline](../../.private/cap142/offline.json) và [web](../../.private/cap142/web.json) khớp RGBA với nhau và canvas full. Có Add, Reset, Undo, Redo, Save/Open, stock, graph lịch sử và hai nguồn. HTML 34.126.557 → 38.074.977 byte. Build có cảnh báo kích thước chunk. Replay cuối 7,174 s, union 24,050 s, build 1,541 s, Chrome 12,437 / 13,277 s. Không chạy full suite/CI.

Cần manifest local và snapshot `.private/cap142/head` từ `git archive 30a633f app/src package.json` cho replay. Build và test fixture không cần native.

```sh
node scripts/capture/measure142.js
node --test --test-concurrency=1 tests/capture{123,129,135,136,141,142}.test.js
node tests/consumers132.js --mix142
npm run build
node tests/mix128-browser.js --mix142
node tests/mix128-browser.js --mix142 --web
```
