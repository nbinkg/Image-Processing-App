# CAP155 · Layer Mix #75, Hard Mix

Base `b5b1a80` · [Ledger, hash và phân vùng](ledger155.json) · [Test](../../tests/capture155.test.js)

## Quyết định

**PASS thị giác cho hai slot solo ở cả hai kích thước.** Khi áp preset mới, Gritty Risograph `57-ui5` và Dot Matrix `91-ui2` dùng Scan v4. Chưa nghiệm thu toàn stack với Effect.app. Hai recipe cũ đưa Dust procedural v2 (Scale 36, Seed 7422) vào Hard Mix nên vệt mực sai vị trí và mật độ. Thay nguồn và bỏ metadata thay thế ở đúng hai slot là đủ. Giữ nguyên sampler, ngưỡng, renderer, Add và graph đã lưu. Bvel Wave `89-ui4` vẫn tắt, Dust v2.

| Slot | Native UI | Chart 480×320 | Ảnh thật 480×640 |
|---|---|---|---|
| Gritty Risograph · `sf3ae420ea708` | Tile ×1 | [So 1:1](../../.private/cap155/57-ui5-chart.png) | [So 1:1](../../.private/cap155/57-ui5-photo.png) |
| Dot Matrix · `s073191f6c9ff` | Fill ×5 | [So 1:1](../../.private/cap155/91-ui2-chart.png) | [So 1:1](../../.private/cap155/91-ui2-photo.png) |

Ảnh local từ trái qua phải là Effect.app, Dust cũ, Scan v4. Xem ở 100%, nhất là vệt trên các mảng xám sát 128, nền trời, vành mũ và áo. Bản cũ lệch hình vệt và lượng mực rõ, bản mới không còn lệch cấu trúc thấy rõ ở 1:1. Vẫn có điểm rời đổi đen/trắng, hai bản chưa trùng RGBA.

## Nguồn và state

- [Gritty](../../.private/capture/hard155-57/manifest.json) và [Dot](../../.private/capture/hard155-91/manifest.json) đo riêng. Mỗi slot xác nhận JPEG `f48547a0-b004-4dfe-83a8-f346e833905a.jpg` trên CDN, 1920×1282, 2.960.777 byte. SHA-256 `1775f6e2f8a8797b882c5ec35245de2cb2f878b478ebc0702d9c4ec7114ea175`, RGBA `a2706b4963feb56d5c490ce8a17ee9bd94f587bb8248386205b6bcc89dbbfb17`. Dùng lại flecks của Faded Copy 11-ui3. Không thêm byte texture. Build kiểm đúng một bản base64 trên web và một trong HTML.
- Cả hai xoay 0°, Hard Mix, Mix 1, RGB curve đường chéo, không thấy control curve riêng từng kênh. Gray, hai cặp đầu mút 0–1, không feather. Key tắt (#00c745, tolerance .05, softness .1, despill 1), Matte None, invert tắt, wrapper Normal 100%, không mask, không thấy nhãn Archived. Frame/seed UNKNOWN. Mỗi nguồn kiểm bật → tắt → bật lại, ba preview ổn định mỗi trạng thái, A khôi phục cùng hash và readback.
- 4 PNG native mới, 0 receipt khớp sẵn cho hai slot. Khóa [graph, dự báo và input](../../.private/cap155/freeze.json) trước khi export. Chart bất đối xứng và ảnh thật dùng nguyên kích thước, không crop hay resize. ROI x toàn chiều ngang, y từ 0 đến trước 216 / 500, loại watermark. Tái lập với receipt riêng bằng `node scripts/capture/measure155.js`. Không cần dữ liệu riêng để build hoặc chạy test.

## Phân tích

| Ca | Pixel đổi nhị phân cũ → v4 | MAE RGB cũ → v4 | Cụm flip lớn nhất v4 | Pixel không nhị phân native / v4 | Sai pixel giữa ảnh → dịch 1 px tốt nhất |
|---|---:|---:|---:|---:|---:|
| 57 chart | 24.208 → 4 | 51,207 → 0,0033 | 1 | 10 / 10 | 5 → 27.466 |
| 57 ảnh | 101.666 → 340 | 87,800 → 0,1229 | 2 | 0 / 0 | 338 → 62.339 |
| 91 chart | 28.421 → 90 | 61,262 → 0,0779 | 1 | 3 / 3 | 92 → 18.502 |
| 91 ảnh | 112.272 → 211 | 100,114 → 0,0762 | 2 | 37 / 35 | 244 → 33.253 |

Flip tính một pixel nếu ít nhất một kênh đảo 0 ↔ 255, cụm tính theo 8 láng giềng. Cột cuối tính mọi sai khác RGB trên cùng phần trong ROI bỏ viền 1 px, so 8 hướng dịch. Không có lợi khi dịch. Mốc đen/trắng và RGB/CMY giữ nguyên. Tất cả flip của v4 nằm trong 1 mức mã quanh tổng 255 giữa nguồn và mẫu texture. Chưa tách được làm tròn sampler với quy ước tại ngưỡng. Không có căn cứ đổi Hard Mix chung.

## Hồi quy

- [Union](../../.private/cap155/union.json) trên hai fixture, 66 slot solo gồm cả slot tắt, 41 graph mở lại, 12 preset dùng stock được render toàn stack. Graph cũ giữ RGBA. Chỉ hai factory mục tiêu đổi. 18 binding qua mixSlots và 1 Scan trực tiếp, 47 slot còn material. CAP128 kiểm membership, SHA và revision. Khôi phục thông số Dust của hai slot theo `9c9d1d9` trong fixture CAP110. Cập nhật kiểm kê CAP106/129 theo đúng chuyển đổi. Không sửa golden.
- [Chrome](../../.private/cap155/web.log) kiểm Add v2, Reset slot giữ v4, Undo, Save/Open. 16 PNG tải xuống từ web/offline cho graph trước và sau, khớp preview, Node và hash đã khóa. Thêm 4 PNG custom Scan sau gắn lại file và mở lại project. Thời gian 21,65 s. Bốn lượt native mất 39,80 s gồm 8,12 s export. Replay chart và ảnh khoảng 4 s, union 15,59 s.
- [4 receipt hồi quy](../../.private/cap155/prior.json) độc lập với 4 ảnh mới. Faded Copy 11-ui3 CAP142 và Dot Matrix 91-ui5 CAP128 giữ nguyên graph và RGBA trên chart và ảnh thật. MAE so native lần lượt 0,0238 / 0,0253 và 0,00047 / 0,00050. Thời gian 0,96 s.

## Tích hợp local

[25/25 bước](../../.private/cap155/timing.tsv) theo still.yml trên Mac, bản sao sạch có patch, không kèm reference riêng. 1.269,01 s cộng các bước thành công, gồm qa:full 942,90 s. Lượt unit đầu 86,48 s có 4 lỗi fixture/kiểm kê nêu trên. Sau sửa, 319/319 đạt, 0 skip. [CORE](../../.private/cap155/ci-cap155/core.json) 221 ID, 894 trường, không mất phản ứng hay bất ổn. Factory7 giữ 220 graph lịch sử. Hai bản build trùng SHA-256 `6bef895fd4159d60a09b19bd6ac6b316bf6f98b7d1219441754a7960c1912f1a`. Lock chỉ đổi mixStock, recipes và thời điểm.

Bản sạch ghi BLOCKED_REFERENCE cho ảnh riêng. 60 sai khác Node của active6 (#29/#43/#73/#74) giống CAP153 theo trường, giá trị và hash. KITE và TIDAL mỗi bộ khớp 17/17 preview và PNG, Receipt vẫn khác Node như trước. Các số liệu này không chứng minh parity của hai preset. Không chạy GitHub Actions hay phát hành.
