# Raster 0.4 · Đối chiếu ảnh tĩnh

Bản làm việc từ `6dad42a` · 22/12/2026 · macOS arm64 · Node 24.22.1 · Chrome 159.0.8154.113. Mở [Raster.html](../../Raster.html) hoặc [tra 220 ID](runs/qa4-6dad42a-01/index.html). Các kết quả dưới đây thuộc [qa4-6dad42a-01](runs/qa4-6dad42a-01/summary.json). Chưa phát hành.

| UX | Control | Recipe | Output |
|---|---|---|---|
| [219 project và 219 PNG tải trong Chrome offline](runs/qa4-6dad42a-01/catalog.json) trên ORBITAL. Frame Drop bị khóa Add. [Các luồng mới](runs/qa4-6dad42a-01/flows.json) | [76 Add, sửa một control rồi Reset](runs/qa4-6dad42a-01/reset.json). [673 control nội bộ](runs/qa4-6dad42a-01/controls.csv) có phản ứng trong ít nhất một ngữ cảnh và lặp lại ổn định. | 142 Explore có panel v3, 1 footer thiếu panel. [114 instance trong 72 preset](recipe-fields.json) có override mới ở factory. [Graph và yêu cầu capture](runs/qa4-6dad42a-01/inventory.json) | [660 phép so preview Worker với PNG](runs/qa4-6dad42a-01/cases.json) không lệch byte RGBA, gồm cả bypass. [12 PNG TIDAL tải từ HTML](runs/qa4-6dad42a-01/tidal-ui.json) trùng canvas. Hai mẫu chart chỉ đối chiếu ngoại hình. **0 ca xác nhận khớp hãng.** |

## Cách đọc bằng chứng

- [Bảng theo ID](runs/qa4-6dad42a-01/matrix.csv) có UX, Control, Recipe, Output. Graph ghi theo thứ tự render từ đáy. [Trạng thái và thứ tự UI v3](../v3/stacks.csv), [mask v3](../v3/masks.csv) và [panel gốc đã ghi](../v3/panels.json) là quan sát. ID instance theo lần xuất hiện, tách hai Gaussian trong Comics. UID phiên editor do Raster tạo. Từng hàng ở [settings.csv](runs/qa4-6dad42a-01/settings.csv) ghi instance, UI, render, frame, display, giá trị cục bộ. Giá trị lưu gốc chưa đọc được vẫn để UNKNOWN. 80 trong 114 override không có playhead xác định.
- [Explore công khai](https://effect.app/explore) có [219 tên duy nhất](explore.json) sau chuẩn hóa. Không thấy thêm, mất hay đổi tên so với 77 effect và 142 preset Explore ở v3. Pinkish Off-White là footer, không coi việc vắng trong Explore là xóa. Không quét lại 142 stack. Không có phép đo panel hãng mới cho toàn danh mục.
- [973 hàng Add](runs/qa4-6dad42a-01/fields.csv) từ v3 gồm 492 liên kết ứng viên, 77 opacity wrapper quy đổi % sang 0–1, 393 UNKNOWN và 11 BLOCKED theo cột binding. [Ánh xạ](../../scripts/field-map.js) khóa bằng ID module và số thứ tự phiên bản v3, đối chiếu nhãn và widget khi gắn vào instance. Cần rà lại nếu UI thay đổi. Widget và thang có thể khác nhau. 88 dropdown chỉ biết giá trị đã hiện, **0 danh sách option đầy đủ đã xác nhận**. Trong 10.747 dòng setting có 4.937 ứng viên, 909 wrapper opacity, 4.846 UNKNOWN và 55 BLOCKED. Đây là đếm liên kết. Số 9.669 UNKNOWN cũ đếm kết quả đối chiếu giá trị, không thể lấy hiệu hai số để tuyên bố tiến bộ.
- [165 ca bất thường](runs/qa4-6dad42a-01/review.csv) giữ A, B, vùng đổi và residual đã ghi. Tìm được probe Raster cho 44/108 NO_RESPONSE, 19/50 RESIDUAL và 1/7 INCOMPLETE. 101 ca còn lại chưa có probe tương ứng. 64 ca có liên kết dùng B và bối cảnh cục bộ, chưa tái hiện cùng thang và frame ở hãng. Cần ghi A₁, A₂, B, A phục hồi trên cùng ảnh, panel trước và sau, kiểm cả các ô không đổi. Đặc biệt thiếu sáu wheel tint, noise và activation Grid Split, các mode VHS/NTSC, bước phá dữ liệu JPEG, mask Scatter, depth Perspective, Blend If và các dải mực Riso. Lọc UNKNOWN/BLOCKED trong CSV để xem từng ID, lần xuất hiện và trường. Không coi các nút có phản ứng là đã khớp.
- LOCAL_PASS dùng ngưỡng 0 byte khác nhau trên đường lossless cục bộ được nêu trong từng ca. REFERENCE_PREVIEW chỉ có UI lịch sử. APPEARANCE_ONLY là ảnh thật chưa biết đủ state. BLOCKED_REFERENCE là thiếu PNG hoặc trạng thái cần thiết. Chỉ đánh PIXEL_EXACT khi đã xác nhận cùng state, cùng kích thước, so đủ mọi pixel RGBA và sai khác bằng 0. So một ROI, thumbnail, JPEG hoặc hai lần chạy Raster không xác lập điều đó.
- [Comparator](../../scripts/measure.js) nhận mọi ID và kích thước, đo RGBA, alpha, vùng chọn, centroid và năng lượng cạnh, màu, vân và ảnh diff. Vùng mốc chuyên biệt chỉ dùng cho hai preset trên chart. Khóa ảnh theo ID, SHA-256 input, hash graph, kích thước, run, seed, frame và repeat. Đường dẫn phân cấp có hậu tố hash. Các PNG thô và diff của lượt đo nằm ngoài bản phân phối. Sheet minh họa gộp nhiều ca, có nhãn phiên bản, không phải ảnh đo. [Test comparator](../../tests/comparator.test.js) dùng Echo, hai nguồn và trường hợp manifest biến mất.

## Kết quả ảnh

Thử UI Free với Faded Copy trên chart 512×512, chọn PNG và Export media. Trong cửa sổ quan sát khoảng 4,2 giây không nhận sự kiện tải hoặc file PNG. Không thấy thông báo đủ để xác định do gói hay do trình duyệt. Ghi PREVIEW_ONLY. Không mua Pro, không lấy mã hay asset của hãng.

[Hai ảnh chart cũ so với file tải thật từ Raster](runs/qa4-6dad42a-01/downloads.json) đều đục. Không sửa bản gốc. Loại hình chữ nhật [148,463,365,489) theo x₀,y₀,x₁,y₁, còn 256.502 pixel. Không dùng hai ảnh để kết luận alpha. Mỗi cặp số ghi Raster trước rồi mẫu hãng.

| Preset | Độ rộng lưới trung vị | Tối và đoạn tối ngang | Dấu hiệu khác |
|---|---|---|---|
| Shift | 2 / 2 px | 50.491 / 48.806 pixel, 3.152 / 5.642 đoạn | Khoảng đỉnh xanh 3,60 / 3,67 px. Pixel màu 131.573 / 131.534. Trung bình RGB 117,44 / 101,64. Độ lệch chuẩn vân 7,86 / 4,61. Diện tích màu gần nhưng mảng mực liền hơn và giấy gắt hơn. |
| Abstract Comics | 4 / 4 px | 45.708 / 43.622 pixel, 3.255 / 2.894 đoạn | Dư 2.086 pixel tối và 361 đoạn. Vân 3,87 / 3,77. Vẫn có nét phụ trong ô. |

Pixel tối khi max RGB < 64, pixel màu khi max−min > 32. [Phân tầng Raster](runs/qa4-6dad42a-01/mechanisms.json) ghi UV, mask và mốc. Trên chart đầy đủ của Comics, sau Threshold có 729 đoạn tối, sau Grid Split có 2.842, sau Gaussian thứ hai có 2.839 và sau Paper có 3.281. Đây là quan sát nội bộ, chưa xác định tầng sai so với hãng. Cần PNG hãng từng prefix, giữ hai layer OFF, kèm tọa độ mốc UV và mật độ mực. Shift và Comics không đổi đường render chart để ép số.

### Holdout mới TIDAL

[Poster gốc 320×480](../../samples/tidal4.png) được tạo sau [khóa](lock.json). Kích thước 384×512 trong ghi chú khóa là poster cũ. [Sheet 1](runs/qa4-6dad42a-01/tidal-1.png) và [sheet 2](runs/qa4-6dad42a-01/tidal-2.png) so 0.3 bên trái và 0.4 bên phải bằng Node. [72 ca](runs/qa4-6dad42a-01/outcome.json) gồm 12 preset × TIDAL, ORBITAL và chart × hai lần render. Mỗi cặp ổn định khi giải mã. 219 phép bật/tắt một instance rồi khôi phục trên các prefix, ghi box và số pixel đổi/giữ nguyên. Các box mô tả kết quả, chưa có ROI kỳ vọng từ hãng cho mọi lớp.

| Preset | Tầng đầu khác 0.3 trên TIDAL | Pixel đầu ra đổi | Đọc ảnh và giới hạn |
|---|---|---:|---|
| Faded Copy | 1 Gaussian Blur | 25.293 | Screen, aspect −1,16, radius 4,31. Đen giảm 16.499 → 5.510. Nền thoáng hơn, nét nhỏ dễ bị nhạt. |
| Receipt | 2 Text | 546 | Đã thay bằng ORDER RECEIPT #3498 và Regular. Đổi 261 pixel tại tầng Text trong [130,12,203,17). Chữ rất nhỏ. Dùng monospace hệ thống, chưa xác minh align và thay Iosevka. Node và Chrome khác 72 pixel ở [133,8,205,14) trên ảnh cuối. PNG Chrome khớp canvas Chrome. |
| Smudged Scan | 1 Motion Blur | 95.259 | Tiêu đề bên trái rõ hơn, vệt dồn sang phải. Hai gradient Smooth rộng 0,12 và 0,40. Gán mask vào từng chủ sở hữu là giả định. |
| Neon Split | 1 Levels | 121.425 | Phân bố tím và sáng thay đổi. Smooth 0,30 ở 90°. Cần ảnh riêng của từng mask và operation. |
| Bad Signal | 3 Motion Blur | 5.364 | Đen tăng 27.988 → 32.608. Blur/Sharp ở tầng 5 dùng Strength +5 cho Blurriness −5, Threshold 1 và Ringing 0,28. |
| Chromatic Light Streaks | 4 Film Grain | 153.201 | Hạt thay đổi trên gần toàn khung. Giữ cờ archived. Star Glow tầng 2 không phản ứng trên cả ba ảnh. |
| Polaroid Transfer | 2 Color Grading | 131.274 | Giấy vàng đậm hơn, nét xanh xám. Transform tầng 4 không đổi ảnh ở các giá trị hiện tại. Hai Layer Mix dùng vật liệu thay thế. |
| Dry Brush | 4 Gaussian Blur | 2.969 | Vẫn gần như chỉ còn giấy và vài vệt hồng. Chưa đạt mức giữ chi tiết hữu ích trên poster này. |
| Shift, Abstract Frames, Abstract Comics, Echo | Không đổi | 0 mỗi preset | Giữ cấu trúc. Echo dùng Zoom Blur với Shape và Range, Noise, Curves, Paper Scan. Frame Drop ở Abstract Frames luôn bypass. |

Có 10 prefix không đổi gồm ba Frame Drop, ba Star Glow, ba Transform và Bloom của Neon Split trên ORBITAL. Ngoài ra Pixel Sort mặc định không đổi poster cũ dù test vùng chọn có sắp xếp. Cần mẫu threshold, transform và vùng sáng chủ đích để cô lập. **Chưa có PNG hãng cùng trạng thái trên holdout để xếp hạng preset nào sát hơn.** Cần hai lần xuất mỗi ảnh từ stack trống, SHA gốc, full crop, seed, playhead, trạng thái lưu, mode, mask, asset, opacity và PNG đến từng tầng đầu tiên lệch. Yêu cầu cụ thể theo ID nằm ở Chi tiết trong bảng tra.

## Engine và kiểm thử hành vi

- [11 ca đỏ trước sửa](runs/qa4-6dad42a-01/red.log), [50 test sau sửa](runs/qa4-6dad42a-01/unit.log). Đã tái hiện lỗi RGB ẩn ở Dither, Bevel, Emboss, VHS, NTSC. Đổi RGB trong suốt không còn thay đổi pixel đục ở năm ca. Giữ hồi quy Threshold, Riso, Paper Texture, bypass, logo alpha và nền đen/trắng. Endpoint Color Dodge/Burn theo [W3C](https://www.w3.org/TR/compositing-1/#blendingcolordodge).
- Đếm lại từ dữ liệu có 65 Gaussian ở 48 preset, 22 blend nội bộ khác Normal. Đã tách opacity và blend khỏi wrapper, thử xung trên hai trục. X/Y dùng hệ số nghịch đảo theo 2 mũ nửa aspect. 30 Blur/Sharp và 18 Motion Blur có override. Đã thử cạnh xiên, ramp, ringing, chiều vệt, mask nội bộ và Box. Zoom Blur kiểm cả độ trải mẫu và trọng tâm dọc vệt.
- Color Grading có Oklab, 5 vùng EV và 4 pivot riêng. Giữ L trước clipping cho tint, exposure vẫn thay sáng. Điểm chuyển, độ mềm và thang là quyết định Raster. Giới hạn gradient 64 stop, có kiểm Curves phi tuyến. Mask Smooth độc lập với Reflected. So 10/50/90% trên dải 1.001 mẫu, kiểm vùng giữ nguyên với invert và giao/trừ.
- Dither có swatch độc lập và Adaptive. 23 pattern cho 23 đầu ra riêng trên ramp. Riso có bản D, solo và lệch đăng ký, trọng số RGB chưa tương đương sáu dải hue. Halftone trên ảnh phẳng mới 240×360 cho pitch 12 → 6 px khi đổi Frequency. Khi tăng riêng K Coverage, pitch vẫn 12 px, phần mực 31,25% → 42,36%. Dịch bản 1–5 px giữ diện tích vùng đo. Kiểm pha nét nhỏ riêng.
- JPEG Glitch dùng DCT 8×8, YCbCr, bảng lượng tử độc lập và mismatch khi bảng bị đổi và có dequantization. Đây là mô phỏng, không sửa bitstream JPEG. Pixel Sort tách bề ngang lấy khóa và chiều dài đoạn, có dải màu và bước patch. Apple II có ba mode cục bộ, palette chưa xác minh với hãng. Grid Split có merge hai chiều, UV, stroke và seed riêng. Elastic Grid có biên cố định và noise. Swirl có sóng và pha, Perspective dùng phép chiếu trước bốn góc. Đây là cơ chế độc lập.
- Film Grain kiểm tỉ lệ trên hai kích thước. Kiểm Scatter với PNG tự tạo, key và bóng đổ, Blob Tracker với hai vùng, nhãn và hai kiểu đường. Stock, giấy và texture là thay thế có chủ đích. Không có font, LUT hoặc scan gốc. Xem [bộ test mới](../../tests/v4.test.js) và [nguồn poster](../../scripts/holdout4.js).

## UX và hiệu năng

[Log UI](runs/qa4-6dad42a-01/ui.log) và [bảng phím](../v3/shortcuts.md). Shift-click chọn dải hai chiều, Esc hoặc click trống bỏ chọn. Update B chỉ cập nhật nhóm B, Duplicate và lưu toàn stack là hai lệnh khác. Đã kiểm focus eye, fold, Esc menu mask, relink về đúng mask, tap lại trên mobile để randomize, Cancel và Apply một Undo. Đã thử save, mở lại, đổi nguồn giữ crop, reorder theo UID, so PNG qua phím và nút. Clipboard và IME dùng sự kiện mô phỏng, mobile dùng viewport Chrome. Chưa thử Windows, điện thoại thật và Safari. Đã kiểm chuyển bản sao 220 graph v3 và hai file mẫu Echo, Shift v3. Giữ nguyên giá trị tham số đã lưu, roundtrip thành công. V1–v3 mở bản sao sau cảnh báo, không đảm bảo giữ hình cũ.

| Ca trên máy thử | Kết quả | Phạm vi |
|---|---|---|
| [4K liên tục](runs/qa4-6dad42a-01/drag.json) | 118 lần di chuyển trong 2,001 giây. p95 tới RAF 0,8 ms, p95 draft 291,6 ms, refine 3.373,4 ms. PNG bấm ngay khớp ảnh cuối với Stroke 11. | Chrome qua Vite. RAF không phải thời gian xuất hiện ảnh. Có tải đồng thời, refine vẫn chậm. |
| [100 Replace](runs/qa4-6dad42a-01/replace.json) | Một thẻ còn lại. RSS 973.952 → 1.008.960 KiB sau Replace → 1.016.672 KiB sau 50 Undo và 50 Redo. | Cùng dữ liệu ORBITAL dưới tên khác nhau. RSS tổng cây Chrome có thể đếm trùng, chưa chứng minh không rò heap. |
| [20 ảnh 4K](runs/qa4-6dad42a-01/batch.json) | 20 PNG 3840×2160 khác nhau trong 17,602 giây. Từ ảnh cuối tới lưu ZIP 75,3 ms. Nhịp đo 16 ms có p95 17 ms, max 23,8 ms. RSS từ 969.120 tới đỉnh 1.526.736 KiB. | Ảnh màu phẳng, Exposure +0,60 EV. ZIP 1.723.625 byte. Đóng gói theo stream ở worker, chia phần theo ngưỡng 512 MiB dữ liệu. Chưa thử vượt ngưỡng, blob và liên kết tải còn giữ trong phiên. |

## Chạy lại

Dùng Node 24, npm và Chrome desktop. [CI](../../.github/workflows/still.yml) đã thêm, chưa chạy trên GitHub. [Lượt sạch trên máy](runs/qa4-6dad42a-01/clean.log) bắt đầu bằng bản sao chỉ chứa source, samples và chỉ mục QA cần thiết, không mang node_modules, HTML, ZIP hoặc ảnh riêng. Phiên trước ngắt khi kiểm offline, đã chạy lại trọn bài đó và các bước tiếp. HTML build lại trùng byte. Thiếu manifest tạo BLOCKED_REFERENCE mới. Các bảng v3 không bị ghi đè.

```sh
npm ci
npm test
npm run build
npm run e2e
npm run offline
node tests/editor.js --offline --keys
node tests/editor.js --offline
npm run flows
npm run qa
```

Mỗi lần chạy `npm run qa` hoặc `npm run qa:full` dùng một thư mục mới trong runs. Dùng `qa:full` sau build cho thêm tải toàn catalog, Reset, drag, stress, prefix, TIDAL. Đo RSS dùng công cụ hệ thống trên macOS. Muốn so 0.3, trước lượt full hãy trích riêng source nội bộ trong checkout có commit gốc. Dùng tên run mới và thư mục baseline trống.

```sh
mkdir -p .private/v3-base
git archive 6dad42a app/src package.json | tar -xf - -C .private/v3-base
export RASTER_RUN=local-comparison-01
npm run qa:full
node scripts/compare-holdout.js
```

Bộ riêng nếu có đặt tại `effect-still-codex-handoff-v2-qa/`. Không cần để dùng app, build, test hay so Worker. Khi thiếu, bỏ đối chiếu native và poster riêng. [440 lượt ảnh chart và poster](runs/qa4-6dad42a-01/renders.json) của lượt chính có giải mã PNG và kiểm graph lưu/mở lại trên chart. [Các ca TIDAL](runs/qa4-6dad42a-01/outcome.json) dùng poster tự tạo. Không dùng ảnh thay thế để tính khớp mẫu hãng.
