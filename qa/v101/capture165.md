# CAP165 · Pencil Drawing và Pastel

[Ledger](ledger165.json) · [89 slot](assets165.csv) · [Bản HTML](../../Raster.html) · [CI #71 của baseline](https://github.com/nbinkg/Image-Processing-App/actions/runs/52262881205)

Bản làm việc local từ `c0b2b1e24b8cf21b959c18cc143824d5dcfe4bd0`. Ba slot #75 trước đây cùng dựng Scratches theo seed 8028. Cả ba panel live đều dùng JPEG thật với ngưỡng trộn riêng. Chuyển đúng ba slot cho lần áp preset mới. Giữ kernel, renderer mặc định, graph đã lưu và các slot khác.

## Đối chứng 1:1

Mở link local ở 100%. Ba cột lần lượt là Effect.app, CAP164 và CAP165. Ảnh native, manifest và bảng ảnh nằm ngoài Git. Chart128 480×320 dùng 216 dòng đầu, ảnh chân dung độc lập 480×640 dùng 500 dòng đầu. Cắt vùng watermark khỏi phép đo. Số liệu là MAE RGB theo mã 8 bit trên vùng đó. PASS thị giác chỉ áp dụng cho các trạng thái đã soi.

| Slot | Fit, blend, Mix | Chart trước → sau | Ảnh thật trước → sau | Kết luận |
|---|---|---|---|---|
| Pencil Drawing 25-ui2 | Fill, Screen, 1 | [11,6286 → 0,0877](../../.private/cap165/25-ui2-chart.png) | [13,0232 → 0,1526](../../.private/cap165/25-ui2-photo.png) | PASS solo v4 |
| Pastel 30-ui3 | Fill, Overlay, 0,52 | [6,5142 → 0,0021](../../.private/cap165/30-ui3-chart.png) | [5,2842 → 0,0126](../../.private/cap165/30-ui3-photo.png) | PASS solo v6 |
| Pastel 30-ui2 | Tile, Hard Light, 0,79 | [12,7246 → 0,0198](../../.private/cap165/30-ui2-chart.png) | [14,5858 → 0,0220](../../.private/cap165/30-ui2-photo.png) | PASS solo v6 |
| Pencil Drawing nguyên stack | Curves → Hard Light → Screen → Risograph | [10,8079 → 7,2963](../../.private/cap165/25-full-chart.png) | [12,4645 → 6,2290](../../.private/cap165/25-full-photo.png) | HOLD, mực vàng đậm hơn |

8 PNG mới gồm 3 chart solo, 3 ảnh thật solo, 2 nguyên stack. Đọc lại hai PNG CAP164 của 25-ui3 để kiểm hồi quy trên đúng hai nguồn, cùng panel và asset. Không thay thế các PNG mới bằng ảnh preview. [Receipt Pencil](../../.private/capture/stock165-25/manifest.json) · [Receipt Pastel](../../.private/capture/stock165-30/manifest.json). Xác minh bật/tắt/bật và hash preview khôi phục, playhead 0:00.0, đủ kích thước, SHA nguồn, PNG và RGBA. Trạng thái thử khóa trước ảnh thật theo [freeze](../../.private/cap165/freeze.sha). Thời gian giữa lúc bắt đầu lượt xuất đầu và cuối là 269,56 giây.

Các slot đều Zoom 1, xoay 0°, Normal 100%, không mask, RGB chéo, Blend If Gray, Key tắt, Matte None. 25-ui2 có ngưỡng thấp texture 0,7188 với độ rộng 0,44645. 30-ui3 có ngưỡng cao source 0,7902 rộng 0,5, ngưỡng texture độc lập. 30-ui2 có ngưỡng cao source 0,875 và ngưỡng thấp texture 0,5804, cùng rộng 0,5. v4 cắt sớm ở vùng chuyển tiếp sáng của hai slot Pastel, làm 2.402 và 680 pixel trên chart lệch hơn 1 mã. v6 giữ phần chuyển tiếp đó, hai số đều về 0. Ở Pencil, v4 và v6 cùng kết quả đo, giữ v4. Ảnh thật còn 11 pixel lệch hơn 5 mã ở 25-ui2. Vị trí vân trên kính, vành mũ và áo khớp khi soi, không tuyên bố trùng byte.

## Phần còn lệch

[Chuỗi chart](../../.private/cap165/25-full-chart-prefixes.png) · [Chuỗi ảnh thật](../../.private/cap165/25-full-photo-prefixes.png). Từ trên xuống là nguồn, Curves, 25-ui3, 25-ui2, 25-ui1. Cột trái là preview trình duyệt, bên phải là Raster. Chỉ dùng để khoanh vùng vì ngay ảnh gốc đã có khác biệt hiển thị. Bước đầu thấy rõ ám vàng là #58 với Metallic Gold và Black Simulated. Trên ảnh thật, trước #58 chênh trung bình R−B ở preview và Raster lần lượt là 5,77 và 6,79. PNG cuối cho 21,88 và 30,66. Nhìn kỹ ở mặt, mũ và vùng mực nâu trên chart. Chưa có PNG ngay trước #58 để quy cho một công thức cụ thể. Không biết seed nội bộ.

Điểm đỏ Curves đọc qua CSS ra 34,82, graph lưu 34,83. Thử riêng sai khác làm tròn này trên graph local chỉ làm kết quả cuối đổi MAE 0,0147 trên chart và 0,0200 trên ảnh thật. Không sửa knot hay màu mực. Pastel full HOLD vì chưa biết file #65 30-ui4. Bubble Type 77-ui3 giữ HOLD frame.

## Asset và hàng chờ

- [JPEG CAP128](../../app/src/mix/d0328a92cba2820c79ec091e91068a8123f28020e4b3b477984dc9e1432fa4e0.jpg) được Nam cho phép phân phối, 1920×1420, 623.647 byte. SHA-256 `d0328a92cba2820c79ec091e91068a8123f28020e4b3b477984dc9e1432fa4e0`, RGBA Node `53ba3db0256c2a54c53b3d9c7c3812e57cdfc541b17f9909705e519c917d39fa`.
- [Probe worker Chrome](../../.private/cap165/lazy.json) chỉ bật hai #75 của Pencil. Hai lần giải mã, 69.926.400 byte RGBA giữ trong cache, 667 ms lần đầu, 2 ms khi nóng, 44–45 ms khi đổi Mix. Sang hai #75 của Pastel còn 10.905.600 byte, số lần giải mã vẫn là hai. Xóa lớp về 0 byte. Đây là cache scan riêng trên chart, không phải tổng RAM.
- [Readback](../../.private/cap165/live.json) xác nhận cùng SHA `2cab74c81610de2b24eab7c811db3d225a424e558c22a27a82d41afd85ff3082`, 4240×3096, 4.108.366 byte, RGBA Node `b617b0500da6ecffa29d450e801f84d2849f310e97b43139974afed9cc127b5e`. Cyanotype 17-ui3 Tile Overlay 0,86. Old Painting 32-ui12 Tile Multiply 0,42. Bronze Vessel 122-ui11 Fill Multiply 0,42, đọc khi solo do preview cả stack không ổn định. Chờ kiểm chart và ảnh thật từng cơ chế trước khi đóng gói. Không có PNG mới ở nhóm này.
- Trong 89 slot bật có 32 slot dùng stock. Còn 37/63 Layer Mix, 9/14 Displacement và 11/12 Texture Blur dùng thay thế. Con số này mô tả dependency, chưa đánh giá đúng sai từng ảnh.

## Hồi quy và build

- [CI #71](https://github.com/nbinkg/Image-Processing-App/actions/runs/52262881205) SUCCESS đúng SHA baseline. CAP165 là patch local. [Lượt tích hợp](../../.private/cap165/timing.tsv) 27/27 lệnh, 1.580,07 giây cộng thời gian lệnh. Rust 10, Node 330, không skip. Trong đó `qa:full` 32/32, 1.197,39 giây. [CORE](runs/ci-cap165/core.json) 894 field, không có mục mất phản ứng hoặc bất ổn.
- [Consumer](../../.private/cap165/regression.json) từ `node tests/consumers132.js --stock165` so mã nguồn lưu từ HEAD qua git archive. 65 graph × 3 fixture, 195 lần mở graph cũ khớp RGBA. Graph mới chỉ đổi Pencil Drawing và Pastel. [Worker](runs/ci-cap165/workers.json) so với CAP164 trên ba nguồn, mỗi nguồn 221 trường hợp, cũng chỉ hai preset này thay đổi. Echo, Gameboy, Faded, Pink, Crumpled, Paper Towel, Scribble và ba đường Teal được giữ.
- [Tải thật](../../.private/cap165/downloads.json) từ `node tests/export162.js --stock165` mất 34,28 giây, 9 cặp web/offline 480×640. Add, Reset, Undo, Save/Open đã kiểm. 18/18 PNG trùng preview sau giải mã. Mỗi cặp cùng hash RGBA. Bốn solo và full Pencil còn khớp buffer đã dùng đối chiếu native. Ba chain #5 → 3 × #75 → #6 cho cùng RGBA. Hai đầu lần lượt chạy CPU, WASM, WebGL2. Cả ba slot #75 luôn chạy CPU. Không có kết luận GPU tăng tốc #75.
- [Kiểm bundle](../../.private/cap165/bundle.json) xác nhận cả 10 texture trong registry, mỗi file xuất hiện đúng một lần mỗi gói. HTML 42.886.388 byte, tăng 832.549 byte. SHA-256 `b945cd4a3ad2d4d44aa546598b4be0da21d6a47d0b9138571f3c59eb260f59ed`. Web 40.997.654 byte. [Source lock](lock.json) chỉ đổi hash mixStock, recipes và thời điểm khóa. Các PNG native vẫn nằm ngoài gói.
