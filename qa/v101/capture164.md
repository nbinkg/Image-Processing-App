# CAP164 · Một texture cho bốn slot

[Ledger](ledger164.json) · [Inventory hiện hành](assets164.csv) · [Raster.html](../../Raster.html) · [CI #70 của baseline](https://github.com/nbinkg/Image-Processing-App/actions/runs/52254987792)

Từ `80e297919374019d1d69f10cc0695613b0ca9be0`. Bản sửa local chỉ chuyển bốn slot khi áp preset mới. Hai preset nguyên stack chưa có PNG native cùng trạng thái. Giữ bản lưu cũ và JS mặc định.

## Tài nguyên

Nam xác nhận quyền phân phối trong Raster đối với các tài nguyên đã gặp, gồm 50 slot thuộc 30 SHA ở hàng chờ CAP163. Cột rights trong [assets164.csv](assets164.csv) thay thế trạng thái quyền cũ ở CAP128 và CAP163. Bảng cũ giữ nguyên như bằng chứng tại thời điểm khảo sát. Cột location và status ghi độc lập việc có file, nhận diện và kiểm chứng hành vi. 14 slot chưa rõ danh tính chưa được gán file.

- [JPEG đóng gói](../../app/src/mix/23a2c73bdf10b1d0b0cac948d925bbc5f85577f3724d1b15caf1d63bcde99562.jpg) lấy từ kho CAP128. 4.240 × 3.480, 2.864.765 byte. Cả bốn panel và phản hồi ảnh trong phiên QA đều cho cùng `febfc625-2a4b-45a1-9d79-a74905c4f8a2.jpg`.
- File SHA-256 `23a2c73bdf10b1d0b0cac948d925bbc5f85577f3724d1b15caf1d63bcde99562`. RGBA sau giải mã Node `adf6b3b643969456aa94bcabf4b511f8e0ac54fdc065a6f3254dd9e1dd39fdaf`.
- [Registry](../../app/src/mixStock.js) dùng một key. Trình duyệt chỉ giải mã scan khi worker nhận asset cần dùng. Ba slot Scribble gửi chung một bitmap 59.020.800 byte, nằm trong cache 64 MiB cho một scan. Đây là dung lượng buffer, chưa gồm mip và scratch. Không thay chính sách cache. Preload của bộ kiểm thử Node riêng biệt.
- [Kiểm gói](../../.private/cap164/bundle.json) đếm nội dung nhị phân và base64 của cả 9 stock trong toàn bộ dist và HTML. Mỗi bản có một bản sao mỗi stock. HTML 42.053.839 byte, tăng 3.821.330, riêng JPEG dạng base64 là 3.819.688 byte.

## Đối chứng solo

Không có PNG solo cũ trùng state. Dùng lại chart128 và ảnh chân dung ở hai tỷ lệ khác nhau. Bốn PNG chart mới, sau khi khóa candidate thêm bốn PNG ảnh thật. [Pencil](../../.private/capture/stock164-25/manifest.json) · [Scribble](../../.private/capture/stock164-29/manifest.json). Mỗi ảnh xác nhận bật, tắt, bật lại cùng slot, ba preview ổn định mỗi trạng thái và kiểm receipt tải mới. Mọi slot ở 0:00.0, Normal 100%, không mask, không nhãn Archived. Zoom 1. Vùng đo toàn chiều ngang 480, y trong [0,216) trên chart 320 và [0,500) trên ảnh 640. Ảnh gốc giữ watermark.

Ảnh mở ở 100% theo thứ tự Effect.app, CAP163, CAP164. MAE RGB tính theo mã 8 bit từng kênh chỉ để khoanh sai lệch. PASS thị giác giới hạn ở slot và hai ca đã soi.

|Slot|Mapping đã kiểm|Chart trước → sau|Ảnh thật trước → sau|Kết luận|
|---|---|---:|---:|---|
|Pencil Drawing 25-ui3|#75 v4 Hard Light, Fill, Mix 0,30|[8,4155 → 0,0287](../../.private/cap164/25-ui3-chart.png)|[9,9771 → 0,0150](../../.private/cap164/25-ui3-photo.png)|PASS solo|
|Scribble 29-ui1|#75 v6 Hard Light, Tile, Mix 1|[20,6016 → 0,0212](../../.private/cap164/29-ui1-chart.png)|[19,1699 → 0,0191](../../.private/cap164/29-ui1-photo.png)|PASS solo|
|Scribble 29-ui3|#44 v3 Tile, X, 0,27, curve chéo|[2,1272 → 0,0220](../../.private/cap164/29-ui3-chart.png)|[3,8703 → 0,0372](../../.private/cap164/29-ui3-photo.png)|PASS solo|
|Scribble 29-ui2|#44 v3 Fill, Y, 1,52, curve 0→52,68 và 100→40,18|[3,5080 → 0,0075](../../.private/cap164/29-ui2-chart.png)|[11,5056 → 0,0304](../../.private/cap164/29-ui2-photo.png)|PASS solo|

**Layer Mix.** Vân chì ngang dọc trên trời và áo trở lại thay cho nhiễu vuông. Cả hai dùng rotation 0°, curve RGB chéo, Gray, Key tắt, Matte None. Pencil có hai gate trung tính. Scribble chỉ thay file vẫn sai rõ, MAE chart 21,0187. Source 13,39–98,21%, độ rộng hai đầu 0,50. Texture 72,77–100%, độ rộng dưới 0,4732, trên 0. V6 đã có đáp ứng mềm vượt qua trung điểm High. Với đúng gate, v4 còn 3 pixel lệch hơn 1 mức trên chart, v6 lệch tối đa 1 mức ở cả hai ảnh. Không sửa công thức Hard Light.

**Displacement.** Raster cũ dùng Amount 6 và 3 cùng góc 28° trên Fibres. Readback cho hai trục đơn khác nhau, Map Blur 0, debug tắt. [Shared scanXY](../../app/src/spatial.js) dùng vector X hoặc Y trước phép xoay, mặc định cũ vẫn XY. Filter Tile của v3 giảm MAE chart X từ 1,2517 của sampler chưa lọc xuống 0,0220 khi giữ cùng vector. Chỉ xoay chéo ±45° mà không chuẩn hóa độ dài cho 0,6741 và 1,6560. Giữ Amount gốc trên đúng trục, không chia slider. [Guard](../../app/src/scanPass.js) ngăn nhánh tăng tốc chỉ hỗ trợ XY nhận nhầm trục đơn. Cạnh dọc mũ, gọng kính và chữ trên áo cho thấy hai hướng khác nhau. Không thấy khác biệt đáng kể ở 1:1. Còn outlier cục bộ, max X/Y trên chart 12/44, ảnh thật 6/23. Không gọi pixel-exact.

## Hàng chờ

Còn 60/89 slot bật trong ba họ đang dùng procedural, gồm #75 40/63, #44 9/14 và #65 11/12. Đây là hàng chờ xác minh. Trong 46 slot biết SHA, 34 có byte CAP128 đúng hash thuộc 24 nhóm, 8 thiếu byte local thuộc 4 nhóm, 3 đã cùng JPEG mới nhưng thiếu state ổn định, 1 dùng SHA đã có trong Paper Scan. Không suy engine sai từ một file chưa xác minh.

1. Ưu tiên `d0328a92…` cho Pencil Drawing 25-ui2 và Pastel 30-ui3, 30-ui2. Tách Bubble Type 77-ui3 có frame động. Sau đó `2cab74c8…` cho 17-ui3, 32-ui12, 122-ui11 và `6221f320…` cho 64-ui1, 126-ui3, 126-ui1. Từng cơ chế vẫn cần readback và ảnh.
2. Bubble Type 77-ui4 và Scribble Frames 87-ui3, 87-ui5 giữ HOLD đến khi khóa frame và state. Neon Split 64-ui2 trùng SHA `3734d902…` của black-paper-texture.jpg. Không nhân đôi file hoặc gán vào registry Mix khi chưa có đối chứng và đã hết ngân sách PNG.
3. Cần byte gốc cho `12cd7345…`, `4bde089e…`, `982ad1b7…`, `f1cf6d34…`. Riêng Scribble còn #65 29-ui5 thuộc `4bde089e…`. Chưa kết luận toàn preset. Giữ các HOLD khác từ CAP163.

## Hồi quy

[CI #70](https://github.com/nbinkg/Image-Processing-App/actions/runs/52254987792) SUCCESS trên baseline CAP163, không bao gồm patch local. 16/16 test tập trung, 10/10 Rust và 329/329 Node. [Đối chiếu graph](../../.private/cap164/regression.json) trên 65 graph × 3 fixture, bao gồm 63 Layer Mix, 14 Displacement và 29 Blur/Sharp đang bật, các look bảo vệ và Teal Original. 195/195 graph cũ sau mở lại giữ RGBA. Bốn slot mới chỉ đổi đầu ra fresh của hai preset trên ba fixture. [Worker](runs/ci-cap164/workers.json) so với CAP163 trên OFFSET, ORBITAL, ATLAS3 chỉ có 6/663 kết quả khác như dự kiến. 663/663 cặp preview và PNG khớp.

[Kiểm 221 ID](runs/ci-cap164/renders.json) qua PNG và khôi phục A/B/A. Đã tải 220 project và 220 PNG, một mục motion bị khóa. 76 Add/Reset qua. [Active](runs/ci-cap164/active6.json) và [Options](runs/ci-cap164/options6.json) trùng byte CAP163, giữ nguyên 60 và 24 NODE_DIFFERENCE. Khi phiên ngắt giữa scripts/audit.js, 19 bước trước và 5 lệnh con đã qua được giữ nguyên. Tiếp tục từ lệnh bị ngắt trên cùng source lock và run ID. Hai PNG holdout tạo lại trùng byte bản lưu trước khi ngắt.

Lượt đầu [factory7.js](../../scripts/factory7.js) dừng tại Scribble vì danh sách field nội bộ chỉ có MapBlur cho #44. Bổ sung MapAxis cùng kiểm tra Scan v3, giá trị X hoặc Y và tính nhất quán với graph. [Trace](runs/ci-cap164/trace.json) xác nhận X và Y thuộc đúng UID. Tiếp tục từ factory7.js, không sửa golden hoặc build sau khi khóa.

**Kết quả cuối** — 27/27 lệnh local có kết quả thành công, gồm 32/32 lệnh con của qa:full. [Timing](../../.private/cap164/timing.tsv) cộng khoảng 1.689 giây, trong đó khoảng 1.315 giây cho qa:full tính cả phần chạy trước gián đoạn và lần phát hiện field thiếu. Thời gian phần bị ngắt ước lượng theo mốc ghi log, không tính thời gian tạm dừng. [CORE](runs/ci-cap164/core.json) ghi 221 ID, 894 field, không có field mất phản ứng hoặc bất ổn theo protocol.

[18 PNG tải thật](../../.private/cap164/downloads.json) trong 42,49 giây qua Chrome 159 trên Mac. Mỗi bản web và offline kiểm bốn solo, hai stack và ba lượt graph hỗn hợp. Kiểm MIME, kích thước, preview full, Save/Open, Reset/Undo bốn solo và Add #44/#75. RGBA giải mã khớp giữa hai bản và bốn solo khớp candidate trên ảnh thật. Graph #5 → #44 Y → #44 X → #75 Tile → #6 cho cùng RGBA khi chạy JS, WASM và WebGL2. Chỉ #5 và #6 chạy tăng tốc khi chọn backend tương ứng. #44 và #75 chạy CPU đúng thiết kế. Không đo tốc độ migration hoặc kết luận ảnh native toàn stack.

### Tái lập

- Từ source có JPEG trong app/src/mix, chạy `node --test --test-concurrency=1 tests/capture164.test.js` để kiểm mapping, hash ảnh, trục và graph cũ mà không cần dữ liệu riêng.
- Trên máy QA, thư mục `.private/cap164/head/app/src` là kết quả giải nén `git archive 80e297919374019d1d69f10cc0695613b0ca9be0 app/src` trong thư mục head. Dùng `node scripts/capture/stock164.js` với hai manifest tại chỗ. Lệnh chỉ đọc native. Chạy `node tests/consumers132.js --stock164` để kiểm graph, `node tests/export162.js --stock164` sau build để kiểm tải thật. Board và ảnh nguồn riêng được giữ ngoài Git.
