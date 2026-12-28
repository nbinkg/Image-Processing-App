# CAP168 · Texture và Riso Print

[89 slot](assets168.csv) · [Tham số, bằng chứng và SHA](ledger168.json) · [Raster.html](../../Raster.html) · [CAP167](capture167.md)

Từ `a9139fd50f04da759bb31077f7cee17860453464`. Đã xử lý 17 slot còn lại. **14 slot đạt đối chứng solo, tổng 86/89.** Ba slot còn lại giữ nguyên trên bản chính. Riêng Transform của Riso Print được kiểm bằng hai cặp ảnh trung gian và không tính thêm vào 89 slot.

## Ảnh 1:1

Liên kết ảnh trỏ vào thư mục QA local. Không phân phối ảnh native. Các cột của ảnh nguyên stack lần lượt là Effect.app, CAP167 và CAP168. Xem ở 100%. Các số là MAE RGB theo mã 8-bit, dùng định vị sai lệch. Kết luận thị giác chỉ áp dụng với input và state đã lưu. Chart 480×320 so 216 hàng đầu. Ảnh độc lập 480×640 so 500 hàng đầu. Các ROI đã bỏ watermark.

| Ca nguyên stack | Trước → sau | Kết luận trong ROI |
|---|---|---|
| [Scribble, ảnh thật](../../.private/cap168/29-full-photo.png) | 4,163 → 0,325 | PASS thị giác. Vệt mảnh trên má và viền tay áo khớp. |
| [Ghosts, ảnh thật](../../.private/cap168/112-full-photo.png) | 66,217 → 6,980 | NEAR. Khôi phục nền trắng, mảng mực trên mặt và màu áo. Vẫn khác hạt và chi tiết vùng chữ hồng. Chênh lệch preview tăng ở bước 5 (#76), trước ba gate RGB. Thiếu prefix PNG đồng trạng thái và seed để quy nguyên nhân. |
| [Riso Print, chart](../../.private/cap168/15-full-chart.png) · [ảnh thật](../../.private/cap168/15-full-photo.png) | 3,969 → 2,189 · 3,287 → 1,872 | NEAR. Giảm răng cưa ở rìa hình, còn khác sắc đỏ và kết cấu nhỏ vùng mặt, áo. |
| Thin Paper Print và Folded Paper | [Bằng chứng CAP167](capture167.md) | Giữ kết luận cũ, graph không đổi. Không tính là lượt capture hay replay mới. |
| Pastel | HOLD | Không kết luận toàn preset khi #65 còn sai nét. |

### 17 slot texture

Mỗi link trong bảng dưới mở bộ ba **native / thử nghiệm CAP167 dùng đúng stock / thử nghiệm CAP168**. Bản giữa có thể khác factory CAP167 vốn dùng texture tạo bằng code. Số đo trong bảng so cùng stock. Các ca HOLD chỉ tồn tại dưới dạng thử nghiệm. Với Polaroid 600, hai link lần lượt là Key bật và tắt. Thông số, màu, curve, gate, mã tệp và ROI nằm trong ledger.

| Slot | ID · revision đã nhận | SHA gốc | Chart trước → sau | Ảnh thật trước → sau | Kết luận solo |
|---|---|---|---|---|---|
| 4-ui2 · polaroid transfer | #75 v4 | `7e03d33b` | [0.1950 → 0.0064](../../.private/cap168/4-ui2-chart.png) | [0.1967 → 0.0062](../../.private/cap168/4-ui2-photo.png) | PASS |
| 29-ui5 · scribble | #65 v4 | `4bde089e` | [0.4880 → 0.0362](../../.private/cap168/167-29-ui5-chart.png) | [0.4713 → 0.0626](../../.private/cap168/168-29-ui5-photo.png) | PASS |
| 30-ui4 · pastel | #65 | `d0328a92` | [0.3351 → 0.0448](../../.private/cap168/167-30-ui4-chart.png) | [0.2759 → 0.0529](../../.private/cap168/168-30-ui4-photo.png) | HOLD |
| 55-ui2 · emulsion lift | #75 v5 | `29642753` | [0.0084 → 0.0017](../../.private/cap168/55-ui2-chart.png) | [0.0240 → 0.0007](../../.private/cap168/55-ui2-photo.png) | PASS |
| 72-ui6 · washed green | #65 v4 | `b2a6c431` | [0.6834 → 0.0706](../../.private/cap168/168-72-ui6-probe.png) | [0.6017 → 0.0769](../../.private/cap168/168-72-ui6-photo.png) | PASS |
| 75-ui1 · polaroid 600 | #75 | `2658abeb` | [Key ON](../../.private/cap168/key-on.png) | [Key OFF, chart](../../.private/cap168/key-off.png) | HOLD |
| 79-ui2 · kitsch | #65 v4 | `b2a6c431` | [0.2571 → 0.0193](../../.private/cap168/167-79-ui2-chart.png) | [0.1595 → 0.0449](../../.private/cap168/168-79-ui2-photo.png) | PASS |
| 80-ui1 · liquid lines | #75 v8 | `28bb8118` | [0.5208 → 0.0100](../../.private/cap168/80-ui1-chart.png) | [0.3796 → 0.0092](../../.private/cap168/80-ui1-photo.png) | PASS |
| 87-ui4 · scribble frames | #65 v4 | `4bde089e` | [0.0945 → 0.0068](../../.private/cap168/167-87-ui4-chart.png) | [0.0895 → 0.0152](../../.private/cap168/167-87-ui4-photo.png) | PASS |
| 112-ui5 · ghosts | #75 v8 | `e7e06d5d` | [10.1320 → 0.0696](../../.private/cap168/112-ui5-chart.png) | [9.1928 → 0.0677](../../.private/cap168/112-ui5-photo.png) | PASS |
| 112-ui4 · ghosts | #75 v8 | `a3ec61fc` | [3.1577 → 0.0122](../../.private/cap168/zero-112-ui4-chart.png) | [3.7076 → 0.0148](../../.private/cap168/zero-112-ui4-photo.png) | PASS |
| 112-ui3 · ghosts | #75 v8 | `57856f2b` | [1.6676 → 0.0332](../../.private/cap168/112-ui3-chart.png) | [1.8211 → 0.0277](../../.private/cap168/112-ui3-photo.png) | PASS |
| 127-ui4 · tracing paper | #65 v4 | `b2a6c431` | [0.2778 → 0.0202](../../.private/cap168/167-127-ui4-chart.png) | [0.1979 → 0.0413](../../.private/cap168/168-127-ui4-photo.png) | PASS |
| 129-ui3 · marathon | #65 v4 | `b2a6c431` | [0.1673 → 0.0137](../../.private/cap168/167-129-ui3-chart.png) | [0.1057 → 0.0317](../../.private/cap168/168-129-ui3-photo.png) | PASS |
| 130-ui4 · high-tech low-life | #65 v4 | `b2a6c431` | [0.7179 → 0.0640](../../.private/cap168/167-130-ui4-chart.png) | [0.7183 → 0.1294](../../.private/cap168/168-130-ui4-photo.png) | PASS |
| 133-ui5 · type distress i | #65 | `b2a6c431` | [0.3502 → 0.0330](../../.private/cap168/167-133-ui5-chart.png) | [0.3307 → 0.0816](../../.private/cap168/168-133-ui5-photo.png) | HOLD |
| 143-ui3 · dry brush | #75 v8 | `a19cc8cf` | [0.2676 → 0.0615](../../.private/cap168/143-ui3-chart.png) | [0.4036 → 0.0444](../../.private/cap168/143-ui3-photo.png) | PASS |

## Kết luận theo cơ chế

**A · Texture Blur #65 v4.** Với Strength 0,058, Radius, Influence và Boost bằng 0, [chart ngang](../../.private/cap168/167-29-ui5-probe.png) có tâm vạch 110, hai rìa 17/20. Bản cũ 97, 61/60. Bản mới 110, 14/19. [Chart dọc 320×640](../../.private/cap168/168-29-ui5-probe.png) cho hai hướng 79, 38/40 và 79, 41/39. Hai phép thử ủng hộ bán kính theo chiều cao, xấp xỉ `height × 100/720 × Strength` khi không nhập Radius. Chiều cao gấp đôi cho hành trình 2,58 → 5,16 px. Không thay gamma, tập tap hoặc cường độ riêng từng preset. Bản v4 yêu cầu marker Height và Scan đã kiểm. Giữ v3 của Acid Dream, Broken Glass, Pink. Washed Green đặt 0 trong recipe và kiểm identity. Ảnh ở bảng dùng phép thử hoạt động 0,058. Scribble Frames giữ frame 0:00.5.

- Pastel vẫn có 107 pixel lệch trên 20 mã ở chart. [Probe tắt Boost](../../.private/cap168/167-30-ui4-probe.png) còn đỉnh 121. Type Distress I có 26 pixel trên 20 mã ở ảnh thật, đỉnh 81. Cần vạch tương phản tại cùng UV, cô lập Influence với các biến còn lại cố định. Không quy lỗi toàn bộ cho bán kính.
- Các ảnh chụp và kết quả trước khi sửa lỗi đọc manifest được giữ nguyên ngoài Git. Chỉ manifest đủ biên nhận mới được tính.

**B · Layer Mix #75 v8.** Gate dùng đúng kênh được chọn, bốn độ mềm riêng cho hai đầu của ảnh và texture. Ở phần chồng, nhân hai smoothstep. Trên Ghosts Blue, trong 96.242 phép đo có mẫu số đủ lớn, số điểm lệch coverage trên 0,05 là 322 với min và 0 với tích. Giữ đầu dưới cứng tại 0 cho đi qua. Lần thử đầu trên Ghosts Green lộ lỗi ở mã 0 trên ảnh thật. Sau khi sửa đã khóa lại và kiểm [ảnh độc lập thứ hai](../../.private/cap168/zero-112-ui4-blind.png), sai số tối đa 5. Không thay semantics Alpha hoặc gate đời cũ.

**C · Biên PNG.** Khi tạo mip, dữ liệu màu tại texel trong suốt của khung đã bị mất do đường canvas và bước xóa RGB ẩn. Đọc RGBA thẳng và giữ tới sampler cho đúng hai stock xác minh. Vẫn chuẩn hóa ảnh nguồn và scan người dùng. Polaroid Transfer và Emulsion Lift từ 415 và 52 pixel lệch trên 20 xuống 0 trên ảnh thật, sai số tối đa 1.

Polaroid 600 có 34.161 pixel trong suốt, 1.039 bán trong suốt, 68.480 đục, 83 mức alpha. Chỉ mở kiểm alpha cho đúng asset, layer, trạng thái Key/Matte, mask và receipt. Alpha native không đổi giữa ON/OFF. So premultiplied và trên đen/trắng, trial sai alpha tối đa 1, RGB nhìn thấy lệch tối đa 2 khi OFF nhưng 100 khi ON, 60.880 pixel lệch trên 20. Giữ HOLD, cần ramp màu qua ngưỡng Key với Matte Alpha cố định.

**D · Dry Brush #75 v8.** WebP đúng SHA, RGBA decoder khớp. Giữ Tile 0,47, −96°, Color Dodge, Mix 0,47. Tách ngưỡng thấp cứng khỏi độ mềm cao 0,5 thay vì dùng chung độ mềm. 271 pixel lệch trên 20 ở ảnh thật về 0, tối đa còn 19. Không đổi độ sáng hay thay texture.

**E · Transform Archived #49 v2.** Cùng input ngay trước Transform, [chart](../../.private/cap168/49-chart.png) so 184 hàng, [ảnh thật](../../.private/cap168/49-photo.png) so 400 hàng để tránh kéo watermark vào ROI. Giữ scale 0,806641759, tâm, trục và nền #f0ede6 đục. Lấy mẫu song tuyến tính trong RGB encoded tại tâm pixel, độ phủ mép theo khoảng cách tới cạnh gần nhất và sai phân ngang/dọc. MAE chart 4,601 → 0,133, đỉnh 138 → 1. Ảnh thật 4,708 → 0,130, đỉnh 161 → 1. PASS cho phép co trục thẳng đã đo. Chỉ slot 15-ui7 áp mới có marker. Graph cũ, Transform hiện hành, ảnh có alpha và phép biến đổi ngoài nhánh giữ đường cũ.

Hue Curves 15-ui4 đọc radio 0 (HSV), cùng model Raster. CAP167 với input native còn 1,920, đỉnh 34. Chưa cô lập hình học curve với transfer trên đỏ bão hòa. Không đổi model, curve, grain hoặc hai Layer Mix đã đạt để bù.

## Tái lập

Dùng `node --test --test-concurrency=1 tests/capture168.test.js` cho chart và contract. Với checkout có snapshot CAP167 trong `.private/cap168/head`, chạy `node tests/consumers132.js --stock168`. Dùng `node tests/export162.js --stock168` sau build, có ảnh gốc local. Đường dẫn trong ledger chỉ ra manifest và ảnh riêng. Source và tệp stock của bản phân phối không cần thư mục này.

## Hồi quy và bàn giao

- 21 PNG native mới đủ receipt, 25 PNG CAP167 đã xác minh và dùng lại. 10 mới cho Texture Blur, 5 cho gate RGB gồm ảnh thứ hai của Green, 2 cho Key/Matte, 0 cho Dry Brush, 2 cho biên Transform và 2 cho full Scribble/Ghosts. Không tính PNG Polaroid 600 bị loại ở CAP167. Hai bản kết luận Thin Paper và Folded giữ từ CAP167 được liệt kê riêng.
- [Hồi quy local](../../.private/cap168/regression.json) đối chiếu 73 graph trên 3 fixture. 219/219 graph cũ qua lưu/mở vẫn khớp từng byte. 36/219 ảnh áp mới đổi đúng 13 preset. Polaroid Transfer, Riso Print, Scribble, Emulsion Lift, Washed Green, Kitsch, Scribble Frames, Ghosts, Tracing Paper, High-Tech Low-Life và Dry Brush đổi cả 3. Liquid Lines đổi fixture đầu, Marathon đổi fixture đầu và cuối. Không đổi default backend. Không ghi đè golden cũ.
- [CI #74](https://github.com/nbinkg/Image-Processing-App/actions/runs/52308227414) thành công trên **CAP167**. CAP168 chỉ kiểm local. 27/29 test hẹp qua lần đầu. Đã sửa fixture chọn MIME theo tệp và bổ sung đúng năm slot gate mới vào tập kỳ vọng. Hai tệp đó kiểm lại 8/8. Rust 10/10, npm test 337/337, không bỏ qua test. Đã hoàn tất [27 bước local](runs/ci-cap168/summary.json), trong đó bước 20 phải tiếp tục sau lỗi dưới đây. Worker kiểm 663 cặp preview/PNG. Phân biệt 60 sai khác Node ở active và 24 ở options với đường kiểm PNG trình duyệt.
- **Scatter #43 còn HOLD.** [Lần lỗi đầu](../../.private/cap168/first-failure/trace.json) tại active6 --options, SizeMode Range, token 694, Seed 27, 96×64. PNG và preview khác 12 pixel, 36 kênh, đỉnh 45, alpha không đổi. [Kiểm cô lập](../../.private/cap168/scatter.json) với đúng input và graph ở HTML CAP167 và CAP168, mỗi bản hai worker × 12 lượt, giữ cùng hình học ellipse và cùng hash preview ban đầu. Không tái hiện lỗi, chưa chứng minh nguyên nhân. Lưu cả hai buffer lỗi, chạy lại đúng bài options rồi tiếp tục các bước còn thiếu trên cùng source lock. Không sửa Scatter hoặc giảm yêu cầu khớp byte.
- [62 PNG tải thật](../../.private/cap168/downloads.json) gồm 31 cặp web và file offline. 15 solo, 13 nguyên stack và 3 đường hỗn hợp mỗi bản. Tất cả 480×640, đúng MIME, khớp RGBA preview và cặp tương ứng. #5 và #6 chạy lần lượt CPU, WASM, WebGL2, đoạn giữa #65 → #75 → #75 luôn CPU, kết quả ba đường bằng nhau. Đã kiểm Add, Reset, Undo, lưu/mở lại. [Đo lại PNG tải thật](../../.private/cap168/download-proof.json) cho 13 solo và 3 full có cùng input native, khớp kết quả replay trong ROI. Washed Green factory Strength 0 và Transform trên ảnh gốc thiếu input trung gian được loại khỏi 16 ca này.
- 7 tệp mới, 11.653.822 byte. [Kiểm đóng gói](../../.private/cap168/bundle.json) ghi 39 file Mix và một alias Paper, mỗi SHA đúng một lần mỗi build. Web 95.470.636 byte, HTML 97.359.374 byte (+15.549.745). SHA-256 HTML `06d7f6d064940484953ccb75c28c8b45295e7cfbdb6a5e58314f61c870e72434`. SHA-256 của [source lock](lock.json) `c752864a7bddb217d040100140b295cce91b7bae11825db389c14226eb6b23b5`.
- [Cache trên Offset](../../.private/cap168/lazy.json) với ba stock Ghosts giữ 61.995.264 byte, ba lần decode tổng cộng đến hết ba lần chỉnh Mix. Lần đầu 755,5 ms, trung vị 5 lượt ấm 3,2 ms. Chuyển sang khung Polaroid còn 16.777.216 byte, xóa stack còn 0. RSS đo trên nhóm tiến trình Chrome ban đầu đạt 1.635,6 MiB, không dùng như bộ nhớ riêng của operator.
- Thời gian thực từ bắt đầu đến tải xong PNG là 3.882 giây gồm cả gián đoạn. Tới lúc bắt đầu tích hợp 1.642 giây, trong đó hồi quy union 97 giây. Tích hợp 2.070 giây kể cả điều tra Scatter. Tải và so file 167,6 giây. Khoảng giữa bằng chứng đầu và cuối từng nhóm lần lượt A 342 s, B 496 s, C 382 s, D 1,1 s, E 1.020 s. Đây là mốc ghi proof có chồng lấn, không phải tổng thời gian lao động. D chỉ tính lượt replay đã có ảnh.
