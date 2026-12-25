# CAP117 · Ledger 77 effect

Nguồn catalog `82c5bab8483743028dd5c2136fd6ecfce0c90b4e01e36acc0c0bc93d94b00650` · 144 preset, 837 slot. Không chạy render toàn catalog. Đếm chuẩn từ catalog hiện hành, gồm BridglandDamnman. Original profile của Teal không tính hai lần. Cột preset ghi số có ít nhất một slot bật / tổng số chứa effect. Hai instance cùng một preset tính một lần tại cột này. Cột asset chỉ đếm 95 material procedural được xác nhận bằng [inventory](operators/assets.json). Font và các mode ảnh ngoài tùy chọn được ghi riêng trong ghi chú.

Thiếu PNG **62** · Đạt ca đo **1** · Thiếu asset **9** · Sai cơ chế **1** · Ngoài still **2** · Sai nhẹ **2**

Chỉ Dither có phép đo mới ở CAP117. Các trạng thái khác là bằng chứng lịch sử theo [matrix](matrix.csv), [operator contracts](operators/README.md) và các báo cáo được liên kết. “Đạt ca đo” chỉ áp dụng cho cấu hình đã ghi. “Sai nhẹ” chỉ áp dụng cho ca có reference nêu trong hàng. “Sai cơ chế” ở Dither chỉ phần Adaptive còn lệch thấy rõ. “Thiếu asset” chặn các mode phụ thuộc nêu trong hàng. Mode độc lập vẫn cần PNG. Motion trails có mô phỏng tĩnh. Cột đường gọi chỉ nhóm hàm dispatch CPU theo render.js, không suy ra các effect có cùng công thức. Revision là marker khi Add.

Mỗi phép đo tiếp theo cần Add/reset và một thay đổi mỗi lượt, readback trước/sau, PNG Normal 100%, ghi crop, kích thước, seed/phase hoặc trạng thái chưa biết. [Fixture](../../scripts/capture/fixtures117.js) gồm gray, colors, quant, blur, texture, distortion và alpha. Dùng thêm ảnh thật độc lập khi nghiệm thu. Xếp ưu tiên theo số preset bật, mức rủi ro và khả năng lấy reference.

| # | ID | Đường gọi | Rev | Preset bật/tổng | Slot | Asset | Trạng thái | Fixture | Phép thử hoặc khoảng trống |
|---:|---|---|---:|---:|---:|---:|---|---|---|
| 0 | effect:color grading | tone · direct | – | 25/26 | 26 | 0 | Thiếu PNG | màu | wheel từng zone và EV |
| 1 | effect:hue curves | tone · direct | – | 7/8 | 9 | 0 | Thiếu PNG | màu | các điểm quấn 0°/360° |
| 2 | effect:curves | core · direct | – | 71/72 | 112 | 0 | Đạt ca đo | màu | Add identity khớp PRISM. Thiếu spline plateau và RGB sau Master |
| 3 | effect:exposure | tone · direct | – | 9/9 | 9 | 0 | Thiếu PNG | màu | EV 0, ±1 và clip |
| 4 | effect:hue/saturation | tone · direct | – | 7/7 | 9 | 0 | Thiếu PNG | màu | Hue ±120°, Saturation 0/1 |
| 5 | effect:color balance | tone · direct | – | 2/2 | 2 | 0 | Thiếu PNG | màu | neutral và ba dải |
| 6 | effect:color matrix | tone · direct | – | 2/2 | 2 | 0 | Thiếu PNG | màu | swap R/B, bias |
| 7 | effect:levels | tone · direct | – | 17/18 | 26 | 0 | Thiếu PNG | màu | gamma riêng từng kênh |
| 8 | effect:rgb gain | tone · direct | – | 4/4 | 4 | 0 | Thiếu PNG | màu | midpoint ba kênh |
| 9 | effect:color temperature | tone · direct | – | 2/2 | 2 | 0 | Thiếu PNG | màu | trắng trung tính, nóng/lạnh |
| 10 | effect:contrast | tone · direct | – | 3/3 | 3 | 0 | Thiếu PNG | màu | gamma, ramp output |
| 11 | effect:gradient map | tone · direct | – | 19/20 | 22 | 0 | Thiếu PNG | màu | 3 stop, midpoint |
| 12 | effect:thermal | tone · direct | – | 5/5 | 5 | 0 | Thiếu PNG | màu | đổi dải nhiệt |
| 13 | effect:threshold | core · direct | – | 11/12 | 12 | 0 | Thiếu PNG | màu | ngay biên ngưỡng, invert |
| 14 | effect:monochrome | tone · direct | – | 20/21 | 21 | 0 | Thiếu PNG | màu | trọng số R/G/B |
| 15 | effect:duotone | tone · direct | – | 5/6 | 6 | 0 | Thiếu PNG | màu | midpoint và Luma |
| 16 | effect:instant film | tone · direct | – | 3/3 | 3 | 0 | Thiếu PNG | màu | stock và chuyển tông |
| 17 | effect:infrared film | tone · direct | – | 1/1 | 1 | 0 | Thiếu PNG | màu | lá cây và da |
| 18 | effect:classic film | tone · direct | – | 9/9 | 10 | 0 | Thiếu PNG | màu | từng stock, ramp |
| 19 | effect:halation | blur · direct | 3 | 7/7 | 7 | 0 | Thiếu PNG | xung + biên | Screen, gain >1, cạnh đỏ |
| 20 | effect:film grain | tone · seed | – | 21/22 | 22 | 0 | Thiếu PNG | vân + alpha | stock, gauge và RMS theo tông |
| 21 | effect:black & white | tone · direct | – | 1/1 | 1 | 0 | Thiếu PNG | màu | độ nhạy từng kênh |
| 22 | effect:vintage film | tone · direct | – | 0/0 | 0 | 0 | Thiếu PNG | màu | màu so với texture |
| 23 | effect:star glow | blur · direct | 2 | 8/8 | 8 | 0 | Thiếu PNG | xung + biên | tia, Highlight Boost |
| 24 | effect:bloom | blur · direct | 3 | 15/15 | 15 | 0 | Thiếu PNG | xung + biên | Soft gần 0, Screen gain >1 |
| 25 | effect:vignette | tone · direct | – | 9/9 | 9 | 0 | Thiếu PNG | màu | viền, màu và tâm |
| 26 | effect:apple ii | bitmap · direct | – | 0/0 | 0 | 0 | Thiếu PNG | màu + ô | pitch, bảng màu |
| 27 | effect:macpaint | bitmap · direct | – | 1/1 | 1 | 0 | Thiếu PNG | màu + ô | pattern, bước pixel |
| 28 | effect:vhs | spatial · seed | – | 9/9 | 9 | 0 | Thiếu PNG | grid | Fringing và Color Shift riêng |
| 29 | effect:ascii | draw · direct | – | 5/5 | 7 | 0 | Thiếu asset | màu + ô | cùng font, glyph và kích thước ô |
| 30 | effect:dither | bitmap · seed | 5 | 16/16 | 17 | 0 | Sai cơ chế | màu + ô | [CAP117](capture117.md) · 23 pattern có PNG. Adaptive ảnh lớn lệch bảng màu. 8 màu giữ v4 |
| 31 | effect:crt screen | spatial · direct | – | 6/7 | 7 | 0 | Thiếu PNG | grid | scanline và warp |
| 32 | effect:ntsc | spatial · seed | – | 6/7 | 7 | 0 | Thiếu PNG | grid | độ trễ chroma |
| 33 | effect:led screen | spatial · direct | – | 2/2 | 3 | 0 | Thiếu PNG | màu + ô | hình dạng LED, pitch |
| 34 | effect:pixel sort | sort · direct | – | 1/1 | 1 | 0 | Thiếu PNG | màu | trục, vùng ngoài mask và ngưỡng |
| 35 | effect:grid split | core · seed | – | 6/6 | 6 | 0 | Thiếu PNG | grid | stroke, UV trong ô và merge |
| 36 | effect:jpeg glitch | spatial · seed | – | 3/3 | 3 | 0 | Thiếu PNG | grid | bảng lượng tử và phase |
| 37 | effect:frame drop | bypass · motion | – | 0/12 | 12 | 0 | Ngoài still | — | cần chuỗi frame, bypass |
| 38 | effect:modulation | tone · seed | – | 4/4 | 4 | 0 | Thiếu PNG | vân + alpha | độ lệch pha |
| 39 | effect:glitch | spatial · seed | – | 4/4 | 6 | 0 | Thiếu PNG | grid | khóa seed, kiểm biên dải |
| 40 | effect:rgb shift | spatial · direct | – | 9/9 | 10 | 0 | Thiếu PNG | grid | đỏ/xanh độc lập, Stretch ± |
| 41 | effect:stripe | tone · direct | – | 1/2 | 2 | 0 | Thiếu PNG | màu | chu kỳ theo trục |
| 42 | effect:crystal prism | spatial · direct | – | 2/2 | 2 | 0 | Thiếu PNG | grid | 12 Stone, biên, độ lệch và alpha |
| 43 | effect:scatter | draw · seed | – | 8/8 | 9 | 0 | Thiếu asset | vân + alpha | sprite và mode không ảnh phụ |
| 44 | effect:displacement | spatial · seed | – | 13/14 | 15 | 15 | Thiếu asset | grid | map cùng SHA, gain XY và fit |
| 45 | effect:reeded glass | spatial · direct | – | 1/1 | 2 | 0 | Thiếu PNG | grid | khoảng gân và khúc xạ |
| 46 | effect:elastic grid | spatial · direct | – | 2/2 | 2 | 0 | Thiếu PNG | grid | landmark sát mép |
| 47 | effect:cubify | spatial · seed | – | 4/4 | 4 | 0 | Thiếu PNG | grid | pitch và góc |
| 48 | effect:ripple | spatial · seed | – | 1/1 | 2 | 0 | Thiếu PNG | grid | tần số và amplitude |
| 49 | effect:transform | spatial · direct | – | 13/14 | 15 | 0 | Thiếu PNG | grid | signed scale và màu nền |
| 50 | effect:polar to rectangular | spatial · direct | – | 0/1 | 1 | 0 | Thiếu PNG | grid | seam và tâm |
| 51 | effect:pinch | spatial · direct | – | 1/1 | 1 | 0 | Thiếu PNG | grid | tâm, bán kính |
| 52 | effect:perspective | spatial · direct | – | 1/1 | 1 | 0 | Thiếu PNG | grid | 4 góc, outside |
| 53 | effect:swirl | spatial · direct | – | 0/0 | 0 | 0 | Thiếu PNG | grid | góc và bán kính |
| 54 | effect:rectangular to polar | spatial · direct | – | 1/1 | 1 | 0 | Thiếu PNG | grid | biên seam |
| 55 | effect:paper texture | print · seed | – | 9/9 | 9 | 0 | Thiếu PNG | vân + alpha | scale và độ dài sợi |
| 56 | effect:bevel | print · direct | – | 2/3 | 4 | 0 | Thiếu PNG | vân + alpha | độ dày và góc sáng |
| 57 | effect:paper cutout | print · seed | – | 4/4 | 4 | 0 | Thiếu PNG | vân + alpha | viền cắt, shadow |
| 58 | effect:risograph | print · seed | – | 12/12 | 12 | 0 | Thiếu PNG | vân + alpha | solo từng mực, grain 0, overprint |
| 59 | effect:ink bleed | spatial · seed | – | 8/8 | 8 | 0 | Thiếu asset | grid | mask ngoài và spread |
| 60 | effect:halftone screen | core · direct | – | 8/9 | 9 | 0 | Thiếu PNG | màu + ô | pitch, diện tích, pha từng bản |
| 61 | effect:paper scan | print · seed | – | 29/30 | 32 | 0 | Thiếu asset | vân + alpha | [CAP110](capture110.md) · thiếu material được phép, chưa xác nhận hai mode |
| 62 | effect:emboss | print · direct | – | 1/1 | 1 | 0 | Thiếu PNG | vân + alpha | độ sâu và hướng |
| 63 | effect:camera shake | spatial · seed | – | 7/7 | 7 | 0 | Thiếu PNG | grid | cố định pha, biên |
| 64 | effect:motion trails | blur · history | – | 3/3 | 3 | 0 | Ngoài still | xung + biên | still chỉ mô phỏng lịch sử |
| 65 | effect:texture blur | blur · seed | – | 12/14 | 14 | 14 | Thiếu asset | xung + biên | texture cùng SHA, curve, fit |
| 66 | effect:depth of field | blur · direct | – | 5/6 | 6 | 0 | Thiếu PNG | xung + biên | blades, focus map |
| 67 | effect:circular blur | blur · direct | – | 3/4 | 5 | 0 | Thiếu PNG | xung + biên | bán kính, tâm |
| 68 | effect:motion blur | blur · direct | – | 16/16 | 18 | 0 | Thiếu PNG | xung + biên | độ dài, góc, biên |
| 69 | effect:radial blur | blur · direct | – | 0/0 | 0 | 0 | Thiếu PNG | xung + biên | tâm và hướng |
| 70 | effect:zoom blur | blur · direct | 2 | 1/1 | 1 | 0 | Sai nhẹ | xung + biên | [Echo](echo105.md) · 3 mẫu Box off gần trên gấu áo, thiếu Samples khác |
| 71 | effect:blur/sharp | blur · direct | – | 24/24 | 30 | 0 | Thiếu PNG | xung + biên | gain, overshoot |
| 72 | effect:gaussian blur | blur · direct | – | 48/49 | 66 | 0 | Thiếu PNG | xung + biên | sigma, mép alpha |
| 73 | effect:text | draw · direct | – | 2/2 | 2 | 0 | Thiếu asset | alpha | font, kerning, rasterizer |
| 74 | effect:blob tracker | draw · direct | – | 2/2 | 2 | 0 | Thiếu asset | alpha | glyph, nhãn và shape riêng |
| 75 | effect:layer mix | print · seed | 2 | 39/41 | 66 | 66 | Thiếu asset | vân + alpha | ảnh cùng SHA, fit và blend |
| 76 | effect:noise | tone · seed | 4 | 39/39 | 42 | 0 | Sai nhẹ | vân + alpha | [CAP114](capture114.md) · thống kê hạt gần, Size 3 còn nhẹ, Echo giữ v2 |
