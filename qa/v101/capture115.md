# CAP115 · Shared Dither v4

**Quyết định** · Bật v4 cho Add, Reset chủ động và 17 slot trong 16 preset mới. Giữ nguyên graph đã lưu, kể cả v3, legacy và thứ tự màu Custom. Giữ Noise v4, Echo và ba đường Teal. Mốc 433edd0, bản local chưa commit. SHA-256 Raster.html `12b0897fd8a01421ef2b6713ca7c2ef36ae488ff551a0c72bf0114992c47d8b4`.

## Nguồn và giới hạn

Chrome QA 159.0.8154.113, Playwright, giao diện Free. Network metadata lạnh/ấm ghi nhận hai thẻ ảnh DOM dither.jpg và dither-orig.jpg. Không thấy yêu cầu mới khi Add, đổi palette, Pattern, sửa màu. Chưa loại trừ dữ liệu có sẵn. Không đọc nội dung bundle, shader hay ảnh hãng. Bảng màu là thông số RGB8 đọc qua từng input. Hai lần đọc trùng 216 giá trị có thứ tự của 12 bảng.

26 PNG solo mới có biên nhận riêng, readback trước và sau, SHA nguồn, PNG và RGBA. Full crop, Normal 100%, một layer bật, không mask. 19 chart 512², 1 chart 256² và 6 [ảnh astronaut của NASA](https://scikit-image.org/docs/stable/api/skimage.data.html#skimage.data.astronaut) 512² từ CAP114. Chỉ đo hàng 0–415 hoặc 0–159, bỏ dải watermark. Seed/frame native không hiển thị. Seed 27 của Raster. PRISM 107×151 cũ chỉ so ngoại hình ở hàng 0–129, hai file cùng hash. Không dùng PRISM để chỉnh. Không có PNG native cùng state cho trọn preset ở lượt này.

## Panel và nguyên nhân

- Add Adaptive 18, Pattern 0, Distance 2, Strength 2, Gamma 1.6, pixelStep 2. Panel cho chọn 2–18 màu, 23 vị trí Pattern, 3 Distance, Strength 0–2 và Gamma 0.5–5 bước 0.1, pixelStep 1–4. Không thấy Invert hoặc mục Custom riêng. Invert, Indexed, Luma và lựa chọn bổ sung vẫn thuộc Raster.
- Adaptive trích lại màu khi đổi count. Elevate, Primaries, Imperial, Galaxy, Ocean, Sepia, Neon, Monochrome, Wildberry, Crystals, Faded và Sunny dùng N màu đầu. Raster v3 nội suy từ vài stop. V4 dùng cùng resolver cho Inspector, preview và export. Panel native giữ cả mảng sau khi sửa một ô Sunny rồi chuyển thanh về Adaptive trong phép thử. Raster đóng băng thành Custom, chọn lại Adaptive chủ động sẽ trích lại màu. Không áp quy tắc thay thế vào các mảng swatch đã lưu. Trong 6 slot tham chiếu paletteId, 5 trùng bảng mới, Hrungy light glow khác 2 màu Ocean, giữ nguyên vì có thể là chỉnh tay.
- Adaptive v4 chia theo kênh có khoảng rộng nhất, ưu tiên G khi hòa. Histogram compact dùng tọa độ bucket để chọn trục, tính màu trung bình bằng giá trị thật. Không tăng giới hạn bộ nhớ. Trên astronaut, cố định swatch native đưa MAE v4 từ 15,56 xuống 13,49. Vẫn khác màu, thứ tự và pha hạt.
- Distance 0 khớp RGB trên chart, 1 phù hợp trọng số 0,299/0,587/0,114 hơn 0,213/0,715/0,072 (320 thay vì 23.282 pixel lệch trên ảnh thật). 2 gần OKLab hiện có. Giữ Gamma nghịch đảo. Offset sau gamma tỉ lệ Strength/10 thay cho Strength/số màu. Không suy ra công thức hãng từ số đo này.
- Bảy Pattern có PNG. 1/5/6 phù hợp Bayer 16/4/8 không cộng nửa bậc. 0 dùng nhiễu có seed. 3 xấp xỉ vân xiên theo tần số đo trên trục x và y. 17 ô xen kẽ. 21 xếp hạng theo khoảng cách hai lưới chấm. Pha, thứ tự điểm đồng hạng và biên độ còn khác. 16 chỉ số còn lại chỉ xác nhận thanh điều khiển. Chưa map sang các option Raster theo tên.
- pixelStep 1/2/3/4 tương ứng 1/2/4/8 px. Chuyển một lần khi đọc slot có bằng chứng. Scale Raster vẫn đo bằng px. Ô chẵn đọc tâm 2×2 trước gamma, cân theo alpha và giữ alpha đích. Gameboy Strength 0 trên astronaut lệch 841 ô nếu lấy một pixel gần tâm, 624 nếu lấy cả ô, 0 nếu lấy 2×2. Có kiểm alpha nội bộ, chưa có PNG native trong suốt. Chưa xác nhận ô lẻ hoặc kích thước không chia hết.

## Ảnh 1:1 và phép đo

Mở `.private/cap115/proof/index.html`. Số dưới là MAE RGB 0–255 trên ROI. Cột v3 dùng cùng tham số quan sát với cách biểu diễn cũ gần nhất, lưu đầy đủ graph trong metrics.json. Đã so 26 buffer trước sửa với renderer HEAD. Với mẫu ngẫu nhiên xem thêm màu trung bình ô 8×8 và sai khác độ lớn cạnh ngang, tránh coi pha hạt là sai màu.

| Ca solo | v3 | v4 | Kết quả |
|---|---:|---:|---|
| Gameboy Camera, chart | 32,81 | 0 | ROI_EXACT cả step 1 và 3 |
| Gameboy Camera, astronaut | 36,51 | 0,025 | 4 ô trong 13.312 khác, vùng đen sạch hơn |
| Crystals, Pattern 21, Gamma 0,6 | 16,21 | 6,49 | Vân chấm trở lại trên nền vàng. Mép chấm và điểm nhỏ trên tóc còn lệch |
| Primaries, 8 màu, astronaut | 51,69 | 19,66 | Trở lại nền hồng và mảng đỏ. Pha hạt khác |
| Adaptive Add, astronaut | 17,10 | 15,56 | Giảm sọc đều, màu ô 8×8 từ 6,35 xuống 4,63. Tóc hơi nâu và mật độ hạt áo khác |
| Adaptive Add, chart | 16,77 | 17,73 | MAE pixel xấu hơn. MAE ô 8×8 từ 7,14 xuống 6,41. Đỏ ngả nâu và cyan phẳng hơn |
| Hai màu, Gamma 0,5, Distance 2 | 43,86 | 13,45 | Ngưỡng gần Receipt hơn. Chỉ đo Dither |
| PRISM cũ | 19,85 | 18,06 | Viền còn răng cưa, số pixel trùng giảm 2.212 xuống 2.008 |

11/26 ROI_EXACT gồm quant-d0, quant-d1, quant-step3, screen-p5, screen-game, grid-step4, grid-game1, small-step3, patterns-p1, patterns-p6 và sampling-neutral. Không có chứng nhận full-frame.

## Hồi quy và chi phí

- 43 test local gồm 42 test lọc và 1 kiểm tra Adaptive 65.536/65.537 màu. Không đổi golden pixel. Kiểm bản cũ bằng đúng tham số gốc. Tất cả 17 slot (16 bật) có contract Add/Reset và reopen. 16 slot có mã Pattern/Distance. Grunge thiếu mã và giữ đường Luma.
- 60/60 phép replay graph HEAD trên 32×24, 37×31 alpha và 48×35 khớp RGBA. Graph mới thay đổi 45/48 ca Dither, Grunge giữ ảnh. Các preset còn lại gồm Faded Copy, Receipt Scans, Receipt, Vintage Poster, Scribble, Gameboy Camera, Hrungy Light Glow, Scribble Frames, Bvel Wave (hai slot), Blue Steel, Bad Signal, PS1, Grunge Dither, Nokia 3310, Digital Gobelen. Không suy ra cải thiện native trọn stack từ số ca đổi ảnh.
- Chrome offline 14 lượt canvas so PNG tải thật, gồm ba stack Gameboy Camera, Faded Copy, Receipt. Receipt dùng cùng Chrome cho chữ. Profile8 thêm 11 PNG gồm Teal Original, Portrait7, edit RGB/HEX, Undo, mở lại và Reset. Ba đường Teal và Echo giữ RGBA. Vite cảnh báo chunk lớn, build thành công.
- Một worker Chrome, ảnh Echo 1536×2048, cùng máy, Add v3 và Add v4, đổi Gamma. Cold một lần, sau warm-up mỗi đường 5 lượt. Đơn vị ms. Cả export reuse và recompute khớp RGBA preview full sau giải mã. Tối ưu tách phép tìm OKLab và lấy mẫu đục giữ nguyên 26 ca và ảnh benchmark so với trước tối ưu.

| Revision | Cold | Draft p50 | Full p50 | Hit p50 | Encode p50 | Render + PNG p50 |
|---|---:|---:|---:|---:|---:|---:|
| v3 | 444,5 | 65,1 | 188,8 | 1,2 | 152,8 | 328,6 |
| v4 | 444,1 | 63,3 | 204,2 | 1,1 | 168,3 | 346,7 |

Full tăng 15,4 ms. Giữ chất lượng xuất. Backlog Noise v4 gồm Size lớn (đặc biệt 3) còn nhẹ và chi phí CPU full. Không đổi Noise. Backlog Dither gồm adaptive ở mảng màu bão hòa, pitch cạnh lẻ, pha 0/3/21, 16 Pattern chưa có PNG và thời gian full.

## Tái lập cục bộ

```sh
npm run build
node scripts/capture/measure115.js
node --test --test-concurrency=1 tests/{v9,semantic104,capture110,noise114,dither115}.test.js
node --test --test-concurrency=1 --test-name-pattern='Dither|Adaptive|[Pp]alette|[Ss]watch|[Gg]amma threshold|dispatch honors|factory cannot|Gameboy|[Rr]eceipt' tests/{v6,v8,v10,v101,fidelity101,operators106}.test.js
node tests/dither115-browser.js
node tests/noise112-perf.js --dither115
```

Dữ liệu riêng cần cho replay và benchmark. Manifest trong `.private/capture/dither115-*/`. Với Chrome QA đang mở, `node scripts/capture/network.js --dither` đọc metadata, `node scripts/capture/study115.js quant run` chỉ thu ca còn thiếu. Các nhóm khác gồm screen, photo, grid, small, field, patterns, sampling. Ảnh thật yêu cầu astro114.png đúng SHA. Thư mục `.private/cap115/` có network-cold/warm, count.json, consumers.json, perf.json, final-ui.log, offline8.json và proof/metrics.json. Không đẩy dữ liệu riêng lên Git.
