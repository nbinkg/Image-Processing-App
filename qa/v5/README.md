# Raster 0.5 · Kiểm chứng ảnh tĩnh

Ngày 22/12/2026. Baseline `13cbc1ee4ddf08106a3e403e79df39ac470fbca7`. Chrome 159.0.8154.113 trên macOS, Node 24.22.1. [Mở app](../../Raster.html) · [Tra từng ID](runs/qa5-13cbc1e-01/index.html) · [CSV bốn cột](runs/qa5-13cbc1e-01/matrix.csv) · [Tổng hợp](runs/qa5-13cbc1e-01/summary.json) · [Bảng phím](../v3/shortcuts.md).

**Kết luận** — đánh giá nội bộ có thể lặp lại. Có 2 PNG hãng để so ngoại hình và 0 PNG hãng xác nhận cùng state. Chưa chứng minh parity cho ID nào. Dùng lại panel v3, kiểm kê v4 và 2 ảnh riêng theo brief. Không quét lại dịch vụ, không tải asset hãng, không thay đổi production.

| UX | Control | Recipe | Output |
|---|---|---|---|
| [219 project + PNG tải thật](runs/qa5-13cbc1e-01/catalog.json) trên ORBITAL. Frame Drop khóa Add | [842 field Raster](runs/qa5-13cbc1e-01/controls.csv), 838 có phản ứng render, 4 chỉ preview | [832 instance từ 142 stack đã quan sát](runs/qa5-13cbc1e-01/instances.csv), thêm 1 instance độc lập ở footer | [660 ca Worker](runs/qa5-13cbc1e-01/cases.json) và 24 lượt tải trên 2 poster khớp canvas Chrome đầy đủ. Hai mẫu hãng ở mức APPEARANCE_ONLY |

## 1 · Engine

[Regression mới](../../tests/v5.test.js) · [biên Chrome](runs/qa5-13cbc1e-01/boundaries.json) · [chart và poster riêng](runs/qa5-13cbc1e-01/renders.json). PNG lossless nội bộ dùng ngưỡng 0 byte RGBA khác sau giải mã với cùng kích thước, nguồn và graph. JPEG kiểm matte, không áp ngưỡng này. Không so pixel của draft giảm cỡ.

| Lỗi trước sửa | Cách sửa và quan sát sau sửa |
|---|---|
| Star Glow mất tia mờ khi làm tròn từng tap | Cộng float trước khi ghi. Recipe Chromatic Light Streaks .13, 60 mẫu có tia trên nền đen, điểm bên cạnh giữ đen. Alpha ngoài silhouette vẫn bằng 0. |
| Perspective mất hàng/cột biên, exception ở ±90° | Căn theo tâm pixel. Neutral trả nguyên byte trên ảnh vuông, dọc, ngang. Mặt phẳng suy biến cho vùng trong suốt. Camera, nền và depth key có control riêng. |
| Add Color Grading nhuộm ramp | Neutral giữ ramp, wheel đổi màu và Undo trả lại canvas. Tách khóa Classic và Oklab. Giữ tint của file và recipe cũ. |
| RGB ẩn tạo nét khi lấy mẫu | Chuẩn hóa pixel alpha 0 khi xử lý cả nguồn lẫn asset. Hai fixture 41×29 khác RGB ẩn có alpha 95 và 255 xen kẽ. 77 Add đi qua render và codec PNG trình duyệt, không có sai khác ở màu nhìn thấy, alpha hoặc composite nền trắng/đen. Bypass và opacity 0 bảo toàn cả RGB ẩn. Có thêm 5 mode thử riêng. |
| Luminosity và 5 lần Hard Mix | SetLum có clip, đỏ dưới trắng trên ra trắng. Hard Mix nằm trong Layer Mix của Gritty Risograph, Dot Matrix, Type Distreess II ×2 và Type Distress I. |
| Scatter mất sprite trắng, Film Grain mất gauge | Tách key khỏi size, thêm Fixed, thử đen, trắng, đỏ, xanh gần cùng luma, seed và sprite alpha. Blob Tracker bắt ba vùng và giữ vùng thứ tư. Grain màu có phản ứng với 8 mm, 35 mm, 120 và relative scale. |
| Thiếu kiểm cơ chế | Kiểm riêng RGB Shift Red giữ Blue, Levels input/output, Riso vàng giữ cyan/blue/magenta, Pixel Sort trên xám giữ ngoài threshold, Double Hi-Res 560 vị trí và 16 màu, aperture 3/6 lá giữ tâm focus, Halftone nhiều pha. JPEG có 4:2:0 cục bộ. Chưa mô phỏng lỗi giải mã byte thiếu bằng chứng. |

1.622 lượt giá trị biên và option trên 77 module, kể cả Canvas và asset thử. Đây là kiểm kích thước và exception. Các cột visible và disabled trong log ghi cả trường hợp trường bị khóa. Không suy toàn bộ tổ hợp đều đúng từ kiểm biên. [Bộ test](../../tests) giữ hồi quy các vòng trước và kiểm sao chép 220 graph v4, không cam kết màu của renderer mới giống v4.

## 2 · Inspector và recipe

[Contract 77 module](runs/qa5-13cbc1e-01/contract.json) lưu thứ tự nhóm, widget, key/axis, default, range, option, điều kiện, role, probe và mode. [135 trạng thái panel](runs/qa5-13cbc1e-01/panels5.json) mở graph thử offline, kiểm widget, trạng thái khóa và bề rộng range. 766 field có mặt khi Add, 76 xuất hiện theo mode. [76 Add/Reset](runs/qa5-13cbc1e-01/reset.json) đọc lại một control, so panel và canvas khi reset. Field có phản ứng A/B/A trên fixture không chứng minh biên độ hay đơn vị khớp hãng. Các flag preview không xuất PNG.

- [973 hàng Add gốc](runs/qa5-13cbc1e-01/fields.csv) gồm 154 wrapper và 819 functional. 252 chưa gắn được key. Trong 721 có liên kết, 77 opacity wrapper có quy đổi phần trăm, 633 ứng viên chưa bị đánh dấu khóa và 11 ứng viên bị khóa. Ba hàng khác vừa khóa vừa chưa gắn được. Cột access giữ nguyên bằng chứng. 88 dropdown mới biết một phần option. 47/102 chênh giá trị Add cùng range trong audit cũ chưa đủ để thay recipe.
- [Binding](bindings.json) dùng chữ ký trong module, [xử lý nhóm trùng](../../scripts/field-map.js) dùng ngữ cảnh. Năm Source của Grid Split gắn riêng theo nhóm. Với plate Halftone thiếu header trong panel phẳng, không tự gán theo thứ tự. Các trục XY có key riêng. Stable ID của Raster dùng module, role và key. Chỉ số hàng giữ làm địa chỉ tra lịch sử.
- [10.747 hàng setting](runs/qa5-13cbc1e-01/settings.csv) tách frame đọc được, giá trị local và saved native UNKNOWN. [114 override cũ](../v4/recipe-fields.json) có 80 không biết playhead. [165 ngoại lệ](runs/qa5-13cbc1e-01/review.csv) có 105 tìm được probe local. Chưa đo lại hãng. [Inventory](runs/qa5-13cbc1e-01/inventory.json) ghi yêu cầu capture theo từng ID.
- Thứ tự render 142 preset khớp chuỗi ID đã lưu từ v3. Tách thứ tự UI và thứ tự render từ dưới lên. Trong 832 instance, 12 Frame Drop tắt có chủ đích dù mắt gốc bật. Riêng Shift giữ lựa chọn Noise 9,5% ở Raster, snapshot ghi 100%. Không ép ngược khi chưa biết đơn vị noise và state. Không thấy chênh wrapper blend hoặc archive trong các hàng đối chiếu. Chưa xác minh đầy đủ mask, blend nội bộ, giá trị lưu và asset.
- Pinkish Off-White là footer duy nhất nằm ngoài danh sách Explore, `UNKNOWN_DENOMINATOR` cho panel. 54 effect trực tiếp, 21 chốt seed/trạng thái, Frame Drop bypass, Motion Trails xấp xỉ lịch sử. Không thêm playback. 121 instance dùng vật liệu, film hoặc nguồn tự tạo thay thế, hai dùng font hệ thống.
- Các nhóm mới có wheel, XY, góc, range, segment, pattern tự tạo, grade theo vùng, ma trận màu, bản mực, chọn texture, key/matte, preview focus và aperture. Xem [descriptor](../../app/src/inspector.js) và [điều kiện](../../app/src/spec.js). Chuyển mode giữ giá trị ẩn. Còn dùng select hệ thống cho danh sách dài, hover trên các nút lựa chọn, mũi tên để thử trong select. Touch dùng chọn trực tiếp hoặc hủy picker. Chưa có bản xem trước hover riêng cho mọi menu, cover preset tự chọn hay đủ giao diện chuyên biệt như panel hãng.

## 3 · Luồng sử dụng và hiệu năng

- [Kiểm offline](logs/ci05.log) và [bổ sung](logs/supp05.log) gồm ảnh thả, JPEG, chọn look, chỉnh mask, di chuyển trong nhóm, Undo, Save/Open, relink, phím và nút xuất, IME giả lập, paste event, Crop và mobile viewport. Giữ skin. ⌘/Ctrl+S mở Export, thêm Shift để lưu project. Space Compare và ? là riêng Raster. Chưa thử bàn phím Windows, clipboard OS, IME tiếng Việt thật, Safari hoặc thiết bị cảm ứng thật.
- [Luồng mới](runs/qa5-13cbc1e-01/flows5.json) kiểm hai instance B1 +0,5 và B2 +2 EV sau reload, Update B1 tạo revision 2. Chọn A, đổi sang B trước khi cấp file, scan chỉ vào A. Đây là kiểm lựa chọn đổi trong lúc picker đang mở. Chưa gây đua mọi thời điểm decode, xóa target hoặc đổi document. Curves Tab X→Y, Esc không thêm Undo, đổi midpoint đầu giữ midpoint sau. Swap 4:5→5:4 giữ khóa khi sửa chiều rộng rồi swap lại.
- [Giới hạn](runs/qa5-13cbc1e-01/limits.json) kiểm range kéo một Undo, select Escape/Enter, lưu preset rồi áp và mở lại project 249/250 layer và sâu 8 cấp. Khi không còn chỗ cho wrapper, áp các layer cấp gốc và thông báo. Không có wrapper để Update như một instance thường. [Thay nguồn](runs/qa5-13cbc1e-01/replace.json) 100 lần, 50 Undo, 50 Redo, khay còn đúng một thẻ.
- [Kéo Shift 4K](runs/qa5-13cbc1e-ui/drag.json) dùng lần đo lại sau khi sửa CSS trùng tên pad khiến slider rộng 0. Bỏ phép đo hỏng. 121 di chuyển trong 2,02 giây, 9 draft, p95 từ input đầu đang chờ tới RAF sau khi vẽ draft 283,7 ms, refine 3,79 giây. RAF riêng 0,6 ms không phải độ trễ ảnh. Zoom khi draft ×1,25. Stroke 11, PNG xuất ngay sau thả trùng RGBA canvas đầy đủ 3840×2160. Đo trên Vite, không suy tốc độ cho thiết bị khác hoặc hứa mượt 60 fps.
- [Batch](runs/qa5-13cbc1e-01/batch.json) gồm 20 PNG 3840×2160 qua Exposure +0,6 EV, Gaussian và Noise. ZIP 395.810.773 byte, 20 hash RGBA phân biệt, 89,8 giây đến lưu xong, heartbeat p95 17 ms. RSS đỉnh cộng cây tiến trình Chrome 2.456.272 KiB, có thể tính trùng trang nhớ dùng chung. Chuyển từng Blob sang worker, chia theo tổng payload 512 MiB. Kiểm tách 2 phần với 3 payload nhỏ ở ngưỡng 10 byte, chưa stress nhiều phần 4K. Kiểm A→D→B theo thứ tự ZIP, Esc/Cancel giữ phần đã xong và lỗi riêng. Chưa xác minh prompt cho nhiều lượt tải của mọi trình duyệt.

## 4 · Đối chiếu ảnh và phần còn thiếu

[PNG tải từ Raster so với hai PNG đã có](runs/qa5-13cbc1e-ui/downloads.json) · [Cơ chế và mốc](runs/qa5-13cbc1e-ui/mechanisms.json). Chart 512×512, giữ nguyên file và loại ROI watermark [148,463,365,489) còn 256.502 pixel. Cả hai ảnh hãng đục. Không dùng làm bằng chứng alpha. Bảng ghi Raster trước, mẫu hãng sau.

| Preset | Hình học | Mực và vân | Nhìn thấy |
|---|---|---|---|
| Shift | Viền trung vị 2 / 2 px, khoảng đỉnh xanh 3,60 / 3,67 px | 50.491 / 48.806 pixel tối, 3.152 / 5.642 đoạn tối ngang, độ lệch chuẩn vân 7,86 / 4,61 | Mảng tối liền hơn, vùng sáng mạnh hơn, vân rõ hơn. Trung bình 117,44 / 101,64. Chưa khớp UV từng ô. |
| Abstract Comics | Viền 4 / 4 px | 45.708 / 43.622 pixel tối, 3.255 / 2.894 đoạn, vân 3,87 / 3,77 | Thừa 2.086 pixel tối và 361 đoạn, còn nét phụ trong ô. |

Mốc tối dùng max RGB dưới 64. Hai kết quả trên chart giữ nguyên so với 0.4. Chưa có intermediate PNG hãng để xác định tầng gây sai. Không thay seed hay dùng saturation để bù.

[ARC gốc](../../samples/arc5.png) là artwork tự tạo 320×480 sau [khóa](lock.json). [Ảnh so 0.4 và 0.5 phần 1](runs/qa5-13cbc1e-01/arc-1.png) · [phần 2](runs/qa5-13cbc1e-01/arc-2.png) dùng Node để giữ chung môi trường so. [TIDAL Chrome](runs/qa5-13cbc1e-01/tidal-ui.json) và [ARC Chrome](runs/qa5-13cbc1e-01/arc-ui.json) đều có 12/12 canvas đầy đủ trùng RGBA PNG tải. Mỗi poster có một ca lệch Node là Receipt. Dùng monospace hệ thống Regular, căn trái, size tương đối 0,02, bbox phần đổi do Text trên ARC ở Node là [130,12,203,17). Giữ khác biệt font và raster chữ như một giới hạn.

[96 lượt render](runs/qa5-13cbc1e-01/outcome.json) gồm 12 preset × chart, ORBITAL, TIDAL, ARC × 2 lần. 292 prefix đi từ đáy, bật/tắt riêng tầng trên và khôi phục. 9 prefix không có delta khi đổi mắt gồm Frame Drop và Transform của Polaroid Transfer trên cả bốn ảnh, Bloom của Neon Split trên ORBITAL. Cột dưới là số pixel RGBA đổi so với 0.4 trên cùng máy. Tầng đầu là delta giữa phiên bản Raster, không phải chẩn đoán sai lệch của hãng.

| Preset | Chart | TIDAL | ARC | Tầng đầu thay đổi trên ARC và ghi chú |
|---|---:|---:|---:|---|
| Shift | 0 | 0 | 0 | Giữ vị trí ô và hạt |
| Abstract Comics | 0 | 128.596 | 135.163 | 8 Paper Texture, hai Gaussian riêng và hai lớp OFF |
| Faded Copy | 44 | 0 | 0 | Lưới in nhạt, chữ phụ mất nhiều chi tiết |
| Bad Signal | 0 | 0 | 0 | Sọc dọc mạnh |
| Neon Split | 192 | 0 | 0 | Viền tím và sóng ngang |
| Smudged Scan | 192 | 0 | 0 | Kéo nhòe nửa phải |
| Chromatic Light Streaks | 203.121 | 153.398 | 144.212 | 2 Star Glow, tia sáng tích lũy rõ hơn trên fixture sáng |
| Receipt | 113 | 0 | 0 | Chữ nhỏ dễ vỡ khi qua dither |
| Dry Brush | 256.798 | 128.596 | 150.347 | 11 Paper Texture, vân khác, nhiều nét mảnh vẫn mất |
| Echo | 0 | 0 | 0 | Zoom Blur với Shape và Range → Noise → Curves → Paper Scan |
| Polaroid Transfer | 256.612 | 150.411 | 150.229 | 7 Paper Texture, stock và vật liệu thay thế |
| Abstract Frames | 194.102 | 114.311 | 114.609 | 4 Paper Texture, Frame Drop bypass |

### Capture còn cần

1. Với từng ID trong matrix, dùng cột asks, missing và [hàng field](runs/qa5-13cbc1e-01/fields.csv). Mở Add và Reset trên stack trống, mở mỗi mode, ghi header, option, unit/step, disabled, đọc A/B/A riêng từng trục. Cần Curves Apply, danh sách 8 vị trí Bloom, 12 vị trí Stone, bảng spot ink và mặc định Ink 3, Amount của năm film stock bị khóa, header từng plate Halftone, đầy đủ nhóm nguồn và noise Grid Split. Không gán tên cho vị trí chưa đọc được.
2. Pinkish Off-White cần toàn panel, thứ tự nhóm con, mắt, archive, opacity, mask và nguồn. Các preset khác cần đối chiếu giá trị lưu riêng với snapshot cùng playhead cho từng instance, ghi owner mask, operation, feather, invert, blend nội bộ và asset có quyền. Không ghép frame giữa hàng.
3. Với mỗi preset hoặc module cần ảnh tải thật của chart và ARC cùng SHA đầu vào, crop đầy đủ, kích thước gốc, state, seed và frame chính xác. Lặp 2 lần, kèm ảnh theo từng prefix và tắt riêng tầng nghi vấn. Riêng Shift cần Noise 100% và 9,5% thử riêng cùng control còn lại, pitch từng bản mực và mốc UV. Comics cần trước/sau Threshold, Grid Split, Paper Texture. Echo cần mép từng mask. Receipt cần bbox và font được phép. Với alpha, dùng ORBITAL và fixture RGB ẩn riêng. Không suy gói Free có hoặc không có quyền từ lần không nhận được file ở v4.

### Chạy lại và đọc bằng chứng

Dùng Node 24, Chrome và `npm ci`, `npm test`, `npm run build`. [CI](../../.github/workflows/still.yml) được chạy cục bộ trong clone 13cbc1e có áp các file đang sửa, thiếu ZIP riêng. 62 test ở lượt đầu, sau bổ sung đã chạy lại 66/66. [Log CI](logs/ci05.log) · [test cuối](logs/supp05.log) · [catalog](logs/cat05.log) · [4K](logs/dr05.log) · [hash file](SHA256SUMS). Không chạy Actions từ xa. Bản dựng sạch trùng từng byte với Raster.html. Trên ramp thay thế không có ảnh riêng, hai probe MacPaint Edges và EdgeThreshold không đổi. Cả hai phản ứng trên chart riêng. Không tính ramp thay thế là mẫu hãng.

`npm run qa` tạo run mới. `npm run qa:full` thêm catalog, UI, stress, holdout và kiểm panel. Để tái tạo phần so 0.4, chạy các dòng dưới khi có lịch sử Git và thư mục .private/base04 trống. Bỏ qua bước này thì vẫn có kết quả cục bộ, không có delta baseline.

```sh
mkdir -p .private/base04
git archive 13cbc1e app/src package.json | tar -xf - -C .private/base04
export RASTER_RUN="rerun-$(date +%s)"
npm run qa:full
node scripts/compare-holdout.js
```

Run chính `qa5-13cbc1e-01` lưu engine, catalog và outcome. Run `qa5-13cbc1e-ui` lưu phép đo 4K và chart tải lại khi đã sửa kích thước slider. Không ghép hash từ hai run. Thư mục .private không thuộc bản phân phối. [Kiểm synthetic](../../tests/comparator.test.js) đi từ manifest qua CLI, CSV và HTML. Key gồm run, renderer lock, ID, SHA input, graph, crop, size, seed, frame và repeat. Chỉ full frame đã xác nhận state và 0 byte khác mới ghi PIXEL_EXACT. Có vùng loại trừ và khớp chỉ ghi ROI_ONLY, lệch ghi DIFFERENT, thiếu state ghi APPEARANCE_ONLY, thiếu manifest ghi BLOCKED_REFERENCE. Synthetic có cờ riêng và không cộng vào số hãng.
