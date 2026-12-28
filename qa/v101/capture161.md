# CAP161 · Màu và texture

Baseline `e24bd57cd77da0ad12ffc2ca65dedfb870d13394` · [CI #67 thành công trên baseline](https://github.com/nbinkg/Image-Processing-App/actions/runs/52216705616) · [Ledger và SHA](ledger161.json) · [Raster.html](../../Raster.html).

**Đưa vào app một thay đổi ở Layer Mix #75.** Màu của #0, #1 và #9 vẫn theo CAP160. Các phép tính màu bên dưới là thử nghiệm offline. Không có preset toàn stack nào được nâng trạng thái native.

| Ca độc lập | Nghiệm thu ở 100% | Quan sát quyết định |
|---|---|---|
| #0 Color Grading | HOLD | Vùng màu trong gamut của Heatwave và Fight Club vẫn sai. Đổi cách nén gamut không giải quyết được. |
| #9 Temperature | PASS thị giác cho dự báo ảnh thật tại 6153/6878 K, Gamma 2,35. HOLD cho slider | Dự báo giữ bóng dưới mũ và màu da. Chưa có quy luật cho cặp Kelvin khác. |
| #1 Hue Curves OKLab | NEAR ở chroma vừa. FAIL đỏ bão hòa và Torn Photo. HOLD | Hue và độ bão hòa phản ứng quanh trục đỏ. Đỏ thuần vẫn sai từ 25 đến 53 mức. |
| #75 Smudged Scan 61-ui1 | PASS_NATIVE_VISUAL trên chart và ảnh thật. Đã dùng v7 cho graph mới đủ điều kiện | Cả kết cấu giấy, viền và độ phủ trên mũ, da, chữ áo đều khớp khi soi 1:1. Hai Motion Blur kèm mask đã tắt. |

Một phiên Chrome QA. Đã đọc lại **12 PNG cũ**, tải **6 PNG mới** trong ngân sách 7. Mỗi lượt mới có một receipt COMPLETE, trạng thái trước và sau tải, SHA input, file, RGBA và đối chiếu vùng hợp lệ. Đường dẫn trong ledger dùng thư mục riêng `.private/capture/<batch>/`. Không ghi ảnh native vào Git. Chart 480×320 đo toàn chiều rộng ở y < 216. Ảnh 480×640 đo y < 500. Crop toàn ảnh, wrapper Normal 100%, layer đo không có mask. Frame/seed không đọc được giữ UNKNOWN. Torn ghi 0:00.3. Các phép so ở đây dùng PNG giải mã, không dùng ảnh chụp preview. MAE là sai số tuyệt đối RGB trên thang 0–255. Các bảng ảnh bên dưới giữ nguyên pixel ở độ phóng đại 100%.

## #75 · Vì sao chỉ thay stock chưa đủ

[Bảng 1:1 native / graph cũ / v7](../../.private/cap161/smudged.png) · [Phân rã 5 cột](../../.private/cap161/smudged-full.png) · [Đối chứng](../../scripts/capture/smudged161.js).

| Input | Scratches v2 | Đúng JPEG v6 | Thêm gate | Thêm curve trước gate, v7 | Max v7 |
|---|---:|---:|---:|---:|---:|
| Chart 155 | 18,620 | 6,460 | 6,342 | 0,190 | 1 |
| Ảnh độc lập | 18,656 | 6,334 | 6,352 | 0,262 | 2 |

- Đúng slot `s9a1bf33b0ea6` dùng JPEG SHA-256 `45d1343de7d0945063a1e56336fd4b96d5a181968b3132ebb06d063b2c75f91c`, 1920×1304, 1.157.237 byte. Đã có trong registry. Không thêm file. Sau khi bật/tắt/bật, ba preview mỗi trạng thái bằng nhau và A phục hồi đúng. Chart `53c7c4f768 → 82fb6a0150 → 53c7c4f768`, ảnh `df7d964ff7 → 1b922ea545 → df7d964ff7`.
- Screen, Stretch, Zoom 1,23, xoay 0°, Mix 1, Key tắt, Matte None, Gray. This Layer toàn dải. Underlying high ở x 78,30%, y 1,92% trên panel. Ánh xạ tương ứng trong Raster là High 0,783, Shoulder 0,4904, UnderShoulder 0. Độ mềm là mô hình xấp xỉ từ vị trí tay nắm. RGB theo chiều y tăng lên có các điểm (0,0), (27,1 / 42,06), (60,28 / 53,27), (100,100).
- V6 giữ đúng hình học nhưng đọc curve trên Mix. Với Mix 1 và điểm cuối 100, các điểm giữa không làm đổi mức trộn. V7 kết hợp lấy mẫu Stretch v6 và LUT RGB v5 trên texel trước Blend If. Chỉ thay file còn sai tối đa 198 mức trên chart. Thêm gate giảm cực đại xuống 38. Thêm curve giảm tiếp xuống 1. Dự báo cả chart và ảnh đã khóa trước lượt tải đầu tiên. Graph tích hợp trả đúng hai hash dự báo.
- [Registry](../../app/src/mixStock.js) chọn v7 cho stock đã biết, Stretch có Zoom khác 1, Screen và curve không đồng nhất. [Graph](../../app/src/graph.js) giữ marker cũ khi mở file và giữ stock khi Reset. Các graph v6 có chỉnh curve trước đây vẫn giữ ngữ nghĩa cũ. Add trống vẫn v2. Tile, custom scan và Receipt Scans 12-ui10 không đổi. Zoom 1,92/1,46 của Receipt Scans còn thiếu cùng state Tile/Blend If để đối chứng. Không suy ra toàn bộ dải Zoom hay cả preset Smudged đã khớp.

## #0 · Tách sai màu khỏi nén gamut

[Ảnh 1:1](../../.private/cap161/grade.png) · [Phép thử](../../scripts/capture/color161.js). Thứ tự cột là native, hiện hành, vector raw, khóa L và một phương án cho phép đổi L. Hàng theo bảng. Đã so lại các hash CAP140 của native, hiện hành, v2 và đường raw. Không đổi EV, Strength, pivot hoặc các vùng màu. Hai phép chiếu chỉ tác động khi RGB tuyến tính vượt miền hiển thị.

| Ca | Hiện hành | Raw | Cố định L | Thử nghiệm | Trong / ngoài gamut của raw, bản thử |
|---|---:|---:|---:|---:|---:|
| Global 175°, r 0,5 | 14,25 | 5,61 | 2,73 | 1,79 | 0,50 / 2,55 |
| Global 175°, r 1 | 13,10 | 9,04 | 4,31 | 2,38 | 0,42 / 2,77 |
| Fight Club | 12,79 | 13,38 | 11,94 | 12,29 | 11,97 / 12,64 |
| Heatwave Sat 1,1 | 25,85 | 25,34 | 25,10 | 21,55 | 38,00 / 20,39 |
| Heatwave Sat 0 | 44,01 | 1,27 | 1,27 | 1,27 | 1,32 / 0,21 |
| Sat 0 ảnh thật | 47,89 | 1,46 | 1,46 | 1,46 | 1,66 / 0,17 |

Dùng vector Global độ dài 0,15 × bán kính. Đối chứng âm giữ L và giảm chroma ở cùng hue. Phương án duy nhất khác tìm điểm cùng hue trong sRGB có bình phương khoảng cách L,C nhỏ nhất, không có hệ số fit. Với input (24,192,24), r 1, native cho (0,196,118) ở 32/64 pixel, (0,196,117) ở 22 pixel và (0,197,118) ở 10 pixel. L tăng trung bình 0,01975, riêng màu cuối tăng 0,02203. Mô hình khóa L ra (0,189,110), bản thử ra (0,206,120).

Heatwave Sat 1,1 còn sai hue trung bình tuyệt đối 43,79° trên mẫu có chroma đo được ở vùng trong gamut. Dải đỏ ngả lục và dải xanh dương thiếu độ sáng. Fight Club còn lệch tím ở vùng giữa. Ledger lưu sai số L, chroma, hue và từng kênh, phân loại trước clamp. **Dừng** giả thuyết chỉ sai nén gamut. Sat 0 chưa kiểm được tint có màu nên không xuất thêm ảnh thật. Cần tách một wheel vùng trên màu vừa trong gamut với hai pivot cố định trước khi kết luận về trọng số và pivot giao nhau.

## #9 · Miền tính Gamma

[Chart 1:1](../../.private/cap161/temp.png) theo cột native, đường cũ với Warmth/Tint 0, ma trận trên RGB mã hóa, ma trận trong miền lũy thừa. [Ảnh thật 1:1](../../.private/cap161/temperature-photo.png) theo cột native, cũ, dự báo. [Tính khoảng](../../scripts/capture/kelvin161.js) · [Đối chứng ảnh](../../scripts/capture/photo161.js).

Chỉ ước lượng từ y < 60 của chart 6153/6878 K, Gamma 1. Mỗi trục có bốn nền × 240 giá trị. Bỏ kênh output chạm 0 hoặc 255 khi fit. Số mẫu R/G/B còn 2880/2880/2846. Tách khoảng dốc từ hai đầu mỗi dải với sai số lượng tử tổng ±1. Kiểm riêng giao các ràng buộc từng mẫu ±0,5 cho mô hình không hệ số tự do. Giao rỗng tại mẫu hợp lệ thứ 811, 962 và 605 ở từng hàng. Không tồn tại một ma trận chính xác cho toàn bộ các phép đo theo mô hình làm tròn này. Khoảng dốc thành phần trong ledger không phải miền nghiệm chung.

Dự báo bình phương tối thiểu đã khóa, chỉ dùng để chẩn đoán tại 6153/6878 K. Các hàng lần lượt xấp xỉ (0,94545, −0,03095, −0,00507), (0,00307, 0,97338, −0,00311), (0,00402, 0,01007, 1,06010). Phần dư trước làm tròn tối đa 0,516 / 0,659 / 0,961 mã. Dải giữ lại y 60–215 gồm primary, cộng cặp kênh, màu trộn, xám và gần xám. MAE theo thứ tự 0,111 / 0,194 / 0,100 / 0,096 / 0,067. Từng dải lệch tối đa 1.

| K tối / sáng và Gamma | Hiện hành với Warmth/Tint 0 | RGB mã hóa | Miền lũy thừa | Kết luận |
|---|---:|---:|---:|---|
| 6153 / 6878 · 1 | 6,790 | 0,081 trên dải fit | Cùng dự báo | Hàng hiệu chuẩn |
| 8156 / 8156 · 1 | 21,411 | 0 | 0 | ROI_EXACT cho identity |
| 8156 / 8156 · 2,2 | 47,502 | 0,107 | 0,107 | Identity gần đúng, max 5 |
| Y2K Street 6153 / 6878 · 2,35 | 50,102 | 4,002 | 0,168 | Đối chứng hồi cứu, max 6 |
| Ảnh thật 6153 / 6878 · 2,35 | 50,753 | 4,430 | 0,097 | Dự báo trước, max 1 |

Tính `255 × clamp(M × (RGB / 255)^γ, 0, 1)^(1/γ)` rồi làm tròn. Không fit lại từ CAP152. Dòng Gamma 2,35 đã phân biệt hai mô hình nên bỏ lượt xuất chẩn đoán thứ hai. Tại cặp Kelvin bằng nhau dùng ma trận đơn vị độc lập. Holdout 240.000 pixel có 544 pixel chạm biên kênh, MAE 0,019 ở nhóm này và 0,098 ở phần còn lại. Đã khóa dự báo trước tải. Ảnh khác chart, cùng cặp Kelvin. Không dùng ảnh đó để suy quy luật Kelvin, độ chính xác gần đen hay mọi Gamma. **HOLD** cho production. Cần dự báo trước biến đổi khi chỉ di chuyển một đầu Kelvin và kiểm cặp đảo trên dải màu không clip. Chưa dùng Kitsch.

## #1 · Trục đỏ và đáp ứng ngoài gamut

[Ảnh 1:1](../../.private/cap161/hue-compare.png) theo cột native, OKLab hiện hành, CAP151, thử nghiệm. Hàng A, B, C, D, Torn. [Chart](../../scripts/capture/chart161.js) · [Replay](../../scripts/capture/hue161.js).

C và D dùng cùng chart `35ded940…`, OKLab, Amount 1, hai Softness 0. HueVsHue ở C cao 60, HueVsSaturation ở D cao 65. Tọa độ x đọc lại 0 / 3,00001 / 6,00001 / 10 / 90 / 94 / 97 / 100. Hai điểm đầu và hai điểm cuối cao, phần còn lại 50. Hai curve kia phẳng 50. Đã xác minh C → D → C → D, bốn mẫu preview mỗi lần, cả state lẫn ảnh phục hồi. Lượt đầu trong lúc đổi kích thước canvas bị loại trước export.

Dự báo dùng chung trục đỏ của Light CAP151 cho lookup Hue và Sat, nội suy tuần hoàn ở biên, xoay 36° hoặc nhân chroma 1,3 tại tâm. Áp patch trong bộ nhớ để đo, không thay code tone đang chạy. Tại (195,125,114), native xoay 35,85°, dự báo 36,37°. Hệ số chroma đo được 1,303 cho cả hai. Trên các dải vừa quanh hue 0 và trục đỏ, lệch tối đa 4/3 ở C/D.

| Ca | Hiện hành | CAP151 | Thử nghiệm | Max thử nghiệm |
|---|---:|---:|---:|---:|
| A Light 60 | 31,124 | 0,110 | 0,110 | 1 |
| B Light 65/35/65 | 33,462 | 0,104 | 0,104 | 1 |
| C Hue | 8,424 | 8,424 | 0,588 | 25 |
| D Saturation | 4,732 | 4,732 | 0,482 | 53 |
| Torn Photo 10-ui6 | 8,846 | 3,024 | 1,213 | 15 |

Đỏ thuần C ra (208,99,0) ở native và (233,81,0) ở thử nghiệm. D ra (247,0,52) và (255,0,0). Torn ở 0:00.3 dùng cùng knots, Amount 1, Softness 0,025/0,13. Còn thấy lệch ở ô đỏ, vàng và chuyển sắc. Không thể quy toàn bộ cho Softness vì hai phép thử Softness 0 cũng sai. Cần một dải chroma tăng dần cùng hue và L qua biên gamut trước khi đo riêng Softness. Không mở thêm holdout hoặc đổi mapping HSV.

## Kiểm hồi quy và chạy lại

- Kiểm 35 slot #0/#1/#9 đang bật trong 28 preset phân biệt. Hợp với 66 slot #75 thành 101 slot trong 66 graph. Đối chiếu trên 3 fixture, gồm 18 layer Archived trong các graph. Tất cả graph trước patch qua Save/Open giữ nguyên RGBA. Chỉ preset mới Smudged Scan đổi output. 10 look × 3 nguồn giữ hash, gồm Echo, Pink, Crumpled, Paper Towel, Faded, Kitsch lịch sử, Static Grain và ba đường Teal.
- 17 test scoped, 8 PNG Chrome đối chiếu hai graph cũ/mới trên hai ảnh và hai bản, kiểm mở lại, Reset, Undo, Add, custom relink. 84 PNG bổ sung cho 14 graph × web/offline × JS/WASM/WebGL2, có sửa thông số và khôi phục. PNG đã giải mã bằng preview full và JS. Với #5 → #75 v7 → #6, sáu output cùng hash `f6f54ffbfc…`. JS chạy CPU cả ba. Hai chế độ opt-in trở về CPU ở #75, sau đó tiếp tục WASM hoặc WebGL2. Mỗi đoạn WebGL2 có một upload và một readback. Đây là PASS_BACKEND_EXACT cho đường phối hợp. V7 chưa có kernel GPU.
- M3 Max, smoke Node JS 1920×1080. Lượt đầu toàn graph cũ/mới 1166/1543 ms, encode 185/222 ms, decode JPEG 14,75 ms riêng. Cả hai Motion Blur cũng chậm hơn ở lượt thứ hai. Đo riêng layer với ba lượt nóng đổi thứ tự, trung vị 408 ms Scratches, 357 ms stock v6 và gate, 397 ms v7. Không kết luận tốc độ toàn preset từ một cặp đo. Không đổi backend và không chạy ma trận benchmark phát hành.
- Một lần build trong workspace hiện tại. HTML 38.231.754 byte (+787), web 368 file phân phối 36.336.872 byte sau khi loại metadata Finder khỏi thống kê. HTML `282a01d5…`, web `9cc878ab…`, WASM giữ `38d5884a…`. Không có checkout mới. Stock chỉ nhúng một lần mỗi bản. Không sửa golden.

Chạy replay từ root khi có thư mục private và các bản khóa tương ứng. Không có lệnh capture mới trong danh sách này.

```sh
node scripts/capture/color161.js grade
node scripts/capture/kelvin161.js
node scripts/capture/photo161.js
node scripts/capture/hue161.js
node scripts/capture/smudged161.js
node --test --test-concurrency=1 tests/capture161.test.js
```

[Bằng chứng cục bộ](../../.private/cap161/) gồm `matrix.json`, `freeze-photo.json`, `hue-freeze.json`, `freeze.json`, `union.json`, `mixed.json`, `warm.json` và `timing.tsv`. Bốn receipt màu mới và hai receipt Layer Mix có manifest gốc riêng. Replay bằng bản tích hợp giữ nguyên năm tập kết quả sau khi bỏ trường thời gian.

## Sự cố khi kiểm hồi quy · Scatter #43

Lượt đầu của `tests/active6.js` bị lỗi ở MinSize 2,34, Range, Seed 27, ảnh 96×64, token 1444. Preview `c1e93284…` trùng CAP160. PNG tính lại ở worker riêng `a6d1efb7…` lệch 88 pixel, 252 kênh RGB, lớn nhất 59, không lệch alpha. [Trace](../../.private/cap161/first-failure/trace.json) · [Preview](../../.private/cap161/first-failure/preview.png) · [PNG](../../.private/cap161/first-failure/export.png) · [Diff](../../.private/cap161/first-failure/diff.png).

Phát lại đúng input và graph trên HTML từ HEAD và bản tích hợp. Mỗi bản chạy 12 vòng bình thường, 12 vòng ghi lệnh ellipse và 12 vòng chỉ để kiểm giả thuyết đọc lại Canvas. Mỗi vòng kiểm preview, encode lại buffer và PNG tính mới ở worker riêng. Hai chế độ đầu đều trả `c1e93284…` ở cả ba đường. Dấu vết 5.904 lệnh ellipse mỗi lần giống nhau giữa các bản. Gợi ý `willReadFrequently` cho Canvas trong phép thử riêng cho `658224a4…`, cũng khác PNG gặp lỗi. Chưa đủ căn cứ kết luận loại backend hay nguyên nhân mất ổn định. Không áp gợi ý đó vào app.

Sau đối chứng, chạy lại riêng active6 một lần với toàn bộ chuỗi thao tác. Báo cáo active6 và options6 khớp từng byte với CAP160, bao gồm 60 và 24 khác biệt Node đã biết. **HOLD cho lỗi gián đoạn**. Cần đối chiếu hai buffer ngay sau lệnh vẽ, trước encode, trên đúng chuỗi gây lỗi khi tái hiện được. Không sửa Scatter, không thay điều kiện kiểm. [Phép thử cục bộ](../../.private/cap161/scatter.json).

## Kết quả tích hợp cuối

Tổng thời gian lệnh tích hợp đo được **1.521,77 giây** (25 phút 22 giây, làm tròn). Đã hoàn tất 27 bước local. Lượt đầu bị ngắt khi vào `scripts/probe.js`. Sau khi kiểm lại source, artifact và bốn tác vụ đã qua, tiếp tục với cùng run ID `ci-cap161`. Cả 32 tác vụ trong `qa:full` đã có kết quả thành công. Có **một lần lỗi trước khi chạy lại** như mô tả ở trên. Thời gian ghi nhận cộng khoảng đầu đến log cuối và các lệnh tiếp theo, gồm lần lỗi 22,01 giây, không tính quãng gián đoạn. Không chạy lại build, không kích hoạt CI.

- [Kết quả CORE](runs/ci-cap161/core.json) kiểm 894 trường, 0 không phản ứng, 0 bất ổn trong probe. 221 ID × 3 nguồn, preview và PNG bằng nhau trong 663 phép so. Khi so hash với CAP160 theo từng input, 660 giữ nguyên. Ba ảnh khác đều thuộc Smudged Scan mới. Bộ test catalog tải 220 project và 220 PNG. Batch 20 ảnh qua cả dạng một tệp và bốn phần. PNG 4K xuất ngay khi chỉnh trùng bản đã render xong trong smoke editor.
- [Tổng hợp release](runs/ci-cap161/summary.json) chỉ có hai ảnh đối chiếu ngoại hình cũ. Phép đo native CAP161 dùng manifest riêng. Không dùng kết quả CORE để xác nhận thị giác. [Ledger](ledger161.json) phân tách kết quả của hai nguồn. Đã xác minh 60 tệp proof và input hash của build.
- Thời gian riêng ngoài 27 lệnh gồm 29,88 giây cho nhóm test scoped, 8,09 giây đo baseline, 22,35 giây kiểm union, 14,95 giây cho Chrome chart/ảnh và 149,83 giây kiểm đường render hỗn hợp. Replay cuối của 18 ảnh mất khoảng 7,98 giây. Các mốc này không cộng vào thời gian tích hợp trên. Từng lượt chụp và replay có thời gian trong ledger.

`tests/profile8.js` ghi lại tệp offline8 dùng chung. Đã giữ [kết quả CAP161](../../.private/cap161/offline8.json) riêng và trả snapshot lịch sử trong Git về đúng byte ban đầu. Báo cáo, ảnh và tệp sinh bởi các bước tích hợp vẫn ở máy. Không có thay đổi workflow CI hoặc test golden.
