# Raster 0.6 · Kiểm ảnh tĩnh trên nền 7966d31

[Mở bản offline](../../Raster.html) · [Tra 220 ID](runs/qa6-7966d31-01/index.html) · [CSV](runs/qa6-7966d31-01/matrix.csv) · [Số liệu](runs/qa6-7966d31-01/summary.json) · [Hash bản bàn giao](runs/qa6-7966d31-01/build.json)

Đây là thay đổi trên checkout 7966d31295863ca477367cfa8b3cb1ea25fe07e1. Không deploy. Có thể thử [Echo](../../samples/Echo-v6.project.json) và [Shift](../../samples/Shift-v6.preset.json) ngay trong Chrome. Xem [hướng dẫn](../../README.md) để cài bằng Node 24.

| UX | Control | Recipe | Output |
|---|---|---|---|
| [219 project và PNG](runs/qa6-7966d31-01/catalog.json) tải qua HTML offline trên Orbital. Frame Drop khóa Add. [76 Add/Reset](runs/qa6-7966d31-01/reset.json). | [77 hợp đồng](runs/qa6-7966d31-01/contract.json) và [846 field của Raster](runs/qa6-7966d31-01/controls.csv). [136 panel](runs/qa6-7966d31-01/panels5.json) duyệt cả tab, không thấy enum hai selector. | [833 instance](runs/qa6-7966d31-01/instances.csv) gồm 832 thuộc 142 stack có bằng chứng và một lớp Pinkish Off-White do Raster dựng. [10.747 hàng](runs/qa6-7966d31-01/settings.csv) tách Add và snapshot. | [660 ca Worker](runs/qa6-7966d31-01/workers.json) trên Offset, Orbital, Atlas. [Hai so sánh PNG cũ](runs/qa6-7966d31-01/downloads.json) chỉ cho biết ngoại hình. **0 PNG hãng cùng trạng thái, 0 xác nhận trùng tuyệt đối với hãng.** |

## Mức bằng chứng

Dùng [quan sát v3](../v3/panels.json), [Explore v4](../v4/explore.json), [override v4](../v4/recipe-fields.json), [binding v5](../v5/bindings.json) và [changelog công khai](https://effect.app/changelog). Không quét lại editor hàng loạt. Phân loại 54 trực tiếp, 21 chốt seed, Frame Drop bypass, Motion Trails xấp xỉ lịch sử. Không có timeline. Mọi công thức, màu, bộ lọc và thông số mới là lựa chọn Raster nếu chưa có số đo hãng.

- 973 hàng Add và 9.774 setting trong preset. Có 5.760 CANDIDATE, 909 WRAPPER_SCALE, 3.902 UNKNOWN, 176 BLOCKED. Một binding khả dĩ chưa chứng minh đơn vị hoặc hành vi. 140/142 Explore còn ít nhất một khoảng trống. Pinkish Off-White chưa có panel, mẫu số UNKNOWN_DENOMINATOR. Saved native vẫn UNKNOWN. Trong 114 override cũ có 80 thiếu playhead.
- [Field từng panel](runs/qa6-7966d31-01/fields.csv) ghi thứ tự, dữ liệu input, display, Add, Reset và yêu cầu capture. 88 dropdown có giá trị từng thấy, chưa có danh sách option đầy đủ. Đã gỡ suy luận một scalar cho hai trục ở Grid Split Strength, Ink Bleed Direction, Emboss Light Direction và Motion Trails Direction. Cần kéo X riêng, Y riêng, chụp readout và xuất lại ramp/landmark. Không ép UV Stretch Y −0,76, offset matrix +1,35/+1,30, RGB Gain 5, Levels gamma 5, Perspective depth âm/range 1,89 hay Sharpen âm vào miền khác khi chưa có phép đổi.
- 121 instance thuộc 71 preset dùng vật liệu thay thế và hai instance dùng font hệ thống. Lệch hạt, ngưỡng, độ dày chữ và vân giấy là giới hạn có chủ đích. Không có bộ GT72 đã xác minh. Hai tool in dùng chung sáu màu Raster và nhập màu tùy chỉnh. Cần panel tên bản in, màu được phép sử dụng và tấm thử từng bản riêng để gắn 35 mực, xác định thứ tự Halftone và đo Grain Softness. Gray của hãng vẫn chỉ có ứng viên Luma.
- [Inventory theo ID](runs/qa6-7966d31-01/inventory.json) chứa graph, yêu cầu bổ sung và khóa ca. UI và render có cột thứ tự riêng. Không cộng thêm lần xuất hiện trong kệ New. Không suy drift của catalog hiện tại từ bộ lưu trước đây.

## Từ thao tác tới ảnh

[Chín lỗi trước sửa](logs/red.log) và [test cơ chế](../../tests/v6.test.js) bao gồm các ca dưới đây. [Kiểm biên Chrome](runs/qa6-7966d31-01/boundaries.json) đo 1.647 trường hợp. Ca biên chỉ kiểm miền hợp lệ, lỗi runtime, PNG và các bất biến đã khai báo.

- Range và Color bỏ RGB ẩn khi tính coverage, gồm preview, nhóm và giao/trừ nhiều mask. Đã so union alpha và ghép nền trắng/đen trên hai ảnh 41×29, gồm alpha trung gian. Bypass và opacity 0 giữ byte. Range Combined giao ba kênh, mỗi kênh có softness. Shape mặc định vẫn Normalized. Circle dùng cạnh ngắn, đã kiểm đường kính ngang/dọc trên ba khổ.
- Color Grading trộn toàn bộ kết quả theo Strength. Neutral, 0, 0,5, 1 và từng vùng có test. Gradient Map mới dùng OKLCH, cung hue ngắn, mượn hue của đầu có màu khi đầu kia trung tính, giảm chroma bằng chia đôi 14 bước khi ngoài gamut. LUT tính cục bộ 4.097 mức. Ramp và renderer dùng chung sampler. Đỏ → lục tại 25/50/75% ra RGB (228,123,0), (216,164,0), (191,204,0). Đen → trắng ra 34, 99, 174. File cũ dùng sRGB.
- Text và Blob Tracker vẽ lớp có alpha riêng. Với chữ rỗng, vùng trống không bị Multiply/Screen/Difference. Scatter vẫn có nền giấy. Star Glow giữ alpha đầu vào, vùng trong suốt ngoài silhouette không phát sáng. Đã kiểm 24 lựa chọn blend của Raster, Add cũ đọc được như Linear Dodge. Công thức từng mode chưa đối chiếu đủ với hãng. Layer Mix trên nền đen và scan trắng xác nhận Image là backdrop, Texture là scan ở Raster. Giữ tên theo đối tượng cho tới khi có panel Current/Underlying cùng hai xuất đảo trắng/đen. Blend trong texture độc lập blend ngoài.
- Pixel Sort tách stage màu, mở Bands cho Rainbow và Seed cho Random. Grid Split xét HideInvert. Crystal Prism có 12 Stone độc lập, xấp xỉ. Kaleidoscope trùng Prism khi không có gì để phản chiếu ở tư thế Add, phân biệt được khi Spin −75°. NTSC Chroma phân biệt ở Warp 11. JPEG vẫn mô phỏng DCT 4:2:0, chưa xác nhận lỗi bitstream/desync.
- DOF dùng mẫu vành khi khẩu hẹp. MacPaint tách Weave và 38 density tones, Ink lấy biên sau lượng tử hóa. Dither có 13 lựa chọn palette và 26 pattern cục bộ, gồm Bayer 16, Fishnet, XOR. Không suy trùng thuật toán từ tên. Gamma đọc được 4, giữ 0,1–5 để mở file cũ. Strength local 0–2 bước 0,01 và Scale 1–20 px. Cần phép đổi cho Strength bước 0,1 và pixelStep 1–4 của panel cũ. Scatter tách size và key, có Crescent và Mix.

[Thử từng field đang bật](runs/qa6-7966d31-01/active6.json) dùng hình 96×64 tạo từ [script](../../tests/active6.js). Nạp qua input file, tác động DOM, nhận graph gửi Worker, đo khung thay đổi và pixel nhìn thấy, xuất Blob PNG qua Worker, giải mã và Undo. Cả 846 khôi phục. 842 field ảnh khớp buffer full của chính Worker, 4 preview thay đổi hiển thị và giữ PNG gốc. Đây là sự kiện DOM tự động, không phải 846 lượt tải bằng chuột. [267 chuyển mode](runs/qa6-7966d31-01/options6.json) của 81 enum kiểm thêm 267 PNG. Chưa bao phủ tích Descartes mode × field. [Ca bổ sung](runs/qa6-7966d31-01/followups6.json) dùng ba đảo trắng, key chính xác, vùng đường nối, Warp và Spin để kiểm lại các hàng không phản ứng trên hình ban đầu.

Có **56/842** ca khác Node, gồm Hue Curves Model (1), ASCII (9), Scatter (19), Text (15) và Blob Tracker (12), cùng **22/267** lượt chuyển mode. Không gộp hai mẫu số. Chưa cô lập hết sai khác. Dùng hash browser cùng renderer để kiểm PNG. Worker có phản ứng chưa đủ kết luận đúng cơ chế của hãng.

## Inspector và giao dịch

| Tool | Trước | Sau | Thay đổi |
|---|---|---|---|
| Dither | [0.5](panels/30-before.png) | [0.6](panels/30-after.png) · [mobile](panels/30-mobile.png) | Palette, Pattern có thumbnail trên ramp, chỉnh từng swatch, Distance ở Advanced |
| Curves | [0.5](panels/2-before.png) | [0.6](panels/2-after.png) · [mobile](panels/2-mobile.png) | Một đồ thị, bốn tab, cặp số của điểm đã chọn |
| Gradient Map | [0.5](panels/11-before.png) | [0.6](panels/11-after.png) | Một stop đang chỉnh, ẩn base khi có stops, giữ khoảng giữa hai điểm |
| Grid Split | [0.5](panels/35-before.png) | [0.6](panels/35-after.png) · [mobile](panels/35-mobile.png) | Tách merge, irregularity, transforms, guides, hide và nền |
| Risograph | [0.5](panels/58-before.png) | [0.6](panels/58-after.png) | Tab A–D, Solo, pad đăng ký màu, Grain Softness |
| Halftone | [0.5](panels/60-before.png) | [0.6](panels/60-after.png) | Tab CMYK với mực và trạng thái |
| Perspective | [0.5](panels/52-before.png) | [0.6](panels/52-after.png) | Một góc số, bốn điểm trên canvas, giữ Rotate Y khi đổi X |

[27 kiểm viewport](runs/qa6-7966d31-01/viewports.json) trên 390×844, 1280×720, 1440×900. Bản đầu có 5/9 panel mobile chưa thấy control hiệu ứng, đã gom Layer, opacity và mask vào phần mở được. Trên desktop vẫn hiện như trước. Không thấy overflow ngang trong 27 ca sau sửa. Chưa kiểm máy cảm ứng thật, Windows và mọi IME.

[Luồng sửa lỗi](runs/qa6-7966d31-01/interactions6.json) gồm tab Red, Undo, góc BR ngoài ảnh, Rotate Y 17°, 10 hover, custom swatch thứ 9/18, Gamma 4, 8 và 32 stops, midpoint lệch 1 px, asset chậm A/nhanh B cùng đích và ZIP chốt trước/sau retry. Giữ dòng tải thành công và hai dòng lỗi. Bài test điều khiển thời điểm FileReader và Worker trả về, không mô phỏng thay renderer. [Update B1/B2, asset theo UID và thứ tự chọn ảnh](runs/qa6-7966d31-01/flows5.json) và [giới hạn 249/250, sâu 8](runs/qa6-7966d31-01/limits.json). Nếu không đủ chỗ cho wrapper, cảnh báo trước khi áp My Presets vì bản rời không Update được. Project lưu ảnh đang xem, crop, stack và asset đang dùng. Preset không gói nguồn hay crop.

Cảnh báo mở bản sao cho v1–v5. Đo riêng Orbital 240×96 bằng hai phiên bản Node cùng máy, so byte toàn ảnh. [v4](runs/qa6-7966d31-01/migration-4.json) mở 143/143, 85 thay đổi. [v5](runs/qa6-7966d31-01/migration-5.json) mở 143/143, 27 thay đổi. [So 4 ví dụ từ v4](runs/qa6-7966d31-01/migration-4.png) và [6 ví dụ từ v5](runs/qa6-7966d31-01/migration-5.png). Cotton Halftone, Gritty Risograph, Screen DOF và Bronze Vessel đều khác v4 trên ảnh này, cả bốn trùng v5. Chênh một mức đã được tính một pixel thay đổi. Muốn giữ look tuyệt đối, giữ file và HTML của phiên bản đã lưu. Trong app chưa có renderer tương thích từng đời.

## Hiệu năng

Chrome 159.0.8154.113 trên cùng Mac, viewport 1440×900. Fluxform phóng lên 3840×2160, Shift, cùng stack và seed, kéo Stroke trong khoảng 2 giây, thả ở 11 rồi gọi Export ngay. Ghi lúc Worker đã trả ảnh và canvas được cập nhật, dùng rAF kế tiếp tính latency. Không dùng tốc độ pointer hoặc khẳng định thời điểm màn hình vật lý phát sáng. Mỗi hàng là một lượt, median và p95 tính trên các cập nhật trong lượt đó. Thời gian refine và export là số đo đơn.

| Phiên | Move / draft | Draft/s | Đầu / median / p95 (ms) | Thả → full (ms) | Yêu cầu xuất → tải và decode (s) |
|---|---:|---:|---:|---:|---:|
| [0.5](runs/qa6-7966d31-01/drag-before.json) | 120 / 9 | 4,50 | 284 / 201 / 284 | 3.782 | 5,17 |
| [0.6 lần đầu](runs/qa6-7966d31-01/drag.json) | 119 / 51 | 25,30 | 367 / 33,8 / 34,5 | 113 | 4,29 |
| [0.6 đã warm](runs/qa6-7966d31-01/drag-warm.json) | 120 / 61 | 30,48 | 33 / 33,8 / 34,8 | 120 | 4,52 |

Cả ba PNG 4K trùng từng byte RGBA với kết quả full của lượt tương ứng và có cùng SHA-256 RGBA `7d146bcb84a5bf53899abededd8b758ff121d10cc1b3a72eda5804b699ec4e35`. Ca Shift này vượt ba mục tiêu. Lần đầu khởi tạo shader và tạo prefix vẫn chậm. Không áp các con số này cho preset khác. Không đo tốc độ native Effect.app.

- [Profile trước](before.json) và [sau](after.json) ghi decode/draw/read và thời gian render CPU 4K. Hash bảy kết quả trùng nhau. Shift 3,35 → 2,31 giây. Dither 369 → 364 ms. Grid Split Add 1,19 → 1,06 giây. Halftone đơn lẻ 1,42 → 1,88 giây. DOF 11,63 → 11,41 giây. Gaussian 2,21 → 2,24 giây. Abstract Comics 11,80 → 10,85 giây. Chưa có median nhiều lần cho từng module, chưa tách GC, cấp phát và copy khỏi thời gian render. Hai lần đo có tải nền khác nhau.
- Cache prefix giới hạn danh nghĩa 160 MiB full và 32 MiB draft, ngoài ảnh giải mã, canvas, backdrop và texture GPU. Khóa bằng identity buffer bất biến trong Worker, crop, renderer, graph và tham số. Thay nguồn hoặc scan xóa cache. Đổi layer dưới làm mất hiệu lực phần phía trên. Test Stroke chạy lại Grid Split, đổi Gain chạy lại Halftone + Grid Split. Trong 61 draft warm ghi nhận 0 lần chạy lại Halftone, 61 pass Grid trên WebGL2. Rename, tab và fold tạo 0 render trong bài kiểm. Drag dùng một draft đang chạy, gộp input mới. Có thể hủy Worker khi job full cũ bị thay thế.
- [Kiểm GPU](gpu.json) tại 320×240 cho mapped Grid Split và hai DOF. Sai số tối đa 1 mức RGB8, 0 alpha. Chỉ dùng WebGL2 cho proxy có điều kiện. Shader và texture được giữ lại, có readback về CPU mỗi pass, chưa có chuỗi ping-pong cho toàn stack. Mask và blend vẫn trên CPU. Fallback khi thiếu WebGL2 hoặc mode chưa hỗ trợ. Proxy dùng lọc và cùng giới hạn cạnh dài 960 như trước. Tần số chấm và hạt ở kích thước nhỏ có thể khác full, nên chờ nhãn Draft tắt để soi 1:1.
- [Batch PNG](runs/qa6-7966d31-01/batch.json) 20 ảnh 4K với Exposure, Gaussian và Noise. 395.810.773 byte, RSS đỉnh khoảng 1,88 GiB, đóng ZIP 67 ms. [Batch có Paper Scan](runs/qa6-7966d31-01/multipart.json) 437.422.033 byte, ngưỡng kiểm 128 MiB tạo 4 phần, RSS đỉnh 2,28 GiB, đóng phần cuối 62,2 ms. Hai lượt đã giải nén, so đúng từng tên, thứ tự và hash RGBA với render riêng trên input đó. Close đo từ lúc gửi end tới phản hồi Worker, tách khỏi saveAs. RSS cộng cả cây Chrome có thể đếm trùng trang nhớ. Giữ các URL cá nhân để retry đến khi đóng hộp thoại nên bộ nhớ còn tăng theo tổng file đang giữ. Chưa stress trên 512 MiB một phần. [100 Replace và 50 Undo/Redo](runs/qa6-7966d31-01/replace.json).

## Ảnh nào thực sự khác

[Đo chart](runs/qa6-7966d31-01/downloads.json) từ PNG tải, cùng nguồn 512×512. Giữ nguyên watermark và loại đúng vùng do manifest khai báo, còn 256.502 pixel. Hai ảnh hãng đục hoàn toàn. Không dùng để suy alpha, seed, frame hoặc preset đã lưu.

| ID | Hãng → Raster | Còn lệch khi nhìn |
|---|---|---|
| Shift | Lưới trung vị 2 → 2 px, pitch đỉnh xanh 3,67 → 3,60 px, pixel tối 48.806 → 50.491, SD vùng vân 4,61 → 7,86. Bốn mốc lệch 0,48–1,50 px. | Vùng nền sáng hơn, vân mạnh và mảng tối tụ khác. Noise local 9,5% so với 100% đã đọc ở panel cũ chưa khóa đơn vị và seed. |
| Abstract Comics | Lưới 4 → 4 px, pixel tối 43.622 → 45.708, run tối 2.894 → 3.255, ba mốc lệch 1,26–1,83 px. | Có thêm nét đứt và mảng mực, lệch ở chi tiết trong ô. Còn thiếu ảnh riêng sau hai Gaussian, Threshold, Grid và giấy. |

[Đo từng tầng](runs/qa6-7966d31-01/mechanisms.json) gồm Echo, chart không đổi pixel ngoài mask khi bật Zoom Blur. Operation hãng còn UNKNOWN. Với Smudged Scan cần UID chủ sở hữu mask cho từng Motion Blur. Không có PNG prefix của hãng để khoanh tầng sai đầu tiên. Không suy nguyên nhân shader.

[130 lượt](runs/qa6-7966d31-01/outcome.json) gồm 13 preset × 5 nguồn × 2 repeat và 435 prefix ở lượt đầu. So Raster 0.5 và 0.6. [KITE](../../samples/kite6.png) được tạo sau [khóa renderer](lock.json), không dùng chỉnh tham số. [KITE](runs/qa6-7966d31-01/kite-ui.json) và [TIDAL](runs/qa6-7966d31-01/tidal-ui.json) mỗi ảnh 13/13 canvas full trùng PNG Chrome. Receipt khác Node ở cả hai nguồn, Receipt Scans là ca riêng. Xem [tờ 1](runs/qa6-7966d31-01/kite-1.png), [tờ 2](runs/qa6-7966d31-01/kite-2.png), [tờ 3](runs/qa6-7966d31-01/kite-3.png). Trên KITE, Neon Split đổi sắc tím từ Gradient Map tầng 4 (130.065 pixel khác cuối stack), Dry Brush bắt đầu khác ở Gradient Map tầng 7 (49.747 pixel), Receipt khác 4 pixel từ Text tầng 2. Mười ca còn lại trùng trên KITE. Số Dry Brush TIDAL 150.280 trong [bảng 0.5](../v5/README.md) là so v4 với v5. Lần này v5 với v6 lệch 22.517 pixel.

## Dùng bộ so và tái lập

- LOCAL_PASS luôn gắn với phép thử cục bộ. REFERENCE_PREVIEW là quan sát cũ. APPEARANCE_ONLY thiếu state. BLOCKED_REFERENCE thiếu ảnh hoặc quyền. DIFFERENT báo lệch trên ca so được. ROI_ONLY chỉ nói về vùng đo. PIXEL_EXACT yêu cầu RGBA giải mã trùng từng byte khi kích thước, state, phạm vi đều đủ. Bảng đếm reference tách NODE_ONLY và dữ liệu synthetic.
- [Ba ca synthetic](runs/qa6-7966d31-01/synthetic6.json) cùng preset Shift, Stroke 1, 9 và bypass Grid. Đã nạp qua HTML offline, save đọc lại, tải PNG, kiểm hash. Hoán đổi graph, state hoặc nativeState đều bị từ chối. Ba ca này chỉ kiểm bộ so.
- Để thêm ca có quyền sử dụng, dùng [cấu trúc mẫu](../../tests/state6.js) và [bộ nạp](../../scripts/reference6.js). Tạo manifest riêng ngoài Git với mỗi file một record. Dùng graph Raster v6 đã save có UID, graphHash SHA-256 của JSON compact đúng thứ tự, source PNG và SHA, assets có file và SHA, ID, crop, size, seed, frame và repeat. Dùng identity trong scripts/case.js cho state local. Ghi nativeState độc lập kèm UID từng instance và mask, enable, archived, thứ tự, setting tại cùng frame, blend, opacity, seed, crop, kích thước, hash file xuất và liên kết graphHash. nativeHash là SHA-256 JSON compact của snapshot. Giữ watermark và chỉ định ROI nửa mở hoặc watermark false nếu không có. Không coi hash là bằng chứng nguồn gốc. Cần người kiểm chứng snapshot và quyền trước khi gắn VERIFIED.
- Với mỗi ID còn thiếu, lấy chart và KITE không đổi nguồn, cùng crop, kích thước và hai lần xuất mỗi state. Chụp panel Add, Reset, các mode mở và khóa, A → B → A theo danh sách asks, xuất riêng từng prefix từ đáy và trường hợp bypass. Gắn ảnh alpha riêng khi kiểm giữ trong suốt. Không gộp thông tin hai frame. Với dữ liệu riêng đã chuẩn bị, chạy `RASTER_REFERENCE_DIR=/path/to/private RASTER_RUN=unique-id node scripts/reference6.js` từ root. Các ca phải cùng run ID đã ghi, tệp bên ngoài không được ghi đè. Hai ca cũ không có graph chỉ đi theo đường appearance của scripts/chart.js.
- Chạy `npm ci`, `npm test`, `npm run build`, `npm run e2e`, `npm run offline` và `npm run qa:full`. Mỗi lần dùng run ID mới. Đặt `RASTER_PARALLEL=1` nếu máy đủ RAM. Test dùng Chrome desktop. Đừng so trực tiếp thời gian có tải đồng thời. Thiếu gói riêng thì probe dùng ramp tự tạo, các ca hãng vẫn BLOCKED_REFERENCE. Build chạy độc lập. Bài đo GPU chạy bằng `node tests/gpu6.js` trên máy hỗ trợ WebGL2. Để xem lịch sử, giải nén git archive của 13cbc1e và 7966d31 vào .private/base04 và .private/base05, chạy tests/migration6.js rồi scripts/migration-sheet6.js với cùng RASTER_RUN. Không đưa các thư mục này vào app.

## Bằng chứng chạy lại từ checkout

[Smoke CI local](logs/smoke.log) · [Full release](logs/release.log) · [Lượt kiểm cuối](logs/final.log) · [Kết quả sạch](clean/summary.json) · [Kéo 4K trong clone](clean/drag.json) · [CLI synthetic riêng](runs/qa6-syn-cli-01/downloads.json).

Cả ba lượt dùng clone local của 7966d31 có áp diff chưa commit, không sao chép thư mục riêng hay node_modules. Smoke chạy trước lần thu gọn phần Layer trên mobile. Full release dùng bản HTML cuối, chạy npm ci, 81 test, build, cmp và npm run qa:full với RASTER_PARALLEL=1. Vì không có chart riêng nên lượt sạch có 104 outcome và 348 prefix trên 4 nguồn, trạng thái hãng BLOCKED_REFERENCE. Dữ liệu chart riêng trong báo cáo chính thêm 26 lượt và 87 prefix. Lượt sạch 4K ghi 54 lần cập nhật, p95 35 ms, refine 122,4 ms, PNG trùng RGBA full. Sau đó tách bộ nạp reference thành CLI riêng, thêm kiểm fixture và bảng migration. Đã thử lại CLI, test, build, phím tắt, e2e và offline ở clone cuối. Ba ca PIXEL_EXACT của CLI đều là synthetic. Không chạy GitHub Actions từ xa.

[Hash full release](clean/build.json) khác [hash file bàn giao](runs/qa6-7966d31-01/build.json) ở năm script kiểm thử và báo cáo. Cả hai có cùng app và SHA-256 HTML `81cb9f6a9b7e92a4915a31437a501807da5eecd6d46a72f6c41390fe3e2a1abc`. Kiểm riêng WebGL2 và đo tốc độ trên máy này. Không có ảnh trung gian của hãng, PNG gốc riêng, shader hay texture hãng trong bản bàn giao.
