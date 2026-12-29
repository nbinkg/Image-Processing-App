# CAP170 · Texture, Shadow và VHS

**Giữ production tại `631a904`.** Không có revision hay slot mới được đưa vào mặc định. Type Distress I vẫn dùng #65 v5. [Ledger](ledger170.json) lưu input, output, RGBA, state, SHA manifest, frame, ROI và các profile. [Replay](../../scripts/capture/closure170.js) chỉ đọc file local. [CI #76](https://github.com/nbinkg/Image-Processing-App/actions/runs/52459599169) đã SUCCESS trên đúng HEAD CAP169 sau 34 phút 06 giây. Không coi CI của HEAD là kiểm chứng patch QA chưa commit.

Thời gian từ lúc bắt đầu đến lúc chốt ledger là 24 phút 16 giây, gồm thời gian chờ CI. 7 PNG native mới và 9 PNG cũ, 16 output khác nhau. Chỉ so solo ở 480 px, không resize. ROI y < 216 ở 320 dòng, y < 500 ở 600 và 640 dòng. Loại watermark. Các link 1:1 mở file local trong `.private/cap170`. Không xác nhận thêm full preset nào.

| Nhánh | Mới / dùng lại | Kết quả | Điểm cần soi |
|---|---:|---|---|
| #65 Pastel 30-ui4 | 1 / 3 | B0 NEAR, ảnh thật không thấy lệch rõ, HOLD | [B0](../../.private/cap170/zero.png), [B.60](../../.private/cap170/uniform.png), [I.90](../../.private/cap170/original.png), [ảnh thật](../../.private/cap170/30-ui4-photo.png). Hai vai của vạch đơn |
| #75 Polaroid 600 75-ui1 | 3 / 3 | Độ phủ NEAR, Despill HOLD | [Cross](../../.private/cap170/key-cross.png), [Key ON](../../.private/cap170/key-on.png), [ảnh thật](../../.private/cap170/key-photo.png). Mép phải của cửa sổ ảnh |
| #0 Shadow .30/175° | 2 / 1 | PASS phản ứng trong gamut và thị giác trên ảnh độc lập, HOLD cho engine | [CAP169](../../.private/cap170/grade169-shadow.png), [mốc mới](../../.private/cap170/grade170-shadow.png), [ảnh thật](../../.private/cap170/grade170-blind.png). Dải tối màu, nếp áo |
| #28 Messy Desktop 90-ui1 | 1 / 2 | PASS midpoint native không clip, Raster FAIL | [Sharpen .72](../../.private/cap170/mid.png). Sọc 1 px ở đáy ROI |

## A · Độ lệch hai vai phụ thuộc Boost

Đúng SHA `52ae50c5…31b99`, Strength .054, Tile 1, Influence 0, frame 0:00.0. B0 cho max 8, 0 pixel lệch quá 20. Hai profile Raster đúng dự báo khóa trước. Trên cạnh x433 y19, native 5/88/153/201/235/253, Raster 3/87/153/201/235/254. Vị trí và độ rộng gần nhau. Vẫn còn sai số nội suy nhỏ.

| Vạch, Boost | Vai trái trừ phải ở ±2 px, native / Raster | Trọng tâm tương đối, px | Sigma, px |
|---|---:|---:|---:|
| H x80 y19, 0 | 0 / 3 | .006 / .002 | 1.386 / 1.373 |
| V x210 y48, 0 | −1 / 5 | −.004 / −.030 | 1.389 / 1.381 |
| H, .60 | 11 / 49 | −.017 / −.118 | 1.378 / 1.372 |
| V, .60 | −11 / 36 | .034 / −.123 | 1.395 / 1.375 |

Thử duy nhất đối xứng hóa các tap qua hai trục, giữ bán kính, phân bố bán kính và hàm trọng số. Trên I0/B.60, số pixel lệch >20 giảm 3.369 → 28. Thử nghiệm xóa luôn bất đối xứng nhỏ còn có trong native. Ở I.90 đúng preset, dùng v5 làm đối chứng để loại ảnh hưởng đường nối, số pixel >20 giảm 509 → 121 nhưng max còn 46. Trên ảnh đã thu trước đây, MAE .0504 → .0399, max 13 cả hai. Đây là replay sau khóa, không phải ảnh mù mới. Chưa có căn cứ thay bộ tap bằng phép lấy mẫu tốn gấp bốn lần. Cần phân biệt phân bố tap với điểm áp trọng số ở cạnh subpixel.

## B · Độ phủ và Despill tách riêng

Giữ scan `2658abeb…`, Fill .78, RGB curve, Normal, Matte Alpha và decoder CAP168. Đối chứng giữa trong ảnh là phép thử CAP168 có đúng file. Key hiển thị #73ff00. T.27/S.09/D0 cho 61.128 pixel về source và 7.352 giữ lại, không có mức giữa ở 68.480 điểm đủ tương phản. T.45/S.50 đưa các điểm xám mẫu về source trên preview. Chỉ xuất một PNG crossing tại T.17/S.50/D0 sau A/B/A/B. Chiếu lên đoạn source → OFF cho 68.264 điểm có hệ số trong khoảng .02 đến .98. Không có điểm nào lệch khỏi đường chiếu quá 2 mã. Không đổi alpha giữa các PNG chart.

Chọn trên 298 màu OFF và kiểm trên 187 màu tách theo RGB. Khoảng cách chroma Cb/Cr từ RGB encoded với Y601, smoothstep từ T đến T+S có sai số độ phủ trung bình theo pixel .00680 / .00082. Linear ramp cùng khoảng là .03981 / .08207. Tập kiểm có nhiều xanh lá thuần. Tính mỗi màu một lần, sai số trên 187 màu là .02252 so với .08139 cho chroma linear-light, .43712 cho L2 RGB encoded. Đây là bằng chứng về họ cơ chế, chưa chứng minh đầy đủ chuẩn màu và quy ước nội suy.

- D.5 trên 7.352 pixel giữ lại cách trung bình D0/D1 tối đa 1 mã. Dự báo màu xanh của Nam cho MAE .0297, max 1. Vector chỉ dùng kiểm giả thuyết trong QA.
- Nhập lại HEX đang hiển thị thay đổi 17 điểm preview so với giá trị factory. Dùng hai chuỗi **nhập rõ** #73ff00 và #00ff00, A/B/A/B ở D0 và D.5. Trong 103.464 điểm CSS có cùng RGB ở D0, 325 điểm lệch trên 1 ở D.5, max 2. Không dùng các screenshot 481×320 làm PNG native hay suy công thức cho mọi key.
- Ảnh độc lập 480×640, D1. Trên nền đen MAE 18.103 → .072, max 100 → 58. Trên nền trắng MAE .071. Alpha lệch tối đa 1 và vùng alpha một phần lệch tối đa 2 mã khi ghép cả hai nền. **Cả 123 điểm >20 đều đục, nằm trên x395.** Kiểm sau khóa cho thấy riêng màu giữ lại dự đoán cách native tối đa 2 tại 123 điểm này. Ở x395 y172, native 175/203/208, thử nghiệm 134/148/150. Cần D0 cùng kích thước tại biên đó để tách thứ tự gate/Despill khỏi UV hoặc sai số curve. Không đổi mô hình theo holdout.

## C · Giữ LUT, tách bề rộng Falloff

Shadow duy nhất, EV 0, Sat và Strength 1, các wheel khác neutral. Đo trên vector raw đã khóa, dùng cùng chỉ số luma 2.049 mức. Không phải so từ HEX mặc định của Raster. Pivot −3 / .5 / 1.2 / 2, Falloff .5. Với gray 40/128/136/144/152, native cho 32/43/40, 106/136/127, 121/141/135, 136/147/144, 149/153/151. Dự báo bề rộng 2×Falloff cách tối đa 1 mã.

| Vùng | Max bề rộng hiện tại → gấp đôi | MAE RGB |
|---|---:|---:|
| CAP169, màu bị tác động và cả hai dự báo trong gamut | 11 → 1 | .961 → .246 |
| Chart mới, cùng tiêu chí, 48.984 pixel | 11 → 2 | .778 → .252 |
| Chart mới, biên gamut, 9.360 pixel | 9 → 9 | 1.406 → 1.322 |
| Ảnh thật độc lập, toàn ROI | 13 → 2 | .130 → .053 |

Không thấy lệch đáng kể trên ảnh thật ở 1:1. Max 14 của CAP169 còn ở vùng vượt gamut. Phép thử chỉ xác minh bề rộng cho Shadow với vector raw. Chưa chứng minh ánh xạ HEX, xử lý gamut và các zone khác, nên chưa đổi hàm chung.

## D · VHS

Cùng chart, phase và panel CAP145, 0:00.2. Mỗi trạng thái 1.44 → .72 → 1.44 kiểm 5 lần trên hai nền. Chỉ thêm PNG .72. Trong 103.547 pixel có hai đầu không clip, native .72 so với trung bình làm tròn hai PNG cũ có max 1, toàn ROI max 4. Ở x60/121/182 y128, native 144/113/144 và Raster 149/110/149. Raster trên ROI MAE 3.898, max 68. Giả thuyết phụ thuộc tuyến tính vào Sharpening có căn cứ trên ca này. Hai đầu vốn đã sai, chưa phân biệt được bộ lọc ngang và hàm truyền chi tiết. Không đổi VHS màu, frame hay seed.

## Kiểm lại local

`node scripts/capture/closure170.js` dùng các receipt private. Chọn một nhóm bằng `CAP170_ONLY=key node scripts/capture/closure170.js` hoặc thay key bằng pastel, grade hay vhs. Replay cuối 8.161 / .998 / 1.123 / .187 giây tương ứng. Không cần Chrome để replay.

- 9/9 test scoped CAP145/161/168/169, 5.85 giây. Shift chạy ID riêng, 3 trạng thái và 3 tráo đổi bị từ chối. Đã kiểm guard factory7 cho đúng slot v5, Tile, Zoom 1.3 và SHA, không thay assertion.
- 12 graph cũ và 12 graph hiện hành × 3 fixture sau mở lại, 72/72 khớp dữ liệu CAP169 từng phiên bản. [Bằng chứng](../../.private/cap170/history.json). Add/Edit/Reset/Undo #65, #75, #0 và #28 trên web và offline qua 15.32 giây.
- 16 PNG tải thật, 480×600, 8 cặp web/offline sau lưu và mở lại, 47.90 giây. SHA RGBA và graph khớp mốc CAP169. Trong hai đường opt-in, hai đầu chạy WASM hoặc WebGL2 và ba layer giữa chạy CPU. Đây là kiểm backend độc lập với mô hình QA.
- Không thay production, golden, default hay stock. Kiểm lại SHA bản web và Raster.html 97.360.096 byte. Không build lại hoặc chạy full local. #9/#1/#43/#60/#30 giữ trạng thái trước đó.
