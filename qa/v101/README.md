# Raster 1.01 · 23/12/2026

**Bản bảo trì sau 59e7dab** · [Bốn lỗi engine, so ảnh và kiểm tương thích](fidelity.md). Số liệu bên dưới ghi lại baseline 1.01 trước bảo trì.

[App offline](../../Raster.html) · [Tra 221 ID](index.html) · [Ma trận CSV](matrix.csv) · [Trường trong preset](fields.csv) · [Từng graph và hash prefix](ledger.json) · [Kết quả và danh sách preset phụ thuộc từng effect](summary.json)

Bản làm việc trên `6c76480e87ef1d8699fabcde25ecdfc59b8b16a3`, graph 11, gói npm 1.0.1. SHA-256 của HTML `71942184af9ce50299f18f44f91881092d99455f00ff9113dc6fa33b355c6665`. Đây là hash bản làm việc, SHA Git là mốc gốc. [Khóa engine 1.01 ban đầu](runs/release101-6c76480/lock.json) · [Log theo thời gian](logs/run.txt) · [CORE](runs/release101-6c76480/core.json) · [NATIVE](prism-reference.json)

## Đọc kết quả

- **CORE** so nội bộ Raster. Đã chạy 77 Add kể cả Frame Drop bypass, 143 preset tham chiếu và 1 Original thêm riêng. Ba ảnh OFFSET, ORBITAL và ATLAS3 cho 663 lần so preview đầy đủ và PNG giải mã bằng worker, đều khớp RGBA. [Kết quả](runs/release101-6c76480/workers.json). Trên chart và poster riêng, 442 lần encode/decode không sai byte, 221 lần A→B→A lưu và mở graph khớp. [Từng ảnh và thời gian](runs/release101-6c76480/renders.json).
- **NATIVE** dùng 14 PNG PRISM lịch sử được kiểm hash, hai lượt cho mỗi ID, ảnh 107 × 151, chỉ đo hàng 0–129, 13.910 pixel. [Manifest](../v8/prism-manifest.json) · [Đo từng vùng và prefix](quality.json). Hai PNG chart riêng cho Shift và Abstract Comics có state chưa biết, loại ROI watermark riêng theo [lần tải Raster trên chart](runs/release101-6c76480/downloads.json). Giữ ảnh hãng nguyên vẹn ở kho QA riêng. Sheet có ảnh gốc nằm cục bộ tại `.private/v101/Native-10-101.png`, không đóng gói vào app, Git hoặc ZIP.
- **Giới hạn**. Editor công khai [Effect.app](https://effect.app/) yêu cầu đăng nhập khi export trong phiên [Chrome](logs/panel.log). Không tải PNG native mới hoặc vượt cổng đăng nhập. 219/220 card mở được, gồm 77 effect và 142 preset. [Pinkish Off-White](logs/retry.log) không tìm được khi thử lại. [909 panel theo thứ tự UI](live.json) · [input và mode text](readback.json). Giá trị tại playhead, giá trị đã lưu của hãng và mặc định Add là ba trạng thái riêng biệt. Không ghép phiên cũ và mới. Nhãn Archived, tên layer tùy chỉnh và timestamp vẫn nằm trong hồ sơ.
- 213/220 ID chưa có PNG PRISM tương ứng, gồm 75 effect và 138 preset. 5/143 preset có PNG ngoại hình, 0/143 đủ state để kết luận khớp. Không có ca native PIXEL_EXACT toàn hình. Các giá trị CLOSER, WORSE và UNCHANGED chỉ xét MAE RGB trung bình trên vùng đo. ROI_EXACT đòi cả RGBA khớp trong vùng. So khớp từng pixel dùng RGBA8 sau giải mã, không so byte nén hoặc đưa screenshot vào phép tính.

## PNG PRISM

| ID | MAE 1.0 → 1.01 | Pixel khớp ROI bản mới | Kết luận | Biểu hiện thực tế |
|---|---:|---:|---|---|
| Curves Add | 0 → 0 | 13.910 | ROI_EXACT | Identity. Chưa có PNG khóa knot của đường đã sửa |
| Dither Add | 22,1678 → 19,8471 | 2.212 | CLOSER | Tông tối đồng đều hơn. Biên mạnh giảm 444 → 380, trong ảnh hãng có 1.034. MAE ở viền ngoài xấu hơn, 19,65 → 20,27 |
| Riso Print | 28,7267 → 25,7162 | 1 | CLOSER | Bớt bệt đen, vẫn dư hạt và sọc dọc trên giấy. Vùng tối 4.091 → 2.988, native 1.826. Biên 855 → 751, native 277 |
| Teal and Peach Match | 3,4420 → 3,4446 | 23 | WORSE | Thay đổi rất nhỏ ở vân Paper Scan. Biên 111 → 110, native 107. Original tách riêng |
| Faded Copy | 27,7281 → 27,7281 | 508 | UNCHANGED | Thiếu hạt li ti, mảng mực phẳng và ô lưới rõ hơn, 1.016 biên so với 4.288 |
| Shift | 77,8867 → 77,8867 | 1.013 | UNCHANGED | Chi tiết trong ô lệch vị trí. Chưa có seed và frame thật lúc xuất |
| Abstract Comics | 87,1789 → 87,1789 | 402 | UNCHANGED | Mép nét gắt, thừa sọc nhỏ. Sai số chi tiết lân cận 24,11 so với 15,66 |

Vùng tối dùng luma dưới 64. Biên đếm cặp ngang lệch luma trên 45. Chi tiết là độ lệch tuyệt đối trung bình với bốn điểm kề. Clip đếm pixel có ít nhất một kênh đạt 0 hoặc 255. Xem [thống kê](quality.json) cho từng vùng, màu, clip và overprint. Không có ảnh prefix hãng tương ứng nên **chưa cô lập tầng đầu lệch native**. Tầng đầu thay đổi giữa hai bản Raster được ghi riêng ở [ảnh prefix PRISM](prefix.png) và [ledger](ledger.json).

Trên hold101 độc lập, Riso Print đổi đầu tiên ở Risograph thứ 2, Receipt ở Paper Scan thứ 6, Echo ở Paper Scan thứ 4, Photo Booth ở Paper Scan thứ 5, Fight Club ở Film Grain đầu tiên, Teal Match ở Paper Scan thứ 5. Gameboy Camera, Faded Copy, Shift, Abstract Comics không đổi trên ảnh đó. Hai Gaussian Blur của Comics vẫn có instance riêng. Thay đổi so với 1.0 trên hold101 là 7/77 Add và 67/143 preset, không phải số preset đã cải thiện.

## Engine và mapping

| Operator | Đã làm và đã thử | Phần thiếu để xác minh |
|---|---|---|
| Crystal Prism | Biên hữu hạn, mặt kính, tilt theo độ, phản xạ, khúc xạ, tán sắc, độ rõ, khoảng cách, số mẫu. [12 hình trên chart](stones.png), 12 hash khác nhau cả trên portrait7 và hold101. Đã đo 12 hình riêng trên preview hãng. Kaleidoscope và Prism Streak dùng 16 tham số hình học và quang học | Mô hình kính mỏng tự viết. Cần PNG 12 Stone trên lưới, impulse và alpha ở hai cỡ với từng thông số riêng và phối hợp. Chưa xác nhận quy luật quang học của hãng |
| Risograph | Lấy mẫu đăng ký mực dưới pixel, 3 vị trí 0, .001, .002 khác nhau ở 240 và 480. 24 mixer giữ độc lập, grain 0 ổn định. Thêm tán xạ mực màu trước overprint. 12 preset được kiểm. [Plate riêng](operators.json) và [35 nhãn mực](calibration.json) | Đo preview gần đen tại x=3 trên lab101 cho A/B/C lần lượt 233,97,106 · 32,130,181 · 245,222,31. Khác bộ patch người dùng. Không chuẩn hóa thành màu PNG. Cần PNG cùng giấy, mực, 6 hue, tách mixer từng plate, grain và phase |
| Dither | Bỏ gộp 5-bit ở histogram thưa, dùng trọng số alpha, khoảng cách OKLab. Giữ grid. Anchor trong suốt dùng pixel có phủ. Adaptive dùng input ngay trước layer. Đã thử 2/4/18 màu, đóng băng Custom, sửa swatch có pixel thật, Undo, lưu/mở, Reset. Gameboy Camera giữ 4 màu và step 3 | Có fallback histogram gọn ở ngưỡng 65.536 màu. Tách bảng màu còn khác. Trên PRISM với swatch tham chiếu cố định, RGB 7.732, OKLab 7.614, Perceptual cũ 7.444 pixel khớp. [Thử nghiệm chẩn đoán](logs/quant.log) không chứng minh enum. 23 pattern cùng hash preview khi Strength 0, khác nhau ở 2. Cần PNG cố định palette cho 3 distance, 23 pattern, gamma, từng bảng tên |
| RGB Shift | Offset kênh riêng, Distance mặc định 0, Stretch tác động theo offset và tâm. Hai offset 0 giữ nguyên ở Stretch âm và dương. Thử solo đỏ, xanh lam, pixel biên, hai cỡ. 10 instance trong 9 preset | Hệ số phóng đại là xấp xỉ theo ramp quan sát. Cần PNG impulse với tâm lệch, offset phân số và alpha cho cả revision cũ |
| Layer Mix | Base và Scan dùng chung tâm pixel và phép lấy mẫu. 18 tổ hợp Fit × blend × zoom/rotation có mask, key, alpha. 66 lượt dùng trong 41 preset | Cần bitmap có quyền và PNG layer tương ứng. Chưa chứng minh xử lý ngoài biên và nội suy native |
| RGB Gain, Vignette, DOF | 4 slot Gain có đủ midpoint và gamma từng kênh. Cập nhật 6 màu Vignette. Tìm được 6 instance DOF kể cả lớp tắt, blades lần lượt 5,5,7,7,3,5 | Transfer pivot kiểm trên ramp preview, cần PNG từng kênh, iris và falloff |
| Paper Scan, Film Grain | Distortion 0 độc lập DistortionScale. 6 slot mode 1 dùng cùng cách hiểu thử nghiệm. GrainStock tự tạo có thống kê khác nhau cho Fuji Pro 160S, Agfa APX 400, Agfa HDC 100 | Chưa xác nhận mode 1, scan gốc, phổ hạt theo gauge và clipping. Không có asset hoặc LUT hãng trong app |
| VHS, Star Glow, Bloom | Tách Fringing/Color Shift, Wobble 0–2. Đo cạnh và noise seed 27. Star Glow có Highlight Boost và ColorAmount liên tục. Soft shoulder ở intensity 0 giữ ảnh | Chưa có PNG riêng cho phase, chuyển sắc, từng tonemapper. Bloom còn hai lựa chọn Raster, chưa xác minh tám đường transfer native |

[Đo focus](operators.json) · [Quan sát Chrome](preview.json) · [Ca từng biến](isolated.json) · [Đọc control](panels.json) · [Test riêng](../../tests/v101.test.js). Screenshot canvas kích thước 257 × 192 chỉ đọc điểm và dấu hiệu thay đổi, nguồn lab101 có 256 × 192 pixel. Không diễn giải hash giữa hai độ phân giải là đối chiếu chính xác.

**Phạm vi field.** 894/894 control Raster có phản ứng một biến, A và B lặp lại ổn định trong [ngữ cảnh ghi rõ](runs/release101-6c76480/controls.json). 955/1.302 thử biên thay đổi ảnh, có mode khóa hoặc điểm bão hòa. [Hợp đồng](contracts.json). Đếm control Raster độc lập với số input hãng. 833 slot preset, 238 xác nhận giá trị override đã tới graph, gồm 230 liên kết trực tiếp/quy đổi và 8 stock xấp xỉ. Trong 8.399 trường chuẩn hóa từ phiên panel 1.0, 832 vị trí opacity, 3.447 giá trị kế thừa kiểm được cả vị trí importer và graph, 192 giá trị panel, 32 vị trí quy đổi, 6 mode xấp xỉ, 3.890 trường EXPLICIT_UNMAPPED_IN_101. Nhãn này ghi thiếu xác minh liên kết ở round này. Có trường đã có giá trị 1.0, chưa chứng minh đúng đơn vị. [Bảng field](fields.csv) giữ thứ tự, giá trị và giới hạn. Phiên Chrome mới được giữ riêng. 12 khác biệt bật/tắt đều thuộc Frame Drop, chủ đích bypass ảnh tĩnh. Chưa xác minh hàng loạt mặc định Adjust/Color, wheel/zone, Levels signed, Hue Curves, gradient, matrix, threshold, Noise floor, Halation, Texture Blur, Halftone, Displacement, Grid Split và Paper Cutout. Xem cột Need theo ID. Cần khóa từng control, mask, blend, crop, stock, seed, frame và PNG lặp trên PRISM cùng hold101.

## Bảo toàn dự án và Original

[BridglandDamnman](../../app/src/bridgland.json) là preset 144 với [thumbnail riêng](../../app/public/thumbs/p144.jpg). Từ renderer và graph Teal and Peach số 65 ở commit `fcd4d686a1d09c6f9088d6caebd1ca2efceb581a`. Curves RGB → Gaussian blur bán kính 3, opacity ngoài 0,18 → Film Grain 0,19, chroma 0,20, RelativeScale tắt → Paper Scan 0,22. Cả bốn blend Normal. Các layer giữ renderer tương thích tại nơi cần. Không nhúng ảnh. [Đối chiếu](logs/ledger.log) từng prefix với renderer cũ cho kết quả cuối trùng RGBA trên PRISM, lab101, portrait7, hold101. Ảnh hold10 có 44 byte RGB khác dưới alpha bằng 0, không có pixel nhìn thấy bị đổi. 142/142 graph trong thư viện Original khớp bản 1.0 trên hold10.

660/660 lần so 220 graph 1.0 với graph đã mở lại trên ramp9, hold101 và hold10 trùng RGBA. 220 graph 0.9 đối chiếu hash baseline cũ trên hold10 cũng khớp. File người dùng không bị ghi đè. Reset effect chủ động chuyển layer legacy sang ngữ nghĩa hiện tại. [Inspector và Undo](logs/interaction.log) · [Original và bảng màu](logs/profile.log).

## Luồng editor, batch và hiệu năng

- [Catalog offline](runs/release101-6c76480/catalog.json) kiểm **220 project và 220 PNG tải thật** trên orbital.png. Cả 144 preset và 76 effect chỉnh được đều mở từ stack trống. Test tháo UID trước khi so cấu trúc, kiểm UID duy nhất, giải mã từng PNG so với worker. Card Frame Drop khóa. Lượt đầu bị ngắt ở Cross Hatch. [Lượt trọn vẹn](logs/catalog.log) có thử lại download khi sự kiện đến chậm. Checkpoint sau mỗi 12 mục chỉ dùng lại khi build, worker report, input và Chrome trùng nhau.
- [Dev](logs/e2e.log), [offline](logs/offline.log), [bàn phím](logs/keys.log), [mobile](logs/flows.log), [editor](logs/editor.log), [crop](logs/crop.log). Đã kiểm mở disclosure B trong khi A được chọn rồi Delete, menu ngay sau sửa tên, inspector trash, duplicate, child, mask, trial, Undo/Redo, import A/B/A, thay nguồn, relink, crop, overlay, JPEG, PNG, ZIP và Reset của [76 effect](logs/reset.log).
- [Watchdog](logs/watch.log) khóa theo worker và token, hủy khi 30 giây không tiến triển hoặc chạm 180 giây tổng. Worker Star Glow gửi tiến độ theo hàng. Encode im lặng có thể chạm ngưỡng nếu môi trường chậm. Test rút ngắn đồng hồ trong Chrome, giả lập im lặng, heartbeat vô hạn, retry, Undo, bốn callback muộn. **Stop after current** và Esc chờ ảnh hiện tại. **Force stop** dừng ngay, giữ ảnh đã hoàn tất và cho retry. Ca ba ảnh giữ PNG đầu, ngắt ảnh hai, bỏ qua ảnh ba và retry ảnh hai thành công. Trong lần đầu, harness nhận ZIP tự tải trước PNG. Đã lọc theo loại file khi kiểm bytes.
- [Star Glow CPU](star.json) so 54 cấu hình, 8 preset cũ, 3 cỡ nguồn. 512² cold 63,77 → 63,66 ms. 1080p 498,52 → 498,09 ms. 4K 1.979,80 → 1.912,52 ms. Các cặp cùng graph khớp RGBA. 10 cache hit ở 4K trung bình 0,122 ms, chỉ đo lấy lại buffer. Một lượt cold mỗi cấu hình. Full 3.840 × 2.160 trắng, 12 tia × 60 mẫu, 5.971.968.000 lượt lấy mẫu danh nghĩa mất 45,14 giây, 68 mốc tiến độ, đỉnh RSS của tiến trình Node 414.864 KiB. Đây là phép đo áp lực. Ảnh trắng không kiểm được độ đúng màu như ramp.
- [Chrome 4K](star-ui.json) · [PNG xuất ngay khi thả](logs/perf.log). 36 mốc kéo mỗi bản. Thời gian giữa các draft p50/p95 từ 33/38 lên 33/40 ms, khoảng 29,8 cập nhật/giây. Draft đầu 94 → 91 ms. Full đầu 1.415 → 1.498 ms. Export 681 → 696 ms. Refine sau thả 1.337 → 1.382 ms. Hủy khi đang tính khoảng 353 ms gồm cả thao tác UI. PNG tải ngay và sau khi ổn định trùng RGBA, không có lần full export thứ hai. Có dao động và một số số đo chậm hơn. Chưa chứng minh tăng tốc tổng thể.

## Tái lập

Node 24, Chrome, npm. Từ root, dùng ID mới mỗi lần. Chạy nối tiếp, không cần ZIP riêng cho build và CORE.

```sh
unset RASTER_PARALLEL
export RASTER_RUN="r101-$(date +%s)"
npm ci
npm test
npm run build
npm run e2e
npm run offline
npm run qa
node scripts/core101.js
node tests/catalog.js --resume
node tests/watch101.js
node tests/profile8.js
node tests/active6.js
node tests/active6.js --options
node tests/editor.js --offline --keys
node tests/editor.js --offline
node tests/editor.js --perf
node tests/crop10.js
node tests/reset.js
npm run flows
node scripts/contracts8.js
```

[Build sạch](logs/clean.log) có cùng SHA-256 với file bàn giao. [Test dữ liệu thiếu và sai hash](logs/stale.log) xóa verdict cũ và thoát lỗi. CI tạo report CORE riêng theo run, chỉ upload thư mục run mới và HTML. Các file lịch sử dùng để đối chiếu baseline, không cấp pass native.

Các phép so lịch sử cần đúng hai commit. Các bước dưới đây ghi đè báo cáo cục bộ nên chỉ chạy trên bản sao có quyền với các PNG gốc trong DOTAudit. Hai fixture tự tạo lab101 và hold101 không dùng asset hãng. Lệnh authoring `scripts/settings101.js` là bước tùy chọn để tạo lại recipe từ kho 1.0 và lần đọc panel đã lưu, không chạy khi import project.

```sh
mkdir -p .private/v101/old .private/v101/v1
git archive 6c76480 app/src Raster.html | tar -xf - -C .private/v101/old
git archive fcd4d68 app/src | tar -xf - -C .private/v101/v1
node scripts/native101.js
node scripts/quality101.js
node scripts/palette101.js
node scripts/ledger101.js
node scripts/operator101.js
node tests/interaction101.js
node scripts/star101.js --maximum
node tests/interaction101.js --bench
node scripts/summary101.js
```

### Kiểm bổ sung trên Inspector

[894 field](runs/release101-6c76480/active6.json) gồm 825 LOCAL_PASS, 4 preview debug, 5 chỉ có cho migration và 60 khác Node. [328 lựa chọn ngoài mặc định](runs/release101-6c76480/options6.json) gồm 302 LOCAL_PASS, 2 chỉ có cho migration và 24 khác Node. Mọi ca có PNG (889 và 326) trùng buffer worker tương ứng trong Chrome. Sai khác với Node tập trung ở ASCII, Scatter, Text và Blob Tracker dùng Canvas/font. Chưa cô lập sai khác từng nền tảng. 9 lượt field và 6 lượt option chưa thấy thay đổi vùng hữu hình trên fixture 96 × 64. Không dùng con số 894 phản ứng trên fixture probe khác để xóa kết quả này.

[Ảnh trước và sau trên portrait7](priority.png) · [Hash từng ảnh](logs/sheet.log). Chạy `node scripts/sheet101.js` sau ledger để dựng lại. Hình này chỉ so Raster với Raster. Các lần thử lỗi trong log ban đầu đã được chạy lại, gồm ngưỡng thumbnail, đọc nhầm heartbeat thành ảnh, nhận ZIP trước PNG, Softness ngoài miền và registration dạng tỷ lệ. Các báo cáo tổng hợp chỉ dùng lần chạy hoàn thành.
