# CAP118 · QA theo nhóm và Adaptive Dither

Mốc CAP117 `1b4d5b25ed1e6ded86ed83a7cfe026b9474c88c6`. Patch local, engine `f323ebe9e724`, [HTML offline](../../Raster.html) SHA-256 `22e2d501b0e00e76cc72e90062256d8cb5d414bcc47bc7b59bc4b5c7f6f62dd7`. Giữ nguyên revision, recipe, schema project và đường export.

[Ledger 77 ID](ledger118.csv) · [6 lỗi đại diện và 3 đối chứng Dither](../../.private/cap118/all-f323ebe9e724/contact.png) · [Dữ liệu theo ca](../../.private/cap118/all-f323ebe9e724/wave.json) · [Regression 54 graph](../../.private/cap118/30-76-f323ebe9e724/consumers.json). Ảnh, raw readback, manifest và cache nằm trong kho local bị Git bỏ qua.

## Lệnh dùng lại

```sh
npm run qa:wave -- --scope=30,76 --checks
npm run qa:wave -- --scope=13,11,6
npm run qa:wave -- --scope=bitmap
```

Mặc định Dither. Chọn theo ID, tên viết thường hoặc nhóm dispatch trong ledger. Chạy lại cùng lệnh để resume. Sau khi sửa engine, build lại bằng `npm run build` trước khi kiểm HTML. `--checks` chạy tuần tự test biến thể, consumer so với snapshot CAP117 local và test worker/browser nếu có Dither. Xem thư mục in ở dòng kết quả, gồm `ledger.csv`, `wave.json`, `contact.png`, các cặp 1:1 và khi có kiểm tra thêm thì xem `checks.json`. Thay đổi RGBA chặn lệnh để review, không tự cập nhật golden. Dùng `--scope=all` khi sửa lớp chung hoặc release.

- Cần Mac và kho private để đối chứng. Tạo lại snapshot rỗng nếu thiếu bằng `mkdir -p .private/cap118/head && git archive 1b4d5b2 app/src package.json Raster.html | tar -x -C .private/cap118/head`. Không đè snapshot khác. Hai mốc [248 hàng](../../.private/cap118/baseline.json) và [62 hàng bổ sung](../../.private/cap118/baseline-extra.json) dùng cùng renderer CAP117. Thiếu mốc thì UNBASELINED. Lệnh mặc định không export lại.
- Chỉ khi thiếu preview, kết nối Chrome QA theo [CAP117](capture117.md) và thêm `--live`. Lấy state qua UI Playwright, metadata mạng qua CDP. [Survey](../../scripts/capture/survey118.js) đọc một layer bật, Normal 100%, không mask, kiểm readback sau thao tác. [Ba PNG phân giải](../../scripts/capture/viewport118.js) có lệnh riêng `node scripts/capture/viewport118.js`, xác minh lại receipt có sẵn trước khi tải. Lần fit ban đầu bị chặn do allowlist tên file. Đã bổ sung đúng hai stem và xác minh lại duy nhất download mới với mốc thời gian, inode, SHA và state sau export trên tab còn mở. Không lấy lại file tùy tên.
- Render cache của CAP117 tách khỏi manifest. Khóa theo engine, graph, pixel nguồn đã decode, kích thước, asset và backend. Xác thực hash PNG và RGBA khi hit. Không dùng cache để suy ra bằng chứng native. [Bài kiểm tra seed](../../tests/wave118.test.js) chạy 32 biến thể có crop, mask, blend, alpha, kích thước lẻ, history và save/open. Khi fail, thử thu nhỏ trên lưới giới hạn và lưu seed, kích thước, vị trí assertion ở `.private/cap118/min-*.json`. Đặt `RASTER_SEED` để phát lại.

## Khảo sát

- Trước khi sửa code, đã mở 75 effect độc lập trên [chart 512](../../scripts/capture/paper.js) cùng SHA, lấy Add và một thay đổi. Sau đó lấy thêm 19 cặp do field đầu khác miền hoặc thiếu ánh xạ. Tổng 188 preview. Frame Drop và Motion Trails cần lịch sử frame. Chỉ sàng lọc ROI x=[120,392), y=[8,408) tránh panel và watermark. Ảnh CSS ở mức zoom 100%, có thể lệch subpixel.
- 45 + 18 = **63** ID có thể thử cùng giá trị của một field. 52 cặp ổn định liên tiếp, 24 trong số đó có cùng giới hạn số. Một số preview thay đổi theo thời gian hoặc chưa ổn định. Kiểm tra cả default Raster riêng khi khác panel. Chưa khóa toàn bộ setting, màu, frame, đơn vị và asset. Không dùng cặp này để kết luận kernel sai. Hue Curves softness, RGB Gain midpoint, Swirl phase và Circular Blur decay không đổi ảnh trên cả hai phía trong ROI này.
- **12 BLOCKED_MAPPING** gồm Thermal (shadow scalar và màu), năm nhóm Film (stock), Apple II (mode), Modulation (wave scale), Displacement (map/amount), Cubify (cube size), Emboss (scale), Blob Tracker (threshold). 9 effect có mode cần asset hoặc glyph riêng theo [inventory](operators/assets.json), vẫn có thể đo mode độc lập. Ledger giữ bằng chứng lịch sử [CAP117](ledger117.md). Cột state áp dụng cho đầu vào của wave này. 64 thiếu PNG tương ứng, 9 có mode thiếu asset, 2 ngoài still, 2 có bộ PNG một phần.
- **128 PNG đối chứng** gồm 91 Dither và 34 Noise dùng lại, 3 Dither mới. Bao gồm bốn base. 43 hàng Dither khớp RGBA trong ROI ngoài watermark, có một lượt repeat. Hai base Noise khớp ROI. Chưa nghiệm thu toàn operator từ các số này. Mẫu Curves PRISM, Paper và Echo cũ giữ ở ledger lịch sử do khác state hoặc đầu vào.
- [Score](../../scripts/capture/screen118.js) phân nhóm tone theo sai số trung bình từng ô, hình học theo trường biên và khối lớn, hạt theo năng lượng, tương quan lân cận và màu vùng, alpha theo matte đen/trắng. HIGH từ hai lần ngưỡng sàng lọc của nhóm, REVIEW từ một lần. Đây là mức ưu tiên kiểm bằng mắt. Ví dụ alpha-base có RGB thô lệch 47,14 theo ô nhưng sai số matte 0,065, nên bỏ báo động giả do màu ẩn. Chỉ đưa một ca đại diện mỗi cơ chế và nhóm lên sheet. Các ca khác còn trong JSON.

## Adaptive Dither

**VERIFIED** · Cùng file permute512, Adaptive 4, Random 0, distance 2, Strength 2, Gamma 1,6, pitch 2, solo, ảnh xuất 512². Seed và frame hãng không rõ. Canvas khi thêm effect ảnh hưởng đến palette và PNG. Không thể gán kích thước ban đầu cho các capture cũ thiếu metadata. Trên comb512, zoom sau Add không làm đổi swatch đã thấy. Ở canvas đầu 512² cả bốn swatch là `#807f7e`. [Thử ba kích thước sampling](../../.private/cap118/all-f323ebe9e724/sampling.json) trên năm chart × bốn count. Ép xuống 431 hay 382 không cải thiện nhất quán. Ở 512, 4 màu của comb và permute trùng UI. 8 màu vẫn là thí nghiệm, giữ fallback đã duyệt.

| PNG Free, trái native, phải Raster | Canvas ban đầu | MAE RGB | Lỗi màu ô 8×8 | RMS nội ô native / Raster |
|---|---:|---:|---:|---:|
| [permute fit](../../.private/cap118/all-f323ebe9e724/dither118-fit-fit.png) | 431² | 25,76 | 16,25 | 25,92 / 29,23 |
| [permute full](../../.private/cap118/all-f323ebe9e724/dither118-full-full.png) | 512² | 8,91 | 3,97 | 29,29 / 29,23 |
| [holdout CAP117](../../.private/cap118/all-f323ebe9e724/dither118-blind-blind.png) | 432×576 | 11,62 | 4,07 | 23,38 / 23,49 |

Hai dòng đầu thay điều kiện phía native. Raster full giữ nguyên. Khi fit, dải xanh và đỏ khác rõ, tỷ lệ đen khác. Khi full, màu dải và mật độ gần hơn, vị trí hạt vẫn khác. Bốn màu holdout trùng Inspector native ở canvas đầy đủ. Hạt gần viền áo vẫn khác. Chỉ đo y < 416 và y < 448 tương ứng. [Biên nhận fit](../../.private/capture/dither118-fit/manifest.json) · [full](../../.private/capture/dither118-full/manifest.json) · [holdout](../../.private/capture/dither118-blind/manifest.json).

**Đã sửa** · Worker từng thu proxy trước khi lấy mẫu, khiến cùng layer chọn hai bảng màu. [alignDraftPalettes](../../app/src/render.js) chỉ áp trên graph nháp. Tái sử dụng palette đúng prefix, source, crop, scan, mode và count. Nếu cần thì lấy mẫu 64² từ input full của layer khi có sẵn, thông qua resolver hiện hữu. Không quét histogram toàn ảnh khi kéo. Khi prefix mới chưa có checkpoint full, draft vẫn phải xấp xỉ. Không lấy ảnh gốc thay input đã qua layer khác. Không thay Inspector, export, các pattern hay thuật toán v5.

[Draft trước](../../.private/cap118/before/photo-1296.png) · [sau](../../.private/cap118/after/photo-1296.png) · [trước theo ca](../../.private/cap118/before/draft.json) · [sau theo ca](../../.private/cap118/after/draft.json). Ảnh thật được nhân ba bằng nearest để buộc tạo proxy, tách biệt với phép đo PNG native. Viền áo trước kéo ngả nâu, sau giữ xám xanh của palette full. 6/7 ca lỗi → 0/7. Số pixel draft ngoài palette full từ 1.090.812/1.383.357 về 0. Cả 7 hash full không đổi. Đây là kiểm màu, hình hạt của proxy vẫn phụ thuộc phân giải.

## Hiệu năng và gate

Chrome 159.0.8154.113, 1536×2048, 18 màu, draft 512×683. Một worker tuần tự. [Trước](../../.private/cap118/before/perf.json) · [sau](../../.private/cap118/after/perf.json). Cold một lần 380,9 → 381,9 ms. Trung vị 5 lượt, ms.

| Bản | Draft | Full | Warm | Encode | Render lại + PNG |
|---|---:|---:|---:|---:|---:|
| CAP117 | 47,9 | 125,1 | 1,0 | 147,9 | 276,1 |
| CAP118 | 46,1 | 128,6 | 0,9 | 143,9 | 280,1 |

Không kết luận tăng tốc. Cùng RGBA sau decode. Khảo sát preview chính 70,94 s, bổ sung 21,09 s, chưa gồm retry. Replay cuối 310 hit, 0 render, 12,19 s. Lượt hẹp 13,11,6 có 7 hit, 0 render, 0,52 s. Scope 30,76 ban đầu 7,73 s + 23,21 s kiểm tra. [Worker và UI](../../.private/cap118/30-76-f323ebe9e724/checks.json) · [build](../../.private/cap118/build.log) · [E2E](../../.private/cap118/e2e.log) · [offline](../../.private/cap118/offline.log).

- 310 so sánh local full gồm preview screening và ca có PNG. So direct với renderer CAP117, 310/310 RGBA giữ nguyên. 54 graph phụ thuộc và khóa × 4 fixture giữ cả graph mở lại và factory. Gồm 16 preset Dither, Noise, Echo, Teal Match, Original và BridglandDamnman. 33 kiểm tra tải ảnh UI, có alpha, Reset, đổi ảnh và lưu/mở lại.
- [QA chuẩn](../../.private/cap118/qa.log) chạy serial một lần do thay cache chung. [Workers](../../.private/cap118/qa-run/workers.json) có 221 ID × 3 nguồn, 663 cặp. [Audit](../../.private/cap118/qa-run/renders.json) kiểm PNG chart và poster, A/B/A, mở lại 221 graph. Summary lịch sử dùng 220 ID tham chiếu, không dùng làm mẫu số 221 hoặc thay cho kết quả wave. [Unit](../../.private/cap118/test.log) 216/216 tại lúc chạy, sau khi thêm assertion RGB ẩn chạy lại riêng file wave 4/4. Build, E2E, offline và QA đều exit 0. Không chạy CI.
- **Wave kế tiếp** · `--scope=13,11,6` cho Threshold (11 preset bật), Gradient Map (19), Color Matrix (2). Khóa mode, màu, knot/stop, kênh và wrapper, đo PNG solo trước khi sửa. Sau đó `--scope=12,38,43` cho Thermal, Modulation, Scatter, ưu tiên đơn vị và asset. Chưa có bằng chứng cho việc chỉnh từng preset.
