# Raster 0.8 · Kiểm chứng ảnh tĩnh

22/12/2026 · macOS arm64 · mốc Git 31a17e4 · [HTML offline](../../Raster.html) · [Ma trận UX / Control / Recipe / Output](runs/qa8-31a17e4-04/index.html) · [CSV](runs/qa8-31a17e4-04/matrix.csv) · [Ảnh qua các phiên bản](history/index.html) · [Timing](timings.md) · [File đã đổi](changes.txt).

**Phạm vi kết luận.** Engine chạy cục bộ. 143 preset Match vẫn là xấp xỉ. Đã so PNG Effect.app của 5 preset và 2 effect trên PRISM. Không có preset nào đã xác minh đủ state của hãng. Không có ảnh xuất toàn khung nào được xác nhận PIXEL_EXACT với hãng. Không chạy thêm lượt tải hàng loạt trên Chrome của người dùng.

## Mở lại look cũ

Chọn **Raster Original · v1 recipes** rồi thêm **Teal and peach**, hoặc mở [project có Portrait7](../../samples/Teal-Original-v8.project.json). [Preset riêng](../../samples/Teal-Original-v8.preset.json) chỉ lưu stack. Chọn lại **Effect.app Match · approx.** để duyệt công thức hiện tại. Đổi thư viện giữ nguyên stack đang chỉnh.

![So cùng Portrait7](history/focus.png)

[12 trang](history/index.html) chạy đúng source code của 7 commit, thêm hai cột v8 trên Portrait7 96×128. [Graph hash và RGBA](history/index.json) là dữ liệu trước khi ghép sheet. Không dùng JPEG để đo. Hình phóng ở trên chạy riêng ở 180×248. Original chuyển 142 công thức v1 sang renderer 8. Dry brush xuất hiện sau v1. Trên ảnh nhỏ 70/142 Original trùng v1, 72 còn lệch. Ví dụ Riso Original mất phần hồng ở mặt và áo, dù Shift đã lấy lại bố cục ô kiểu cũ. Không có xếp hạng đẹp nhất.

Teal Original giữ RGB Curves Legacy, Gaussian radius 3 opacity 0.18, Grain 0.19 chroma 0.20 RelativeScale false và Paper Scan 0.22. Da và nền vàng dịu hơn, vùng tóc bớt đen so với Match. RGBA trùng v1 trên Portrait7, Night7 và Kite6 ở kích thước gốc. ORBITAL khác 14.000 pixel có alpha 0, không khác sau ghép nền đen hoặc trắng. Teal Match giữ kết quả 0.7 trên cả bốn. [Chrome offline](offline8.json) kiểm thêm chọn profile, chỉnh, lưu, mở và tải PNG.

Khi chuyển bản sao qua bộ đọc graph v8, số kết quả trùng renderer tương ứng ở 96×128 là v1 70/142, v2 79/142, v3 85/143, v4 93/143, v5 113/143, v6 142/143, v7 143/143. Đây là phép thử graph tạo từ recipe, không bao quát mọi project tự sửa. Giữ bản gốc. Có cảnh báo khi mở bản cũ. Dither Luma cũ chuyển sang Indexed, Adaptive cũ dùng Adaptive v7. Curves cũ giữ Legacy. Source, crop và scan vẫn theo project.

## Bằng chứng và độ phủ

| UX | Control | Recipe | Output |
|---|---|---|---|
| 219 lượt project + PNG offline trên ORBITAL. Frame Drop chỉ bypass | 76 Add/Reset, 855 trường Raster thử qua browser. 851 PNG trùng Worker, 4 chỉ phục vụ preview | 77 effect, 142 Explore, footer Pinkish Off-White. 832 instance có panel v3, 833 trong app | 660 lượt Worker so PNG. 220 ID qua 2 ảnh mới, 910 tầng mỗi ảnh |
| Thử Inspector của Shift và Gameboy Camera, Undo, chọn profile và mở lại Teal | 111 slot Curves, 17 slot Dither. 973 dòng Add lịch sử, 256 chưa ánh xạ | 10.747 dòng setting lịch sử, 3.902 UNKNOWN, 176 BLOCKED. Chưa có danh sách option đầy đủ cho 88 dropdown | 7 cặp PRISM xuất lặp, 2 PNG chart Curves giả thuyết và 2 chart cũ. Không có prefix native cho 5 preset |
| KITE và TIDAL mỗi ảnh 17 lượt preview đầy đủ trùng PNG tải thật | Trong 855 ca có 58 ca Chrome khác Node, 25 ca khác trong 304 lựa chọn. Còn 2 ca chỉ để migration ở tập lựa chọn | 54/143 Match thay đổi trên Portrait7 so v7, 26 thay đổi hơn 90% pixel. Curves và Dither thay đổi khi Add | Receipt khác Node trên cả KITE và TIDAL. Không dùng Node làm chuẩn chung cho mọi browser |

[Summary](runs/qa8-31a17e4-04/summary.json) · [Inventory và yêu cầu capture từng ID](runs/qa8-31a17e4-04/inventory.json) · [Fields](runs/qa8-31a17e4-04/fields.csv) · [Settings](runs/qa8-31a17e4-04/settings.csv) · [Thứ tự từng instance](runs/qa8-31a17e4-04/instances.csv) · [Provenance](runs/qa8-31a17e4-04/trace.json) · [Khác biệt renderer](runs/qa8-31a17e4-04/renderer-review.json). Số control Raster không đại diện mẫu số của hãng. Cột frame từ panel, saved UNKNOWN khi không đọc được dữ liệu lưu. Hai lần xuất liên tiếp cùng một lần áp chỉ kiểm độ lặp tại trạng thái đó.

[Stages](stages.json) khóa SHA nguồn, kích thước giải mã, graph, material, crop, seed, frame, version và repeat. Trên [PRISM](../../samples/prism8.png) và [LINE](../../samples/line8.png) đo từng effect riêng với Normal 100%, bỏ mask và bật lớp, rồi đo từng prefix theo thứ tự render với trạng thái recipe. So A/A, kiểm vòng PNG, so hash lớp bọc và ghi tầng đầu lệch **so với v7**. Mỗi ảnh có 54 preset và 2 effect khác. Trường native ở đây chỉ nói về chứng cứ từng tầng. [Đo bổ sung](runs/qa8-31a17e4-04/outcome.json) có 170 lượt lặp trên 5 ảnh, 570 prefix, 16 prefix không thay đổi vùng đo. [NIGHT](runs/qa8-31a17e4-04/night7.json) là hồi quy sau khóa, 4 look, 8 lượt tải qua save/open. LINE là logo alpha riêng của vòng này. KITE và NIGHT đã từng dùng ở vòng cũ.

## Curves

Add và Reset nay là bốn đường chéo. Trước đây Add có Master S-curve. Dùng spline cubic tự nhiên với đạo hàm bậc hai ở hai đầu bằng 0, giữ giá trị biên ngoài miền. Hợp Master rồi từng kênh ở sRGB mã hóa, giữ số thực giữa hai bước và lượng tử tại đầu ra. [Plateau](knots.json) ở 64, 96, 128, 160, 192 cho 127, 140, 128, 117, 130 khi làm tròn, đúng 5 số đọc đồ thị. Nội suy native vẫn chưa xác định.

[Hai PNG chart](native-curves.json) 512², chỉ đo y < 432. File không hậu tố phù hợp Reset, 0/221.184 pixel khác. Với file (1), giả thuyết Master 50→75 và Red 50→25, G/B identity, Normal 100% cho 153.236 pixel khác, sai số tuyệt đối trung bình RGB 0,756 / 0,129 / 0,129 mức, cực đại 4 / 1 / 1. Legacy là 2,826 / 2,326 / 1,886. Đảo thứ tự cho sai số đỏ 16,775. Linear cho 17,139. Lượng tử trung gian 8 bit cho 1,006. LUT 16 mẫu cho 0,653 ở đỏ, 64–4096 gần kết quả liên tục. Không chọn LUT theo một ca chưa biết tọa độ thật. Cần ảnh panel ngay lúc tải, xuất Master riêng, Red riêng và ghép cả hai với cùng SHA.

111 slot trong 71 preset so bốn đường theo tọa độ panel. 77 khác số điểm, 32 khác vị trí, 2 trong ngưỡng 0,51 điểm phần trăm mỗi tọa độ. Nút **Try observed knots · approx.** cho thử từng slot rồi Undo. Không ghi bản đo vào preset mặc định.

## PNG từ giao diện Effect.app

[Manifest](prism-manifest.json) · [Số đo và hash tải thật hai phía](prism-reference.json). PRISM 107×151, stack trống cho mỗi ID, không crop, 2 lượt PNG mỗi phía. Hai file prism8-effectapp.png và prism8-effectapp (1).png là cặp **Curves Add**, khác cặp chart ở trên. 14 file hãng có 7 cặp trùng nhau theo SHA trong từng cặp. Giữ nguyên tệp. Chỉ đo 13.910 px với y < 130 để loại watermark. Các cột mũi tên đi từ hãng sang Raster. Tối tính theo luma < 64. Biên ngang đếm cặp pixel kề có chênh luma > 45.

| ID | Pixel khác | Tối | Biên ngang | Khác biệt trên PRISM |
|---|---:|---:|---:|---|
| Curves Add | 0 | 4181 → 4181 | 257 → 257 | Giữ màu trong vùng đo |
| Dither Add | 11702 | 3308 → 2352 | 1034 → 444 | Ít chuyển sáng tối gắt, 15 màu xuất hiện so với 16 |
| Teal and peach | 13910 | 3500 → 4575 | 107 → 460 | Tối hơn, thiên lạnh và nhiều cạnh sắc |
| Faded copy | 13910 | 177 → 671 | 4288 → 2028 | Tông thấp hơn, ít biên nhỏ, màu tách mạnh hơn |
| Riso print | 13910 | 1826 → 5515 | 277 → 1907 | Xanh, tối và nhiều vệt tương phản |
| Shift | 12897 | 3476 → 3985 | 1059 → 1313 | Nhiều biên và vùng tối hơn |
| Abstract comics | 13508 | 8039 → 7668 | 1462 → 1280 | Ít đen hơn trên ảnh này |

[Chart cũ](runs/qa8-31a17e4-04/downloads.json) có ROI riêng, đếm đen bằng max RGB < 64. Shift có bề dày guide trung vị 2 px cả hai, khoảng đỉnh xanh 3,67 → 3,60 px, độ lệch chuẩn texture 4,61 → 7,86. Comics có guide 4 px cả hai, 43.622 → 45.708 pixel đen, số đoạn đen 2.894 → 3.255. Không suy kết quả này cho mọi khổ. Chưa có cặp dọc cùng trạng thái. Cần PNG từ đáy lên, nhất là sau Grid Split, trước và sau Threshold, Halftone và giấy nếu có. Chưa cô lập được tầng gây lệch so hãng.

## Dither, in và vật liệu

- [Dither live](runs/qa8-31a17e4-04/dither-live.json) ghi Add cùng min/max/step. Adaptive 18 màu, mã pattern 0, distance 2, strength 2, gamma 1,6, bước 2 px. 17 instance trên 16 preset có giá trị số khớp quan sát trước, 13 khác bước Raster. Nút **Try measured step** thử các trường số quan sát được mà giữ palette, pattern, distance. Mã pattern 0–22 và distance 0–2 chưa giải được đầy đủ. Bayer và Perceptual là lựa chọn độc lập.
- Luma chọn theo độ sáng, Indexed giữ thứ tự nghệ thuật. Trên ramp Crystals của phép này số bước giảm là 0 so với 9. Adaptive mới dùng histogram 5 bit, median cut có trọng số alpha. Với PRISM không có chuyển màu bên trong ô 2×2 ở cả hai. Thử chẩn đoán bằng dãy màu đọc từ panel giảm sai lệch 11.702 → 6.466 px khi giữ Perceptual. Không đưa dãy này vào app. Chênh còn lại cần thử từng pattern, distance, gamma và bước 1–4 với palette cố định.
- [Film](runs/qa8-31a17e4-04/film.json) và [test](../../tests/v8.test.js) tách 13 profile theo đáp ứng tone và màu. Đây là mô hình cục bộ. Chưa có ảnh native theo từng stock. Riso bỏ tính lại mật độ và noise theo từng kênh, bỏ plate tắt. Vẫn cần ramp xám, hue patches, PNG từng plate, ghép cặp, grain tắt/bật với seed cố định.
- 95 slot dùng 38 định danh vật liệu, chia theo Fibres, Deckle, Dust, Scratches và Cotton do Raster tạo. RGBA nguồn độc lập với blend trong nhóm mới. Giữ đường legacy cho bản cũ. Không tăng opacity bù texture. Muốn cô lập sai lệch cần cùng ảnh trước và sau từng Layer Mix trên màu phẳng và trên artwork, kèm fit, tile, scale, blend, opacity và seed. Không cần lấy asset hãng.

## Contract và hiệu năng

[Contract 77 ID](contracts.json) kiểm 37×23 và 256×32 với ramp, RGB, biên, alpha và hai RGB ẩn. Không có pixel hiện đổi vì RGB ẩn, bypass và opacity 0 giữ RGBA. Đo 1.244 biên số tại mode Add, 916 thay đổi, 328 không đổi gồm cả trùng default và phụ thuộc mode. Đây là phép thử bất biến và lặp, chưa chứng minh mỗi giá trị đúng công thức hãng. [Phép đo cơ chế](runs/qa8-31a17e4-04/mechanisms.json) và [test riêng](../../tests/v8.test.js) bổ sung các kỳ vọng độc lập.

PNG 8 bit RGB/RGBA phù hợp đi đường thẳng để tránh vòng nhân rồi chia alpha. Ảnh có profile cần quản lý màu qua browser, canvas sRGB. [7 mảng màu](color.json) PNG sRGB và Display P3 có iCCP trên Chrome 159 có sai số max 0, ngưỡng lần lượt 0 và 2 mức. Không suy rộng cho mọi ICC, HDR hoặc browser. PNG xuất giữ RGBA8 của buffer, JPEG ghép nền. Downsample dùng alpha premultiplied. Sửa lỗi dùng Uint8Array thay vì clamped ở cache và đổi scale tọa độ giấy một lần. [GPU](gpu.json) chỉ phục vụ draft trên đường hỗ trợ, các ca đo khác CPU tối đa 1 mức, không lệch alpha. Không đòi draft thu nhỏ trùng byte PNG.

[Timing chi tiết](timings.md) · [v7](before.json) · [v8 cùng recipe](final.json) · [v8 recipe mới](factory.json) · [4K browser](browser-after.json) · [Lặp lại](recheck/browser-after.json). Cache tìm prefix sâu nhất trước khi ghi, đếm một lần cho các alias và giữ ảnh trước layer đang chỉnh. 4K Riso cùng recipe, warm 43,13 → 10,32 giây, sửa cuối 43,16 → 0,98 giây. Faded warm 11,50 → 6,71 giây, sửa cuối 12,72 → 2,96 giây. Một lần warm mỗi ca 4K. Bộ nhớ cache scan giải mã tối đa 64 MiB, không phải giới hạn RAM cả tiến trình. Export chờ full đúng state đang tính. [Tải ngay khi thả](runs/qa8-31a17e4-04/drag.json) trùng RGBA settled. [Tạo blob và tải](runs/qa8-31a17e4-04/latency7.json) và [render/encode CPU](runs/qa8-31a17e4-04/bench.json) đo riêng. Abstract Comics 4K vẫn mất gần 11 giây CPU trước encode.

Dither mới từng tìm màu bốn lần cho ô 2×2. Tái sử dụng RGB đã lượng tử trong ô và giữ alpha từng pixel. [640 ca](dither-reuse.json) không khác RGBA. Cold Chrome 4K trung vị ba lượt 1.043,7 → 286,0 ms. Bộ lặp khi tải máy giảm cho 289,5 ms, Shift 2.308,9 ms so với 2.921,5 ms khi chạy đồng thời. Các hash của cả 7 cấu hình không đổi giữa hai bộ. Dither 0.7 dùng palette khác nên không tính vào kiểm tối ưu thuần.

## Kiểm lại

Dùng Node 24 và Chrome. Không cần bộ ảnh riêng để build, chạy editor và kiểm local.

```sh
npm ci
npm test
npm run build
npm run e2e
npm run offline
node tests/editor.js --offline --keys
node tests/editor.js --offline
node tests/profile8.js
node tests/color8.js
node scripts/contracts8.js
npm run qa
RASTER_PARALLEL=1 npm run qa:full
```

[111 test](logs/test.log) · [Build](logs/build.log) · [Bản sao sạch](logs/clean-final.log) · [QA tổng chạy lại](logs/resume.log) · [Khóa renderer](lock.json) · [Hash file](runs/qa8-31a17e4-04/build.json). Bản sao sạch tạo từ Git và áp các file đã sửa, không có QA riêng, npm ci, test, build, cmp HTML, E2E, offline, phím, editor, profile và QA cơ bản. QA tổng chạy tại workspace, gồm batch một và nhiều phần, Undo, relink, mobile, catalog, holdout, giới hạn và kiểm tải. Vite cảnh báo chunk chính lớn hơn 500 kB. Chưa kiểm Safari, Windows hay máy ít RAM.

Để dựng lịch sử cần đủ 7 commit Git và chạy `node scripts/history8.js` trước `node scripts/stages8.js` và `node scripts/bench8.js before`, `final`, `factory` theo từng pha. `node scripts/curves8.js` và `node scripts/native8.js` chỉ so khi có PNG riêng đã tải. Không có script điều khiển tải từ hãng. Dùng cùng RASTER_RUN của QA vừa chạy cho `node scripts/diagnose8.js`, `node scripts/supplement8.js`, `node scripts/round3.js` khi có đủ dữ liệu cùng khóa. Supplement từ chối sai graph, SHA hoặc renderer. [Log trước gián đoạn](logs/full.log) và run đuôi 03 là dữ liệu chưa hoàn tất. Chỉ dùng run 04 cho kết luận cuối. Không có thao tác deploy.
