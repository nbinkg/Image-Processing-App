# Operator consistency · Raster · OP106

Bắt đầu từ main `8cd6e1bb286ca3feeec71ff2616ac8a81c4d59f2`. Bản sửa local giữ graph 11. SHA-256 HTML offline `756dfa0dffdd86addf897a93ec9de7c9065af141ac394fd90a5255c26bf1dd8e`. [Lock](../lock.json) ghi mã nguồn engine và catalog. Không dùng kết quả QA gắn với build cũ để kết luận native.

## Đọc inventory

- [Baseline từng slot](baseline.csv) và [baseline nhóm và cache](baseline.json) chốt trước sửa. [77 effect](effects.csv), [837 slot](slots.csv), [95 material và ma trận asset](assets.json). Mỗi slot giữ ID instance, thứ tự render từ 1, trạng thái, mode, seed và hash. Bốn slot bản sáng tạo được đánh ID theo vị trí chỉ trong báo cáo. Mỗi slot ứng với đúng một hàng, kể cả khi lặp effect, tắt hoặc archived.
- Fixture RGBA 32×24 gồm ramp hai trục và checkerboard, 37×31 gồm cạnh alpha, màu ẩn và chi tiết. Khi đo solo, bật layer, Normal 1, giữ mask và tham số đã resolve, không có upstream. So với Add và Reset nhận lại cùng tham số, rồi đối chiếu lại khi giữ đúng cả marker và wrapper. So mảng byte trực tiếp. Hash cặp là SHA-256 của mảng JSON hai SHA-256 RGBA theo thứ tự trên. Prefix giữ cả upstream, blend, opacity, mask và bypass thật. 693/837 prefix khác solo trên ít nhất một ảnh. Đây là khác biệt ngữ cảnh, không quy cho kernel.
- 90 slot khác marker hoặc cờ legacy trước sửa, 67 khác ảnh. Sau sửa, 828 slot chuẩn khớp Add và Reset. 9 ngoại lệ theo chính sách bên dưới, 8 khác marker hoặc wrapper và 6 khác pixel so với Add trên fixture. 837/837 khớp khi khóa cùng revision. Không đổi byte solo hoặc prefix so với baseline trên hai fixture. Ba trường hợp không khác trên fixture vẫn khóa lịch sử theo chủ đích, không suy ra tương đương trên mọi input.
- `localMapping` kiểm ID, thứ tự, thông số, palette và wrapper từ sổ recipe tới graph. Đối chiếu role/seed/scale riêng với material. `panelFrames101` và `unmappedFields101` là thống kê từ [panel lịch sử](../fields.csv), tách biệt frame factory. Không nhập giá trị từ frame khác. `ECHO_STACK_ROI` chỉ áp dụng ở cấp stack. `BLOCKED_REFERENCE` nghĩa là không có PNG solo cùng state trong phép đo này. `BLOCKED_FONT` thiếu đối chứng cùng font/glyph. Không suy ra native parity từ hash cục bộ.

## Chính sách

`operatorRevision` là mặc định cho layer mới, factory chuẩn và Reset. `operatorFlags` chọn nhánh trên layer đã lưu, không đọc lại default. `-` là graph 11 không marker. L9/L10 ưu tiên trước marker kể cả khi cùng xuất hiện. `archived` mô tả panel, không chọn revision. Cột dispatch ghi cờ thực đưa vào kernel khi đo solo, route mô tả mode. Frame Drop luôn bypass trên ảnh tĩnh. Không tự động sửa khi Open, Apply preset do người dùng lưu hoặc Save. Reset effect là lựa chọn chủ động và chỉ thay đổi effect đó.

|Nhóm|Quyết định và bằng chứng|
|---|---|
|Halation, Star Glow, Bloom, Dither|Giữ chuẩn 3, 2, 3, 3 tương ứng. Đọc tiếp Bloom và Dither v2. Dither v3 mở rộng ramp khi Custom không swatch. Chọn Adaptive ổn định theo revision. Halation/Bloom dùng giới hạn headroom khi Screen.|
|Zoom Blur|Marker 2 chỉ chạy triplet tại Samples 3, Box tắt. Còn lại giữ nhánh cũ. Chưa chứng minh mọi Strength.|
|Noise, Paper Scan|Trước đây Add nhận v2 nhưng factory tự xóa marker. Chọn đường không marker đang dùng rộng rãi làm chuẩn cho cả hai. Add và Reset mới của hai operator này thay đổi. Không nâng ồ ạt slot chưa có đối chứng. Giữ marker 2 đã lưu, gồm White và Noise của Echo. Black không dùng White v2.|
|Layer Mix|v2 với Base/Scan dùng hiệu chỉnh góc phần tư. Giữ legacy cho sf093818192a0 của Abstract comics (tắt), s85490c7f2701 và sc9ddd3d989c0 của Faded copy. Chuyển chúng sang đường chuẩn làm đổi ảnh solo, chưa có asset đúng để duyệt. Đã bỏ marker v2 gây hiểu nhầm trên ba slot này.|
|Wrapper dư|Bỏ 14 wrapper của factory, gồm Dither Custom 18 màu Scale 1 trong Faded copy. Không thay đổi RGBA preset. Các revision khác giữ nhánh hiện hành. Các proposal candidate vẫn chỉ phục vụ QA.|
|BridglandDamnman|Bốn layer khóa riêng, gồm 3 có cờ legacy. Paper Scan lịch sử khác Add. Giữ cả Match và Original của Teal and Peach. Không sửa recipe Vintage Print.|

## Asset và bằng chứng Effect.app

Chrome, giao diện [Effect.app](https://effect.app/) ngày 24/12/2026. Một layer mỗi lượt, ảnh tổng hợp 160×128, SHA-256 PNG `592bc8eb691a2cb43bfe85b71be3d3e359effca0198ce293ce6ddc266d5e8800`. Xác nhận chức năng ở panel và [changelog chính thức](https://effect.app/changelog). Cả năm ô chọn ảnh báo “Upgrade to load images”. Export từ Scatter yêu cầu đăng nhập. Không có cặp PNG cùng asset. Không sao chép tài nguyên hãng.

|Operator|Panel quan sát|Thử nghiệm local và giới hạn|
|---|---|---|
|Scatter|Sprite Texture, Circle, Min/Max Size, biến thiên kích thước và góc|Sprite dùng Canvas drawImage theo hình vuông xoay. Chưa suy luật lấy mẫu của hãng.|
|Displacement|Texture, Fill/Stretch/Tile, scale, curve, XY/X/Y, map blur|Map Scan đọc độ sáng nhân alpha, tọa độ floor. Angle local chưa chứng minh tương đương XY hoặc map blur.|
|Ink Bleed|custom mask, mask contrast/strength và show mask|Map None/Scan, MapCurve tác động spread. Không đồng nhất Mask Strength với Intensity.|
|Texture Blur|Texture, ba fit, texture scale, blur strength, highlight boost, influence và curve|Map Scan điều khiển độ mờ. Chưa xác minh chuyển đơn vị.|
|Layer Mix|Texture, ba fit, blend Multiply, opacity, Key/Matte|Ảnh phụ theo tâm pixel. Đã thử Normal/Multiply/Screen, góc 0/17/90 và ba fit. Không kết luận kernel sai từ material khác.|

- 66 Layer Mix, 15 Displacement, 14 Texture Blur dùng procedural thay ảnh tham chiếu, tổng 95 slot trong 50 preset. 5 slot dùng Scratches trỏ nhầm descriptor Specks do cùng ID. Tách ID của Scratches, không đổi texture, seed hoặc tham số render. Gồm Receipt, Receipt scans, Smudged scan, Contour lines và BVEL WAVE. Hash descriptor là hash cấu hình, không phải hash ảnh hãng. Asset native không biết ghi null. Cần file cùng quyền sử dụng, SHA, kích thước, mode/fit, vị trí, blend, mask, seed/frame và PNG cùng input để đánh giá.
- Không có Scatter Sprite hoặc Ink Bleed Scan trong 95 slot. Kiểm riêng bằng hai bitmap tự sinh 13×9, SHA-256 tính trên RGBA giải mã, kích thước lưu riêng. 38 ca kiểm đổi asset cùng tên, thiếu asset, relink, mở lại và đổi hình học thành 9×13 mà dùng lại buffer. Trước sửa 38 ca nhận cache cũ, sau sửa 0. Lỗi tái hiện ở PrefixCache với buffer được tái diễn giải, chưa chứng minh upload qua UI có cùng lỗi. Không đổi kernel hoặc hạ chất lượng. Kiểm 45 mode không cần ảnh phụ trên hai fixture.
- Text và ASCII có 9 slot phụ thuộc font/glyph. Hai Blob Tracker không bật Caption, khi bật dùng monospace. Paper Scan, Film Grain, Risograph và LUT/vật liệu nội bộ tiếp tục kiểm như engine, không loại vì lý do asset.

## Đối chứng Echo

Chỉ dùng Pasted và #5 của bộ riêng cho gate này. Full 1113×1483 qua PNG rồi bilinear 540×720, ROI [0,540) × [0,572). MAE RGB **7,8075056117** như [mốc đã duyệt](../echo105.md). Khóa hash ảnh đầu vào, reference và RGBA thu nhỏ. Không có ảnh riêng nào trong bộ test tracked.

## Phân loại thay đổi

|Chỉ tiêu|Trước|Sau|
|---|---:|---:|
|Marker hoặc wrapper khác Add|90|8|
|Solo khác Add trên ít nhất một fixture|67|6|
|Sai descriptor vật liệu local|5|0|
|Hình reshape cache nóng khác lạnh|38|0|

Có 63 trường hợp cũ hết lệch ở 52 preset, gồm 41 Noise và 22 Paper Scan White. Hai trường hợp khác Add mới là Echo giữ v2. Bốn ca lệch còn lại đã có từ trước, gồm ba material giữ lịch sử và Paper Scan của BridglandDamnman. Điều này giải thích vì sao chênh lệch ròng là 61. Riêng việc xóa wrapper dư liên quan 4 slot Shift, 7 Abstract comics, 2 Faded copy và 1 Pinkish Off-White. Inventory ghi ID từng instance. Thay đổi ở Add/Reset chỉ áp dụng khi tạo mới hoặc chọn Reset, không có thao tác nâng graph hàng loạt.

## Cách kiểm lại

Từ root có dependency local, Node 24 và Chrome. Chạy tuần tự. Không cần ảnh riêng để chạy unit. Lệnh report so với baseline đã chốt trên cùng backend Canvas. Khác môi trường font có thể khiến so hash không còn hợp lệ. Không cập nhật hash tự động khi gate thất bại.

```sh
npm test
npm run build
npm run e2e
npm run offline
node tests/reopen101.js
npm run qa
node tests/assets7.js
node tests/operators/report.js
node tests/operators/browser.js
```

Đối chiếu trực tiếp lịch sử cần snapshot của đúng commit. Dùng thư mục trống. Bài replay kiểm từng file nguồn với Git trước khi so. Đối chứng Echo cần Pasted và PNG #5 riêng trong `.private/reference/echo/`.

```sh
mkdir -p .private/op106/base
git archive 8cd6e1b app/src | tar -xf - -C .private/op106/base
node tests/operators/replay.js
node tests/operators/echo.js
```

Để tái tạo bằng chứng trước sửa, dùng một checkout riêng ở 8cd6e1b, chép bộ tests/operators vào đó và tạo thư mục trống qa/v101/operators, sau đó chạy `node tests/operators/baseline.js`. Script từ chối ghi đè baseline hoặc lấy nguồn từ code đã sửa.

## Kết quả local

[Định danh bản kiểm, SHA và kết quả Chrome](verification.json). Log thô và kết quả run op106-140723 nằm trong `.private/op106/`. Không cần các log riêng để chạy unit.

- 168/168 unit qua, build, E2E, offline, reopen101, npm run qa và assets7 qua. 663/663 lượt worker và PNG khớp byte trên OFFSET, ORBITAL và ATLAS3. QA riêng chart và poster kiểm 221 ID, PNG và đổi A/B/A. Bảng tổng hợp lịch sử của repo loại original khỏi mẫu số native.
- 672 lượt so trực tiếp nguồn 8cd6e1b gồm (144 preset + Teal Original + 77 effect) × 3 fixture và 6 project mẫu. Mở và lưu lại giữ RGBA ở tất cả các ca. So preset mới trên cả ba fixture cũng không có thay đổi. Ảnh thứ ba là 48×35, opaque. Sáu project mẫu là Echo v2–v6 và Teal Original v8.
- Chrome offline kiểm 5 asset nhúng, save và tải PNG. Kiểm mở file có White/Noise marker 2 và Zoom không marker rồi Reset, Undo, lưu và tải lại. 14 lượt PNG thật khớp preview đầy đủ, Scatter kiểm cùng backend Canvas. Bài test giấy và hạt v2 vẫn gọi đích danh revision đã duyệt, không giả định Add mới chọn v2.
- Full Echo giữ SHA-256 RGBA `797ce44b5d0c3bccd43627114a0f8bb7adbab886bae70f3ba24ae7aecd7677bf` của PNG tải ở vòng Echo. Không có so sánh native cùng asset mới. Không chạy CI, benchmark 4K hay deploy.
