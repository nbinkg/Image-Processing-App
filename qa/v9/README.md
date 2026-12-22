# Raster 0.9 · Đối chiếu đầu ra ảnh tĩnh

Bảo trì từ b0f54e2, ngày 22/12/2026. [Chạy offline](../../Raster.html) · [Bảng tra 220 ID](index.html) · [CSV](matrix.csv) · [Ảnh theo tầng](prefix.png) · [Nhật ký kiểm](logs/steps.txt) · [Ghi chép UI Effect.app](live-notes.md)

**Thay đổi có giới hạn.** Trong 143 preset Match, 5 có RGBA khác 0.8 trên cả chart, poster, ramp, holdout mới và Portrait7. Cả 77 effect Add giữ hình ở các phép so trên chart và poster. Với 5 preset có PNG hãng trên PRISM, 3 gần hơn theo sai số màu, 2 giữ nguyên. Chưa có preset được xác nhận trùng mọi setting và output. Không dùng kết quả nội bộ để xếp hạng độ giống hãng.

## Đo ảnh

[Manifest](../v8/prism-manifest.json) khóa ID, SHA và thứ tự lặp. [Baseline](baseline.txt) · [0.8](../v8/prism-reference.json) · [0.9](prism-reference.json). Đã nạp lại [PRISM](../../samples/prism8.png) trong hai bản HTML khi tắt mạng, áp từ stack trống, lưu project, xuất PNG hai lần mỗi ID. Script kiểm hash RGBA giải mã với canvas full, kiểm lại bản cũ với số liệu 0.8. Bảy cặp PNG hãng có RGBA trùng giữa hai lần xuất cùng ID. Giữ nguyên ảnh gốc và bỏ dải watermark khỏi phép đo. PRISM 107×151, không crop, ROI 107×130 ở trên, 13.910 pixel. MAE là trung bình trị tuyệt đối của sai số ba kênh 8 bit. Biên là cặp ngang chênh sáng trên 45. Tối là độ sáng dưới 64. Mỗi bộ ba theo thứ tự hãng / 0.8 / 0.9.

| ID | MAE RGB 0.8 → 0.9 | Biên | Tối | Phạm vi kết luận |
|---|---:|---:|---:|---|
| Curves Add | 0 → 0 | 257 / 257 / 257 | 4181 / 4181 / 4181 | ROI_EXACT ở Add, không suy rộng sang curve đã chỉnh |
| Dither Add | 22,17 → 22,17 | 1034 / 444 / 444 | 3308 / 2352 / 2352 | UNCHANGED. Palette và pattern khác, cần cặp xuất cố định swatch |
| Teal and Peach | 43,50 → 9,22 | 107 / 460 / 176 | 3500 / 4575 / 3056 | CLOSER về màu và biên. Hạt còn thô, vùng đen hơi sáng |
| Riso Print | 83,74 → 30,32 | 277 / 1907 / 1393 | 1826 / 5515 / 3608 | CLOSER. Viền giấy và vùng đỏ trở lại. Thừa vùng tối và hạt, chất giấy khác |
| Faded Copy | 46,12 → 27,73 | 4288 / 2028 / 1016 | 177 / 671 / 638 | CLOSER về màu, WORSE về mật độ biên. Còn mảng phẳng lớn và thiếu vân |
| Shift | 77,89 → 77,89 | 1059 / 1313 / 1313 | 3476 / 3985 / 3985 | UNCHANGED. UV, mực, biên và noise chưa khóa |
| Abstract Comics | 87,18 → 87,18 | 1462 / 1280 / 1280 | 8039 / 7668 / 7668 | UNCHANGED. Còn sai nét, nhịp lưới và giấy |
| Echo, Gameboy Camera | — | — | — | PREVIEW_ONLY bên hãng. Đã xuất cả hai phía Raster. Cần PNG hãng và từng prefix |
| 211 ID khác | — | — | — | BLOCKED_REFERENCE trên PRISM. Tra từng ID trong bảng |

Không có PIXEL_EXACT toàn ảnh native. [Chart cũ](runs/qa9-b0f54e2-03/chart.json) của Shift và Abstract Comics chỉ đối chiếu ngoại hình, trừ vùng [148,463,365,489]. Hai ảnh này đục hoàn toàn. Dùng fixture riêng cho alpha. 10 ảnh từ gói người dùng chỉ để xem. Không có ảnh chân dung đầu vào. Contact sheet có cột hãng nằm riêng trên máy người dùng, không đóng vào Git, HTML hoặc gói audit. [Sheet công khai](prefix.png) chỉ có hai phía Raster.

## Tầng sai và cách xử lý

Tầng trong bảng dưới là tầng đầu tiên có **khác biệt đo được giữa hai phiên bản Raster**. Quan sát preview hãng là chứng cứ khác loại. Chưa có PNG hãng cho từng prefix, không thể xác nhận đây là tầng đầu tiên sai so với hãng.

| Preset | Tầng đổi | Điều đã xác nhận và sửa | Vẫn thiếu |
|---|---|---|---|
| Echo | 3 · Curves | Giữ Zoom Blur + Shape/Range → Noise → Curves → Paper Scan. Lỗi knot của factory làm xám 128 bị tím. Đưa đủ bốn đường về geometry panel. Noise và Paper Scan đã nhận cùng giá trị trước đó | Grain RGB còn gắt, vùng sáng có clipping. Cần PNG sau mask, sau Noise với seed xác định, sau Curves và scan cùng asset |
| Riso Print | 1 · Curves | Hai instance có radio L và N khác nhau. Dùng mô hình thành phần độ sáng bên trong Curves, giữ outer Normal. Tầng 2 đọc riêng 6 hệ số mỗi bản mực, giữ offset 0. Tăng Reds phải giảm độ phủ mực xanh trên đỏ. Chế độ Hue lightness xử lý chiều này. Tầng 4 Transform Archived đọc −0,31, nền #f0ede6 và alpha 1. Dùng hệ số 2^x xấp xỉ và fill ngoài biên. Tầng 7 nạp 5/4/3 nút Hue Curves | Chưa xác minh hàm scale, grain, HSV/OKLAB, phép trộn và scan của hãng. Cần patch và ramp từng bản, lưới sau Transform và ảnh từng vật liệu |
| Gameboy Camera | 1 · Curves | Cập nhật knot, sau đó 4 màu quan sát được, bước 3. Ghi Custom cho look này. Cross grid và khoảng cách Perceptual là mô hình độc lập | Mật độ caro còn khác. Cần cùng bảng màu, distance 0/1/2 và pattern 5 tách riêng |
| Faded Copy | 3 · Dither | Giữ Blur → Layer Mix → Dither → Layer Mix. Pattern 21, distance 1 và step 1 dùng mô phỏng chấm so le. Tầng 4 bỏ đường xước tuần hoàn của vật liệu thay thế | Quan sát UI chỉ ra thiếu hạt từ tầng 2. Cần stock hợp lệ, scale, fit và PNG solo trước khi sửa tiếp |
| Teal and Peach | 1 · Curves | Tách Contrast Curve và Separation Curves, áp từng bộ knot, trọng số vùng sáng của Film Grain. Giữ độc lập Raster Original | Cần frame, hạt và scan đúng state. Không kết luận phiên bản nào đẹp hơn |

[Quyết định](decisions.json) · [Ánh xạ](mapping.json) · [Tầng, wrapper, giá trị và nguồn](runs/qa9-b0f54e2-03/trace.json) · [Phụ thuộc và vật liệu](runs/qa9-b0f54e2-03/dependencies.json) · [Stock](stock.csv). Hai mã vật liệu dùng Specks tự tạo thay Scratches. Không đổi texture theo blend và không tăng opacity để bù. Giữ 38 định danh vật liệu. Tên stock chỉ là nhãn panel. Không dùng LUT, scan, shader hoặc ảnh mẫu hãng.

## Độ phủ

| UX | Control | Recipe | Output |
|---|---|---|---|
| [Live](live.json) mở được 77/77 effect và 142/143 preset, thiếu card Pinkish Off-White. UI Raster đã thử HEX, RGB, Undo, Reset, lưu/mở lại | [Đối chiếu](panel-audit.json) có 973 hàng Add v3 và 9.774 hàng theo instance. 3.902 chưa có binding, 176 bị khóa. Các binding còn lại gồm đề xuất chưa chứng minh đúng đơn vị | 832 hàng quan sát ghép được theo vị trí và tên. 833 slot Raster tính cả footer. 345 slot có đề xuất mapping, 18 được phép áp trong 5 preset. 327 giữ ở nhánh thử | [Ledger](ledger.json) 220 ID × 2 fixture × 3 trạng thái. Lưu hash solo và từng prefix, lặp A/A cả graph. 440 lượt chuyển graph 0.8 sang 0.9 trùng RGBA. So hãng trên PRISM chỉ 7 ID |
| [Readback](readback.json) 475 thử ô số. [Mode](modes.json) ghi riêng radio và checkbox | Đối chiếu v3 và live bằng chữ ký từng loại có 7.483 ô số, 678 màu, 685 checkbox, 752 radio. Có 49 giá trị số và 54 màu khác lần ghi trước, không gộp frame | 111 RGB Curves có 75 N, 12 C, 24 L. Không chọn được apply mode bị khóa từ UI. Mô hình C/L dùng phép trộn thành phần của Raster. Khi khác frame giữ mode chưa áp. 9 Hue Curves có đề xuất đồ thị | [Probe](runs/qa9-b0f54e2-03/controls.json) 863 field local có ngữ cảnh làm thay đổi ảnh và phục hồi. [Biên](contracts.json) 918/1.246 lượt min/max có đổi RGBA, còn lại cần xét mode hoặc điều kiện. Không coi đây là mẫu số của Effect.app |

- Tất cả khác biệt bật/tắt quan sát được là 12 instance Frame Drop. Giữ bypass cho ảnh tĩnh. Shift Noise có opacity local 0,095 so với 100% trên panel. ASCII Cut và Soft Bleed Cracks có Range local chưa xác nhận từ hàng UI. Dry Brush dùng Add làm tương đương gần đúng cho Linear Dodge (Add). Cần xác nhận mask riêng, thứ tự và feather. Không đồng nhất archived với disabled.
- [113 preset thử](trials.zip) là file preset không ảnh nguồn, không crop. 285 slot có tham số thực sự khác. 110 preset làm đổi RGBA ít nhất một fixture. Polaroid Transfer, Folded Paper và Abstract Comics cho cùng kết quả cuối trên hai fixture. Abstract Comics khác ở tầng trung gian. Không tự bật trial khi thêm preset hoặc mở project. Mỗi graph lưu riêng giá trị Add, factory và bản thử trong hồ sơ QA. Không suy giá trị đã lưu của hãng từ một frame.
- Nhóm có ánh xạ một phần gồm Contrast, Color Matrix, RGB Gain, Thermal, Bloom, Halation, Circular Blur, Film Grain, NTSC, CRT, VHS, RGB Shift, Transform và một số Distort. Cần A/B cùng giá trị, mode, đơn vị và PNG theo từng dòng trước khi áp đại trà. Bảng tra liệt kê trường mặc định còn kế thừa và nguồn của từng đề xuất.
- Đối chiếu graph và SHA [chart, poster](runs/qa9-b0f54e2-03/renders.json) với [baseline](../v8/runs/qa8-31a17e4-04/renders.json). 215/220 ID giữ nguyên trên từng ảnh. Các ảnh [ramp](../../samples/ramp9.png), [patch](../../samples/patch9.png) và [holdout có alpha](../../samples/hold9.png) do dự án tự tạo. Holdout được sinh sau khi khóa đầu tiên và dùng lại cho hồi quy sau sửa mode. Không dùng holdout để chọn setting.

## Điều tra theo cơ chế

[Đo vùng và từng plate](quality.json) · [Thay một biến](ablation.json) · [Knot](knots.json) · [PNG Curves](native-curves.json) · [Bảng tổng](summary.json)

- **Riso Print**. Mép trái/phải 8 px và 10 hàng đầu ngoài vùng watermark có MAE RGB giảm từ 120,83 xuống 14,32. Tắt xấp xỉ L bằng cách đổi về Normal làm MAE toàn ROI tăng lên 37,50, đổi sang Color là 43,83. Gán grain opacity 1 và softness 0,33 trực tiếp làm số biên tăng lên hơn 3.200. Giữ nguyên cách đặt biên độ grain cũ, ghi giá trị quan sát riêng. Không đồng nhất opacity và biên độ nhiễu.
- **Echo**. Xám 128 qua riêng Curves từ (181,97,156) thành (130,119,139). Trên PRISM số pixel có ít nhất một kênh ở 0 hoặc 255 sau các tầng mới lần lượt là 0, 2.592, 0, 7.145. Ở 0.8 sau Paper Scan có 9.390. Đây là phép đếm chạm biên, chưa suy ra mọi pixel này đều mất chi tiết. Cần tách tham số scan khỏi lỗi Curves.
- **Faded Copy**. Trung bình trị tuyệt đối chênh sáng với trung bình bốn pixel kề khoảng 24,5 ở hãng, 14,4 ở 0.8 và 9,1 ở 0.9. Cả phép này và số biên đều xấu đi, dù sắc gần hơn. **Gameboy Camera** giữ lại xanh lá, kích thước ô nhỏ hơn. Mức rải ô sáng trong bóng tối vẫn khác preview.
- **Các thay đổi không đưa vào Match**. Shift thử knot và Noise ra MAE 78,27. Chỉ tăng opacity Noise lên 100% ra 80,30, áp cả hai ra 79,05. Mốc 0.8 là 77,89. Dither Add đổi từ Bayer sang Random đơn thuần ra 22,24 so với 22,17. Chưa tìm được hàm distance hay phân bố ngưỡng đủ căn cứ.
- **Curves**. So hình học Match ở ngưỡng 0,51 điểm phần trăm trên từng tọa độ, 8/111 trong ngưỡng, 73 khác số điểm, 30 khác vị trí. Các bản thử giữ từng slot riêng. Chart 512×512, bỏ 80 hàng cuối. Reset ROI_EXACT trên 221.184 pixel. Giả thuyết Master 50→75 và Red 50→25 có 153.236 pixel khác, MAE RGB lần lượt 0,756 / 0,129 / 0,129, cực đại 4 / 1 / 1. State này do người dùng nhớ lại, cần panel đúng lúc xuất. Không đổi spline hoặc LUT theo một cặp chưa khóa.
- **Màu và alpha**. [Test Chrome](color.json) PNG sRGB và Display P3 có ICC cho sai lệch cực đại 0 so với phép đổi màu trong bộ thử, ngưỡng tương ứng 0 và 2. PNG giải mã trùng buffer trong thử nghiệm. Điều này không chứng minh giữ nguyên profile cho mọi ảnh. [Test UI](offline8.json) so canvas với file theo alpha và sai số premultiplied. [Test operator](../../tests/v9.test.js) kiểm biên Transform, hue plate, palette ít màu, khôi phục cache, preset và migration.
- **Draft**. Paper Texture đã chuẩn hóa PatternSize và FiberLength theo cạnh ngắn, worker bỏ bước nhân tỷ lệ thứ hai. Test pha dùng điểm chung 32 và 64, cố định density, tắt các thành phần ngẫu nhiên theo pixel. Draft giảm cỡ khi kéo vẫn có thể đổi hạt, ngưỡng và màu phi tuyến. Chỉ so byte ở full.

## Nghiệm thu cục bộ

[121 test](logs/test.log) · [Build](logs/build.log) · [E2E](logs/e2e.log) · [HTML offline](logs/offline.log) · [Media và mask](logs/fullui.log) · [Phím, crop, tải](logs/editor.log) · [Relink](logs/flows.log) · [QA](logs/qa.log) · [Batch](runs/qa9-b0f54e2-03/batch.json)

Apple M3 Max, Node 24.22.1, Chrome 159.0.8154.113. Một suite nặng tại một thời điểm. Thời gian có thể dao động theo tải máy. [CPU 512²](perf.json) dùng cùng Portrait7, tính ms, mỗi bản đo một lần đầu rồi năm lần render không cache lấy trung vị. V8 mở lại dùng graph 0.8 chuyển đổi. Đã kiểm RGBA của lần mở lại và lần chỉnh opacity cuối trùng với 0.8.

| Preset | 0.8 đầu / trung vị | V8 mở lại đầu / trung vị | Match mới đầu / trung vị | Cache hit / chỉnh layer cuối bản mới |
|---|---:|---:|---:|---:|
| Riso Print | 286,8 / 265,5 | 291,0 / 298,1 | 368,3 / 310,2 | 0,2 / 27,1 |
| Faded Copy | 212,5 / 183,3 | 220,8 / 202,0 | 184,2 / 186,7 | 0,1 / 76,7 |
| Echo | 147,1 / 140,8 | 150,4 / 138,9 | 151,0 / 145,9 | 0,1 / 81,3 |
| Gameboy Camera | 21,2 / 8,4 | 23,4 / 10,5 | 9,7 / 5,1 | <0,1 / 27,2 |

Riso chậm hơn trong lần đo này, kể cả khi mở lại graph cũ. Không quy nguyên nhân cho một kernel từ một lần benchmark. Batch 20 ảnh 3840×2160, 78,31 s theo đồng hồ suite, 395.810.773 byte ZIP, 20 hash đúng thứ tự. Tổng RSS đỉnh cây Chrome 2.422.720 KiB, có thể đếm trùng trang dùng chung.

| Shift 4K offline | Số lần vẽ draft | p50 / p95 ms | Lượt vẽ/s | Refine ms | Xuất và giải mã ms |
|---|---:|---:|---:|---:|---:|
| [0.8](runs/qa9-b0f54e2-03/drag-before.json) | 50 | 34,0 / 34,9 | 24,99 | 98,3 | 1.404,8 |
| [0.9](runs/qa9-b0f54e2-03/drag.json) | 55 | 33,8 / 34,5 | 27,49 | 99,5 | 1.414,9 |

Cùng Stroke 11 và cùng SHA RGBA khi export ngay sau kéo. Mỗi bản đo một đoạn kéo 2 giây. p95 lấy trên các lần vẽ trong đoạn đó, không phải p95 của thời gian xuất.

## Mở lại bằng chứng

[Hash build](runs/qa9-b0f54e2-03/build.json) · [Log bản sao sạch](logs/clean.log) · [Bộ lọc HTML offline](logs/report.log) · [Đối chiếu source và đích](runs/qa9-b0f54e2-03/downloads.json)

Từ thư mục project, dùng Node 24, npm và Chrome desktop. Các lệnh chạy lần lượt. App và build không cần DOTAudit hay ZIP riêng. Các phép so hãng chỉ chạy khi có đủ file đã cấp quyền. Không tự tải từ hãng.

```sh
npm ci
npm test
npm run build
npm run e2e
npm run offline
node tests/profile8.js
node tests/editor.js --offline --keys
node tests/editor.js --offline
npm run qa
```

Kiểm chứng chuyên biệt dưới đây cần có commit lịch sử trong clone. Tạo thư mục baseline riêng một lần. Đặt file QA tại chỗ theo [ghi chép](live-notes.md) khi chạy phần có reference. Các script tái tạo bằng chứng có thể ghi lại báo cáo cục bộ. Không cần chạy chúng để dùng preset.

```sh
mkdir -p .private/v9/old
git archive b0f54e2 app Raster.html | tar -xf - -C .private/v9/old
node scripts/panel9.js
node scripts/contracts8.js
node scripts/curves8.js
node scripts/native9.js
node scripts/ledger9.js
node scripts/quality9.js
node scripts/bench9.js
node scripts/index9.js
```

- [settings9.js](../../scripts/settings9.js) tạo lại recipe-settings từ baseline, quan sát panel và danh sách áp dụng. Chỉ dùng khi chủ động cập nhật factory. [recipes.js](../../app/src/recipes.js) giải quyết từng slot. [graph.js](../../app/src/graph.js) đọc v1–8 thành bản chuyển đổi v9. Không lấy recipe từ tên preset khi mở file cũ. Bằng chứng giữ hình của 0.8 giới hạn ở các fixture đã thử.
- [draw.js](../../app/src/draw.js), [render.js](../../app/src/render.js), [accelerate.js](../../app/src/accelerate.js), [worker.js](../../app/src/worker.js) xử lý palette đúng input từng layer, cache, mode và đơn vị. [spatial.js](../../app/src/spatial.js) phụ trách in, tọa độ và vật liệu. [spec.js](../../app/src/spec.js), [inspector.js](../../app/src/inspector.js), [main.js](../../app/src/main.js) nối control. [Test bổ sung](../../tests/v9.test.js) và [test UI](../../tests/profile8.js).
- [summary9.js](../../scripts/summary9.js) đối chiếu đúng run lịch sử và run 0.9 đã lưu. Kết quả của lệnh QA thường trong thư mục runs có phạm vi riêng, không cộng các phép so PRISM bên ngoài lệnh đó. Chưa chạy toàn bộ qa:full, CI từ xa hoặc phát hành.

### Bổ sung sau lần mở các nhóm đóng

[Kiểm lại](detail.json) sau [lượt mở rộng](expanded.json) đã đọc được cả hai chiều của 82/82 lựa chọn radio và checkbox trong danh sách thử. Xem [ghi chép](live-notes.md) về 2 giá trị mặc định nằm dưới min nhập và 6 ô góc màu chưa phản ứng. Đây là phép đọc UI. Không gộp các lượt lặp vào tổng số tham số duy nhất. [Bản dựng sạch](logs/clean.log) đi qua npm ci, 121 test, build và cmp, không có DOTAudit hoặc handoff riêng.
