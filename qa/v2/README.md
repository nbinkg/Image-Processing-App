# Raster 2 · Kiểm chứng ảnh tĩnh

[Tra 219 ID](index.html) · [Control](controls.csv) · [Từng instance theo chiều render](stacks.csv) · [Thông tin đầy đủ](inventory.json) · [So PNG tải xuống](downloads.json)

## Cách đọc

| UX | Control | Recipe | Output |
| --- | --- | --- | --- |
| [Chrome desktop và khung mobile](editor.log) · [Offline](editor-offline.log) | [Probe A/B và các option](controls.json) · [Test cơ chế](unit.log) | [CSV](stacks.csv) · [Test ràng buộc thứ tự](../../tests/order.test.js) | [Chart và poster cũ](renders.json) · [Worker với ảnh mới](workers.json) · [4K](bench.json) |
| Chọn đúng đối tượng, chỉnh, lưu, mở lại, hủy và xuất | Có phản ứng trong ngữ cảnh ghi lại. Chưa biết đủ panel và default hãng | Thứ tự, instance, giá trị, mask, blend và opacity của Raster được lưu riêng | Chỉ hai PNG hãng có thể đối chiếu ngoại hình, cùng chart. Chưa có ca xác nhận khớp pixel với hãng |

Tất cả look là **xấp xỉ, chưa xác minh**. Tệp [inventory.csv](inventory.csv) ghi nguồn và yêu cầu còn thiếu theo ID. Trong chi tiết JSON, sourceFields là ghi nhận từ bảng nguồn. Spec, probe, recipe là thiết kế và kiểm thử Raster. Thông tin Echo được người dùng bổ sung. Các cột native trong controls.csv mô tả bằng chứng theo module. Không suy ra hãng có cùng 579 control. RasterOrder là thứ tự khai báo trong Inspector trước điều kiện ẩn. Giá trị Add tách khỏi RasterValues trong từng preset. Chuỗi rỗng ở giới hạn không áp dụng cho widget dạng chữ, checkbox, màu hoặc menu. Với Stops, vị trí 0–1, midpoint 0,01–0,99, nhập bước 0,01, kéo liên tục, tối đa 64 stop. Curves tối đa 32 điểm, X tăng dần.

- Gói có 77 dòng mô tả control. Thiếu log thử theo ID kèm giá trị đọc lại A/B, ROI, seed, pha và ảnh lặp để kiểm phân bố 66/2/3/5/1. Chưa đủ bằng chứng cho thứ tự widget, giới hạn, bước, mode và default khi Add của hãng. Cần quay từng panel sau Add, từng mode, hai đầu slider và ảnh xuất với một biến thay đổi.
- 141 Explore có 16 A, 43 B, 72 C, 9 D và 1 E. Pinkish Off-White là footer riêng. Các test so 16 chuỗi A và footer, kiểm ràng buộc bộ phận ở B. Với Strobe chỉ xác nhận thành phần Levels. Không coi danh sách C là thứ tự đã biết. Hai stack có biên bản trong gói là Shift và Abstract Comics. Thiếu bốn biên bản còn lại. Không cộng thêm preset.
- Khóa ban đầu [initial-lock.json](initial-lock.json) trước poster dọc mới OFFSET. Lần kiểm option tìm ra bản ghi Scan trùng do dùng chung mảng trong Displacement và Texture Blur. Chỉ tách mảng option, [khóa lại](lock.json) và chạy lại. Hash renderer xử lý pixel và hash recipe giữ nguyên. Không tinh chỉnh trên poster. Poster 384 × 512 của gói đã qua QA v1, chỉ dùng kiểm hồi quy. OFFSET 288 × 432 và ORBITAL 240 × 96 có chữ, nét mảnh và alpha được tạo bằng [fixtures.js](../../scripts/fixtures.js). Dùng các tệp PNG trong samples để lặp lại, tránh thay đổi raster hóa font giữa máy.
- [Probe](controls.json) dùng chart lấy mẫu thưa, khối tổng hợp cho Blob Tracker và scan thử. Với mỗi control thay một giá trị trong ngữ cảnh có tác dụng. Scan được đo cùng thao tác chuyển sang nguồn Scan. Có 579/579 phản ứng lặp ổn định trong Raster, 192 lựa chọn menu gồm cả lựa chọn gốc. Không bao quát mọi tổ hợp. Seed của Grid Split Mapped bị khóa. Kiểm riêng đường kính mực qua diện tích, pitch, độ dịch UV và bề rộng biên, sort trong đoạn, mốc tông, mask, alpha và phiên bản cũ.
- [Audit](audit.log) kiểm 219 ID × 2 nguồn bằng Node, khôi phục graph, rồi 219 ID × 2 nguồn mới bằng Worker Chrome. Chênh 0 byte ở đường PNG sau giải mã so buffer tương ứng. Pixel Sort mặc định không đổi trên poster cũ, còn trên chart có đổi. Halation, Bloom và Star Glow mặc định không đổi logo ORBITAL. Frame Drop bypass mọi ảnh. Motion Trails chỉ mô phỏng ảnh trước bằng bản sao dịch chuyển. Các trạng thái cố định không có diễn biến theo thời gian.
- [UI](browser.log) và [HTML offline](offline.log) kiểm PNG 720 × 1200 so từng byte với buffer sau crop, A→B→A, save/reopen và relink. Alpha biến thiên có thể làm tròn khi đọc canvas đã premultiply. Kiểm RGBA chuẩn dùng buffer thẳng trước canvas. Test logo thay RGB ẩn, viền trên đen và trắng, giấy đục và giữ alpha, cùng phép thử dấu 4 × 4 dịch 2 px (15,7608 px² mực ở cả hai vị trí). JPEG chỉ kiểm giải mã và matte.
- [Build sạch](clean.log) dùng đầu vào app, scripts, package.json và lockfile, cài npm ci, npm run build và cmp Raster.html. Không sao chép node_modules, dist, QA, research hoặc HTML cũ. Không phát hành.

## Cặp ảnh tải xuống trên chart

[Đo giữa chặng](checkpoint.json) · [Đo file tải Chrome](downloads.json) · [Cách đo](../../scripts/measure.js). Ghép theo preset ID trong manifest, kiểm SHA-256 đầu vào và PNG gốc, kiểm kích thước ảnh thật, không sửa tệp. Loại hình chữ nhật x từ 148 đến trước 365, y từ 463 đến trước 489. Còn 256.502 pixel. Không gán seed hoặc thời điểm snapshot cho hai bản xuất. Hai ảnh hãng đục hoàn toàn. Chỉ dùng đối chiếu ngoại hình.

| Cơ chế | Effect.app | Raster v2 | Khác biệt nhìn thấy |
| --- | ---: | ---: | --- |
| Shift · pixel chênh kênh > 32 | 131.534 | 130.510 | Raster v1 là 141.598. Mảng đỏ dưới trái sáng và hồng hơn. Xanh lá vẫn mạnh. |
| Shift · pixel mọi kênh < 64 | 48.806 | 50.549 | V1 là 48.951. Số vùng tối tăng, trung bình RGB toàn chart cũng cao hơn, 116,82 so với 101,64. |
| Shift · trung vị biên, px | 2 | 2 | Bốn vùng mốc sáng lệch tối đa 0,90 px theo X và 1,20 px theo Y. Hình cắt, phản chiếu và ký tự lặp ở các ô khác còn khác. |
| Shift · khoảng đỉnh xanh lá trên một đường, px | 3,67 | 3,24 | Đây là chỉ báo tại một lát cắt. Hạt đều và rõ hơn. Độ lệch chuẩn kênh xanh ở vùng phẳng 9,91 so với 4,61. |
| Abstract Comics · pixel mọi kênh < 64 | 43.622 | 45.047 | Dư 1.425 pixel, +3,27% tương đối. Raster v1 dư 6.938, +15,90%. |
| Abstract Comics · trung vị biên, px | 4 | 4 | Mốc tối lệch tối đa 1,58 px theo X và 1,13 px theo Y ở ba cửa sổ. Chữ L dày, có răng cưa. |
| Abstract Comics · đoạn tối theo hàng | 2.894 | 3.153 | Còn nét thừa ngang và mảnh chữ lặp trong ô, nhất là nửa dưới. |
| Abstract Comics · độ lệch chuẩn xanh lá vùng giấy | 3,77 | 3,80 | Biên độ gần nhau. Vân giấy Raster mịn hơn, thiếu dải sợi chéo của mẫu. |

Grid Mapped dùng hệ số dịch cố định theo ô, không tái tạo bộ sinh số hãng. Shift dùng 178 ô theo cạnh ngắn và phối mực riêng. Số 278 trong snapshot hãng không chứng minh dùng cùng đơn vị. Abstract Comics dùng contour và hai bán kính riêng do Raster chọn. Cần PNG cùng crop trên poster, logo alpha, ramp và chart với log của từng lần xuất gồm phiên bản, seed, pha, layer tắt, mask, blend, opacity và thông số. Không dùng lại hai PNG chart để suy chất lượng 140 preset còn lại.

## Giới hạn khi dùng

Color Grading dùng 5 trọng số theo sáng với swatch RGB, EV, bão hòa, pivot và falloff. Không có 5 wheel OKLab nguyên mẫu. Vùng ngoài dùng Zone Mix. Hue Curves có HSV và OKLab riêng. Các palette, stock film, giấy, sprite và scan mặc định là thiết kế độc lập. Chưa đủ các mẫu MacPaint, bộ giải mã Apple II, điều khiển in/giấy, adaptive merge Grid Split, vật liệu Emboss, quang học DOF, sprite tùy chỉnh Scatter và mọi lựa chọn tracking. Gaussian dùng ba lượt box, JPEG Glitch mô phỏng khối. Có thể lệch da, cháy sáng, nét chữ, bóng, cạnh kính, vị trí hạt và vân. Không lấy LUT, shader hoặc texture của hãng.

Shift trên Fluxform UHD 3840 × 2160 trong Chrome headless cho nháp 960 × 540 sau 284 ms và render đầy đủ sau 2.781 ms trong lần đo. PNG tải xuống và canvas đầy đủ đục có cùng SHA-256 RGBA. Đây là một lần thay Stroke, không phải cam kết FPS. Nháp lấy mẫu thưa và co tham số px nên hạt, biên và chấm nhỏ có thể thay đổi khi thả. Chưa kiểm Safari, cảm ứng thật hay thiết bị RAM thấp. Benchmark Node 4K có đỉnh RSS tích lũy gần 1 GiB. ZIP batch được tạo trong RAM, nên chia nhóm khi dùng nhiều ảnh lớn.

## Bản HTML và ảnh tải xuống

[Bảng bốn cột theo ID](matrix.csv) · [Kết quả menu](catalog.json) · [Log](catalog.log) · [Sáu PNG](artwork.log)

`node tests/catalog.js` mở HTML offline, nhập ORBITAL, xóa stack trước mỗi chọn, kiểm 218 JSON project và 218 PNG tại ranh giới tải. So từng instance với khai báo, kiểm UID duy nhất, so hash RGBA giải mã với preview Worker. Frame Drop bị khóa. Chrome không trả đủ sự kiện khi thử hàng trăm lần tải liên tục, nên phần này thu Blob tại anchor tải trong trình duyệt thử, không ghi hàng trăm tệp qua trình tải. Chạy `node scripts/report.js` sau đó để cập nhật matrix.csv. Các phép đo chart và 4K dùng tệp tải thật.

`node tests/artwork.js` kiểm riêng sáu file tải thật từ HTML offline, bao gồm mở project Echo và nạp preset Abstract Comics trong samples. Không có PNG hãng cho hai nguồn này. Trên OFFSET, Shift cắt và lặp chữ ở hàng trên. Abstract Comics làm mất phần lớn đường quỹ đạo mảnh, một số nét chữ nhỏ dính lại. Echo tạo vùng sáng hồng ở tâm và để tiêu đề khá rõ.

| Nguồn | Shift | Abstract Comics | Echo |
| --- | --- | --- | --- |
| [OFFSET](../../samples/offset.png) | [PNG](offset-1.png) | [PNG](offset-5.png) | [PNG](offset-6.png) |
| [ORBITAL](../../samples/orbital.png) | [PNG](orbital-1.png) | [PNG](orbital-5.png) | [PNG](orbital-6.png) |
