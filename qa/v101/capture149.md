# CAP149 · Hue Curves và Layer Mix

Patch local trên `b326f611ff863dab8a736343cdaf24dd71f3ec39`. [Ledger và SHA](ledger149.json) · [Torn Photo trong Chrome](../../.private/cap149/chrome.png) · [Contour trước/sau](../../.private/cap149/factory-photo.png) · [Cùng JPEG, chỉ đổi ngưỡng](../../.private/cap149/photo.png).

## Gate A · Hue Curves #1 — HOLD

[Chart 1:1](../../.private/cap149/torn.png) · [Kiểm riêng tọa độ panel](../../.private/cap149/geometry.png). Các ca solo dùng nguồn đục, full crop, Normal 100%, không mask. Vùng đo rộng 480 px, y < 216 trên chart cao 320 px, y < 500 trên ảnh thật cao 640 px. Seed không hiển thị.

| Slot | Radio live | Hue / Luma softness / Amount | Bằng chứng |
|---|---|---|---|
| Torn Photo 10-ui6 | 1 OKLAB | 0,025 / 0,13 / 1 | FAIL màu trên PNG, frame 0:00.3 |
| Old Editorial 85-ui1 | 1 OKLAB | 0,025 / 0,13 / 1 | Panel và preview solo trùng Torn. Frame không hiện, không tính thêm PNG |
| Y2K Flash 33-ui3 | 1 OKLAB | 0,215 / 0,35 / 0,55 | Đã đọc ba đồ thị. Chưa qua gate để xuất holdout |
| Handheld Portra 78-ui1 | 1 OKLAB | 0,055 / 0,235 / 0,46 | Đã đọc panel, thiếu PNG |

Cả bốn recipe thiếu Model nên nhận mặc định HSV. Bốn slot lịch sử radio 0 tiếp tục dùng HSV. Vị trí hiển thị của các điểm live khác V3_GEOMETRY_APPROX tối đa 0,01 điểm phần trăm. Không coi tọa độ hiển thị là số gốc chưa làm tròn. Y2K có Hue ngang, Sat (31,22 / 73,20), (59,60 / 78,71), Light (69,53 / 63,16), (79,18 / 56,04).

Trên ô (200,180,50), PNG native là (203,162,64), Raster HSV (159,101,44), OKLab (192,178,95). Ở 100% ô vàng bị nhạt, đỏ và xanh dương cũng sai. MAE RGB trên Node từ 12,5405 xuống 8,8441 nếu chỉ đổi Model. Dùng tọa độ panel cho 8,8460. Chrome OKLab đạt 8,8257, sai tối đa 57. Chưa tách được cách native chuyển ba đường cong thành hue, chroma và độ sáng. Giữ nguyên factory, Add và tất cả graph #1.

**Sai khác giữa môi trường render.** File PNG Chrome web và offline trùng nhau. Khi chọn OKLab thủ công, Node khác Chrome ở 3012 pixel thuộc 21 mức xám, max 36. Các pixel có màu khớp giữa hai môi trường. Probe 256 mức của phép tính trong `labEdit` cho 29 chỉ số tra đường cong khác nhau, bao gồm đủ 21 mức có sai số đầu ra. Ở xám 222, Node tính a=b=0 và tra ô 0. Chrome tính a≈−2,22e−16, b≈1,11e−16 và tra ô 109. Đầu ra lần lượt 186 và 222. Test lưu chênh lệch này riêng. Không dùng hash Node làm chuẩn cho PNG Chrome ở ca đó. Chưa sửa kernel. Phép thử tiếp theo nên tách trục trung tính và đường Hue vs Luminance trên wedge chroma thấp, cố định hai đường còn lại.

## Gate B · Contour Lines 83-ui3 — PASS thị giác solo

[Chart A](../../.private/cap149/A.png) · [Chart B](../../.private/cap149/B.png) · [Ảnh thật](../../.private/cap149/photo.png) · [Thay đổi so với factory cũ trên chart](../../.private/cap149/factory-A.png). Xem vân ngang trên ramp đen, mũ và vùng tối dưới kính.

| Nguồn | y tay nắm dưới nguồn | MAE v4 đúng stock, thiếu ngưỡng → có ngưỡng | Max trước → sau |
|---|---:|---:|---:|
| Chart A CAP142 | 3,7% | 0,29170 → 0,00472 | 39 → 1 |
| Chart B | 50% | 0,15790 → 0,00420 | 39 → 1 |
| Ảnh thật A khóa trước | 3,7% | 0,90986 → 0,00596 | 32 → 2 |

Factory cũ dùng Dust procedural, MAE 6,8355 trên chart A và 5,4837 trên ảnh thật. Khi cấp đúng stock, `range` vẫn bỏ ngưỡng dưới nếu Low=0. Với x=0, xác nhận `w=(1−y)/2`, `t=clamp(0.5+Y/255/w)`, độ phủ `t²(3−2t)`. Tại Y16 đo 0,6912 → 0,8445, dự báo 0,6910 → 0,8449. Y24 đo 0,7768 → 0,9571. B đạt 1 ở Y32. Dự báo payload ảnh thật khóa trước capture tại 10:11:15 UTC, SHA RGBA khớp kết quả Raster sau tích hợp. Sai số còn lại so native được nêu trong bảng.

`SourceLowSoftness` tùy chọn trên stock v4/v6, chỉ có tác dụng ở Low=0 và gate luminance. Bỏ trường này giữ cách xử lý cũ. Giữ UnderShoulder độc lập. Chỉ fresh slot `s97b0f3ed0421` nhận stock v4, w=0,4815, High=0,9595, Shoulder=0,5, UnderLow=0,0405, UnderShoulder=0,42595. Screen, Tile, Zoom 1, Rotation 0°, Mix 0,32, Key và Matte tắt, frame 0:00.2. Factory lưu thông số Key đang tắt theo panel. Đã kiểm chúng không đổi RGBA so với dự báo. JPEG 1920×1254, 1.994.255 byte, SHA `8b6557e2c4897ff90a744125f91c6e9e6afd9fa2e5de9996907fc9748790c845` có sẵn một lần trong HTML. Không thêm stock. Chưa kiểm nguyên preset.

**Giới hạn reuse.** CAP142 A khớp SHA PNG `0690265e…`, RGBA, input, receipt trước/sau tải, manifest, frame, layer, stock, ROI và chuỗi preview lịch sử. Hash screenshot A giữa hai phiên khác nhau (84cc433d… / 2bf4dad4…), chưa giải thích được. Mỗi phiên đều khôi phục đúng hash riêng. Base hai phiên khớp. So sàng lọc các bin xám 0–85, mức đóng góp trung bình giữa PNG A cũ và preview A mới lệch dưới 0,1 mã mỗi bin. Kéo về bằng chuột cho 3,7037%, đã dùng Undo trả đúng 3,7% và kiểm lại cả A lẫn B. Dùng PNG A có receipt độc lập để đo A, PNG mới cho B và kiểm lại A trên ảnh thật. Không dùng screenshot chấm điểm hay khẳng định hai phiên giống từng byte.

## Kiểm hồi quy

- 1 PNG native dùng lại, 3 mới gồm Torn, B và ảnh thật A. Không lấy PNG Y2K. Không commit reference.
- 26 test đạt trong 29,48 s, gồm toàn bộ 66 instance #75 / 41 consumer, #4 v2, #14, Exposure, #71, Faded, Receipt và Crumpled. Số slot #75 dùng scan tăng 16 → 17, procedural giảm 50 → 49. Đã cập nhật kỳ vọng inventory. Không chạy bộ 77/837.
- Regression so baseline mất 17,08 s. 75 instance #1/#75 kể cả tắt trong 48 graph, hai fixture. 8 slot #1 bật trong 7 preset giữ nguyên. 18 graph kiểm toàn stack trước/sau, chỉ fresh Contour đổi. Bản lưu cũ không đổi. 30 phép kiểm look trên 3 fixture giữ hash, gồm Echo, Pink, Faded, Crumpled, Paper Towel và ba Teal. Kitsch theo snapshot lịch sử #4.
- Build 1,73 s. Chrome offline 8,06 s, web 8,73 s. 17 cặp PNG đã giải mã khớp preview full và khớp giữa hai bản, gồm Add, Reset, đổi Model, chỉnh Mix, Undo, Save/Open và bản lưu cũ. Lượt đầu kiểm OKLab phát hiện khác biệt Node nêu trên. Không có kết luận parity cho #1.
- Chạy lại với bundle riêng trong `.private/capture/{gate149-*,mix142-83,disp130-photo}` và `.private/cap149/freeze.json`. Dữ liệu cục bộ gồm `controls.json`, `gray.json`, `prediction.json`, `union.json`, `regression.json` và PNG web/offline.

```sh
node scripts/capture/measure149.js
node --test --test-concurrency=1 tests/capture{129,134,135,141,142,146,147,148,149}.test.js
npm run build
node tests/mix128-browser.js --cap149
node tests/mix128-browser.js --cap149 --web
```
