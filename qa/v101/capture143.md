# CAP143 · Faded Copy và Dither #30

**PASS thị giác trên ảnh đã đo. Giữ #30 v5.** Từ `6ae4db7`, chỉ bổ sung QA. Không đổi engine, asset, graph hay preset. Kết luận giới hạn ở ảnh đục này, setting mặc định và ROI dưới đây. Không có ca native nào khớp từng byte.

[PNG full 1:1, Effect.app bên trái và web bên phải](../../.private/cap143/web-pair.png) · [Offline](../../.private/cap143/offline-pair.png) · [Bốn đối chứng](../../.private/cap143/compare.png) · [Ledger](ledger143.json) · [Manifest](../../.private/capture/faded143/manifest.json)

## Đối chứng

Ba PNG mới từ cùng một lần mở preset trên ảnh CAP142 `ec81737e…` 480×640. Bốn PNG solo CAP142 đã kiểm receipt nhưng không trùng prefix. Dùng lại 4 PNG Dither CAP115/117 làm đối chứng độc lập. Không tính ảnh preview vào số PNG. Cả ba readback trước/sau tải ổn định và hash preview trùng đúng prefix CAP142. Frame và seed native UNKNOWN. Không dùng P3 hoặc screenshot để chấm.

Graph đi từ Gaussian 11-ui4 → Tile 11-ui3 → Dither 11-ui2 → Fill 11-ui1. Xác minh cả panel, thứ tự, stock SHA và wrapper với CAP142. Dither `se32d58c67d11` Normal 100%, không mask, Crystals 18 khớp HEX và thứ tự, Pattern 21, Distance 1, Strength 2, Gamma 0,6, Step 1. Clustered print và Perceptual là tên của Raster. Native trả chỉ số. Không suy thuật toán từ tên.

Đo trên 480×500 pixel phía trên watermark, giữ cả ảnh 480×640 khi render, không resize. Bước 1 lấy đúng pixel tại chỗ, palette cố định, không đọc histogram. Watermark ở phần bị loại không thể ảnh hưởng ROI qua phép #30 này. Kiểm alpha và RGB từ PNG đã giải mã. Buffer và PNG tải thật bằng nhau từng byte RGBA nội bộ.

| Trạng thái | Số pixel lệch | RGB MAE | Max | 1:1 |
|---|---:|---:|---:|---|
| Gaussian + Tile | 75.922 | 0,157085 | 4 | PASS |
| Thêm Dither trên prefix Raster | 1.112 | 0,196075 | 136 | PASS |
| Dither Raster nhận PNG trước Dither của hãng | 192 | 0,031960 | 125 | PASS |
| Full có Fill | 5.067 | 0,190207 | 129 | PASS |

Khi soi ảnh full, vân ở vành mũ, biên kính, gò má và chữ áo có cùng kích cỡ và mật độ nhìn thấy. Còn các chấm lẻ đổi màu. 3.955 điểm của ảnh cuối chỉ lệch 1 mức, tập 1.112 điểm lệch trên 1 trùng đúng tọa độ khác sau #30.

## Nguyên nhân và giới hạn

Sai số nhỏ có sẵn ở đầu vào #30. Ở (264,102), Raster nhận (172,152,140), native prefix là (173,152,140). Raster chọn #555173 rồi đổi thành #cb9045 đúng với native khi thay đầu vào. Việc thay đúng PNG sửa 965/1.112 điểm, gồm 779 điểm đầu vào chỉ lệch tối đa 1 mức, 178 lệch 2 và 8 lệch 3. Còn 147 điểm cũ và phát sinh 45. Trong 147 điểm có 99 điểm đã cùng RGB từ đầu. Không quy toàn bộ sai số cho prefix. Chưa có PNG riêng Gaussian trên cùng state để quy sai số đầu vào về một operator cụ thể.

Kiểm một giả thuyết về biên chọn màu. Cả 192 màu native khác đều đứng thứ hai theo khoảng cách của Raster. Khoảng cách L∞ tới mặt phẳng phân chia hai swatch sau gamma và ngưỡng có trung vị 0,020 mức RGB, p95 0,082 và tối đa 0,384. Điều này giải thích tính nhạy, chưa xác định cách làm tròn native. Không có căn cứ đổi bảng màu, pitch, thứ tự hay công thức.

Không suy rộng sang chart. Trên CAP117 quant Strength 0, cả 119 điểm khác nằm trong nửa mức. Ở Strength 2 chỉ 204/943 điểm nằm trong khoảng đó. CAP115 field có 397/533, CAP117 blind có 266/266. **HOLD** với phần dư trên chart màu bão hòa khi bật pattern. Cần tách riêng đầu vào gần giới hạn kênh với cùng pha, chưa có bằng chứng đủ để chọn candidate. Không promote và không mở wave khác.

## Kiểm tra

- 18 test scoped đạt. [Regression](../../.private/cap143/regression.json) đối chiếu đúng 3 fixture CAP142 trên 10 graph mở lại, 30/30 giữ RGBA. Có Echo, Pink, Crumpled, Paper Towel, ba Teal, Kitsch, Static Grain và Faded. Không chạy union toàn bộ do không sửa #30.
- 20 cặp PNG tải thật [web](../../.private/cap143/web.json) và [offline](../../.private/cap143/offline.json) khớp nhau và canvas full. Có Add, Reset, Undo, mở lại, 5 slot named, Sunny 8→7→8 và Custom. Lượt đầu test Sunny thất bại vì ảnh người không dùng swatch thứ hai. Xác minh thay swatch đổi 0 byte trên ảnh đó và 108.996 byte trên chart CAP136. Giữ assertion, dùng chart cho regression palette.
- Capture hai prefix 8,536 s và full 6,915 s, không tính thời gian mở editor. Replay cuối 1,997 s, 10 graph 1,928 s, build 1,561 s, offline 9,414 s và web 9,902 s. Raster.html giữ nguyên SHA CAP142. Bước kế tiếp độc lập theo yêu cầu là VHS #28.

Chạy từ root khi có kho local CAP142/143 và CAP115/117. Lần replay đầu chuẩn bị dữ liệu cho Chrome, lần sau kiểm PNG tải thực.

```sh
node scripts/capture/measure143.js
node --test --test-concurrency=1 tests/capture{116,117,136,141,142}.test.js
npm run build
node tests/mix128-browser.js --faded143
node tests/mix128-browser.js --faded143 --web
node scripts/capture/measure143.js
```
