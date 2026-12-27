# CAP136 · Curves ApplyMode và Dither

Baseline `6f382851f765095385922984407bd5741bddd257`. [Bảng ảnh 1:1](../../.private/cap136/compare.png) · [Graph, RGBA, dự báo từ Normal native](../../.private/cap136/results.json) · [Đúng thứ tự HEX](palettes136.json) · [Regression theo preset](../../.private/cap136/regression.json).

## Curves #2

| Ca solo | MAE RGB CAP135 → CAP136 | Đỉnh trước → sau | Soi 1:1 |
|---|---:|---:|---|
| [Normal](../../.private/capture/slot136-n/manifest.json) | 0,1735 → 0,1735 | 3 → 3 | PASS, RGBA Raster bất biến |
| [Color](../../.private/capture/slot136-c/manifest.json) | 2,4826 → 0,1518 | 33 → 3 | PASS, hết chênh độ sáng ở dải đỏ và cyan |
| [Luminosity 15-ui10](../../.private/capture/slot136-15/manifest.json) | 5,2535 → 0,3462 | 19 → 11 | PASS thị giác, còn sai số hẹp ở vàng |
| [Bronze Vessel 122-ui14](../../.private/capture/slot136-122/manifest.json) | 0,2960 → 0,2541 | 2 → 2 | PASS, thay đổi nhỏ trên ảnh thật |
| [Tracing Paper 127-ui2](../../.private/capture/slot136-127/manifest.json) | 0,2960 → 0,2541 | 2 → 2 | PASS, có receipt riêng |

Chrome QA, Free. 0 PNG cũ khớp state, 5 tải mới và 4 SHA kết quả khác nhau. Chart RGB/CMY + xám 480×320 SHA 996d65bf… dùng y < 216. Chân dung CAP135 480×640 SHA ec81737e… dùng y < 500. Crop toàn ảnh, giữ watermark trên bản gốc. Frame và seed UNKNOWN. Cả 5 ca có Normal 100% ngoài layer và không mask. Đối chiếu ở cấp operator. Chưa nghiệm thu toàn preset hoặc wrapper Neon Split native 54%.

Free khóa đổi Apply Mode. Giữ 15-ui10 L nguyên trạng. Dùng UI kéo các điểm trong hai layer vốn mở ở N (Riso Print ui1) và C (Soft Editorial ui1), tắt các layer khác. Sau làm tròn tọa độ panel tới 0,01%, cả 14 điểm trên bốn kênh đều trùng với 15-ui10. Đây là ba layer độc lập, không đổi radio bị khóa. Raster dùng Natural và nguyên knots factory trong cả ba lượt, lệch tối đa 0,01 điểm phần trăm với readback. Không xác nhận thuật toán spline nội bộ của hãng.

Để loại ảnh hưởng của spline Raster, dùng trực tiếp PNG Normal native làm đầu vào phép trộn. Dự báo với trọng số 0,30 / 0,59 / 0,11 cho MAE C 2,4674 và L 5,1532. Với 0,299 / 0,587 / 0,114 là 2,5544 và 5,1641. Rec.709 trên RGB mã hóa cho 0,1074 và 0,2124. Sai số lớn đến từ trọng số luma nội bộ. Curves v2 dùng 0,2126 / 0,7152 / 0,0722 ở Natural C/L. Giữ nguyên Normal, spline, phép giới hạn gamut, alpha, mask và blend ngoài. Add, Reset và factory hiện hành nhận marker v2. Graph cũ không marker vẫn dùng phép trộn cũ. Không thay Archived.

Dải xanh lam và magenta trước đây sáng hơn native. Ở Luminosity, x 407–412, y 192–215 trong ROI vàng còn 144 giá trị kênh lệch trên 5/255, tối đa 11. Không thấy khác biệt đáng kể khi xem 1:1. Chưa cô lập sai số gần bão hòa giữa làm tròn, spline và giới hạn gamut nên giữ nguyên các phần đó. Alpha native ở các ROI này đục. Không có kết luận pixel-exact native.

## Dither #30

| Slot | Label | Colors | Kết quả mapping |
|---|---|---:|---|
| [Faded Copy 11-ui2](../../.private/capture/slot136-11/pink.json) | Crystals | 18 | PASS |
| [Bvel Wave 89-ui3](../../.private/capture/slot136-89/pink.json) | Crystals | 18 | PASS |
| [Scribble 29-ui4](../../.private/capture/slot136-29/pink.json) | Sunny | 8 | PASS |
| [Scribble Frames 87-ui2](../../.private/capture/slot136-87/pink.json) | Primaries | 18 | PASS |
| [Grunge Dither 101-ui2](../../.private/capture/slot136-101/pink.json) | Ocean | 12 | PASS |

5 readback mới, không cần xuất PNG native Dither để xác minh nhãn. Tất cả 18 HEX từng panel khớp đúng thứ tự namedInks. Slider 2–18 bước 1 chọn N màu đầu. Recipe lưu tên trong metadata nhưng params.Palette vẫn là Custom. Sửa đúng năm trường cùng provenance trong book. Giữ swatch, revision, kernel và Adaptive. Test cô lập giữ nguyên RGBA so với Custom. Chrome đã chỉnh màu thứ hai Sunny, chuyển Custom, Undo về Sunny rồi mở lại Custom. Không suy rộng sang độ khớp pattern hoặc Grunge khác.

## Regression

- [47 test](../../.private/cap136/verified.log) trong 2,515 s và [6 test migration/knots](../../.private/cap136/legacy.log) trong 1,112 s. Lần đầu có hai test dùng sai state lịch sử. Khôi phục marker vắng mặt và Custom v3 cho fixture, giữ nguyên golden. Fixture CAP126 cũng cần cả ba node không marker. Đã kiểm điều kiện nhận segment, không benchmark GPU.
- Một lượt 24,253 s gồm 79 consumer #2 hoặc #30, Pink, Crumpled và Teal Original. 82 graph × 3 fixture. 246/246 lượt mở graph cũ giữ RGBA và 246/246 graph mới mở lại khớp. 36 slot C/L, 34 bật. 23 preset mới đổi RGBA trên ít nhất một fixture, đều có C/L bật. Echo, ba đường Teal và sáu slot CAP135 được giữ. Bronze và Tracing có thay đổi dự kiến tại Curves.
- Build 1,456 s. Raster.html SHA-256 `d40a94ee7674badc64b8f6d80581f2e0de230ccdc20c7cd09afa512abf6c77ea`. [Chrome offline](../../.private/cap136/offline.json) 6,615 s và [web](../../.private/cap136/web.json) 6,967 s. 15 cặp PNG tải thật khớp preview full và giữa hai bản. Không chạy CI.
- Replay có kiểm receipt 1,116 s. Các mốc là thời gian thực của lệnh, gồm khởi động. Dữ liệu native nằm riêng trong .private, không đưa vào build.

~~~sh
mkdir -p .private/cap136/head
git archive 6f38285 app/src package.json | tar -xf - -C .private/cap136/head
node scripts/capture/measure136.js
node --test --test-concurrency=1 tests/{v9,v10,semantic104,capture110,capture117,capture123,capture126,capture135,capture136}.test.js
node --test --test-concurrency=1 --test-name-pattern='slot contract|Curves Add|Natural with|Master first|All observed slots|Migrating a V7' tests/{v7,v8}.test.js
node tests/consumers132.js --apply136
npm run build
node tests/mix128-browser.js --apply136
node tests/mix128-browser.js --apply136 --web
~~~
