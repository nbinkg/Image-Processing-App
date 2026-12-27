# CAP140 · Global wheel của Color Grading #0

**HOLD.** Đường HEX làm lệch hướng và cường độ tint. Một phép thử dùng trực tiếp radius/hue khôi phục màu trên xám chưa clip ở 175°, nhưng sai khác vẫn dễ thấy trên màu bão hòa. Không promote. Không đổi v2, Add/Reset, factory hoặc project. Bản chính từ `f5ec09cc47e8ade76d1c93ab1227ed1e6ac0da9c`.

[Bảng ảnh 1:1](../../.private/cap140/compare.png) · [Chỉ hai wheel](../../.private/cap140/solo.png) · [Ledger, SHA và consumer](ledger140.json) · [Chi tiết từng ca](../../.private/cap140/results.json)

Cột từ trái qua phải là Effect.app, Raster mặc định, Raster v2, v2 thử cách chuyển Global mới. Hàng theo bảng dưới. Mỗi cột 480 px, xem ở 100%. Tất cả chỉ bật #0, không nghiệm thu nguyên preset.

| State solo | MAE RGB mặc định / v2 / thử | Kết luận sau soi ảnh |
|---|---|---|
| Radius 0,5 hue 175° | 14,25 / 14,25 / 5,61 | NEAR trên xám, FAIL toàn chart. Xanh lá quá thuần, xanh lam quá rực. |
| Radius 1 hue 175° | 13,10 / 13,10 / 9,04 | NEAR xám chưa clip, FAIL toàn chart. Xanh lá mất thành phần lam, vùng tối lệch sáng. |
| Fight Club 45-ui2 | 12,79 / 12,79 / 13,38 | FAIL. Ramp xám cải thiện, đỏ chuyển tím hơn. |
| Heatwave 73-ui5 Sat 1,1 | 25,85 / 27,90 / 25,34 | FAIL. Ám xanh còn rất rõ, dải đỏ mất màu. |
| Heatwave Sat 0 | 44,01 / 1,27 / 1,27 | NEAR. Vẫn còn lệch sáng như v2. |
| Ảnh thật độc lập Sat 0 | 47,89 / 1,46 / 1,46 | NEAR. Khớp v2 từng byte. Không có tint đầu ra để kiểm phép đổi wheel. |

## Bằng chứng và giới hạn

- [Neutral](../../.private/cap140/neutral.json) thử trước khi xuất. Add so với stack trống trên preview 481×320 có 106 kênh lệch một mức, lớn nhất 1. PASS thị giác preview, không phải byte-exact. Bật/tắt/bật lại khôi phục hash. Panel có 27 control, 32 giá trị, checkbox duy nhất là Show Zones. PreserveLightness không được UI native công bố. Raster giữ true, chỉ đo ΔL.
- [Radius 0,5](../../.private/capture/grade140-half/manifest.json) và [radius 1](../../.private/capture/grade140-full/manifest.json) là hai PNG mới. Cùng [chart](../../.private/cap139/chart.png) 480×320, y < 216. Không đổi EV 0, Sat 1, Strength 1, năm wheel vùng 0/0°, pivot −4/0/1,2/2, Falloff 1, Show Zones off, Normal 100%, không mask. So readback trước và sau tải, SHA input, PNG, RGBA và receipt. Seed/frame UNKNOWN.
- [Bốn PNG CAP139](capture139.md) tái dùng gồm ba chart và ảnh 480×640 y < 500. Giữ raw từ mapping và ledger, kể cả slot, wrapper, Sat đã chỉnh. Khóa một candidate lúc 07:52:15 UTC trước replay. Không thêm capture. Không có ảnh thật độc lập còn tint, chưa đủ gate rollout.

## Vì sao đổi cách chuyển wheel

Đo OKLab trên RGB giải mã sRGB. Dùng một mẫu mỗi mức xám tại x = 112 + mức, y = 16. Loại mẫu có kênh 0/255 khi suy hướng. Đây là hệ tọa độ phân tích, chưa xác định không gian nội bộ của hãng.

| 34 mức chung 189–222 native | ΔL | Δa | Δb | C | Góc |
|---|---:|---:|---:|---:|---:|
| 0,5 | −0,00004 | −0,07518 | +0,00609 | 0,07543 | 175,37° |
| 1 | −0,00042 | −0,14991 | +0,01340 | 0,15050 | 174,89° |

Tỷ số 1,995. Tại 0,5, C trung bình theo dải 72–127 / 128–191 / 192–237 là 0,07523 / 0,07534 / 0,07532. Tại 1 chỉ còn 34 mức hợp lệ. [Số đo theo dải](../../.private/cap140/diagnostic.json). Hai mốc phù hợp quan hệ gần tuyến tính tại hue này, chưa chứng minh toàn dải.

`scripts/settings10.js:tint` → `tone.js:grade` biến raw thành HEX rồi lấy a/b OKLab. Trước khi clip, #41c0b5 cho C 0,11069 góc 186,82°, #01ffea cho 0,15886 góc 184,32°. Raster full radius không còn mức xám nào đủ ba kênh ở trong biên. Không suy góc từ sample đã clip.

[Thử nghiệm](../../scripts/capture/wheel140.js) chạy trên bản sao riêng của cùng hàm grade, kiểm bản không can thiệp khớp RGBA render v2 trên cả sáu ca. Chỉ thay a/b Global bằng 0,15 × radius × (cos hue, sin hue). Không đổi các wheel vùng, EV, Sat, pivot, clipping hoặc thứ tự layer. Ở xám 204 radius 1, native 50/236/198, mặc định 0/237/216, thử 51/235/199.

[Đo RGB/CMY](../../.private/cap140/boundary.json) lấy sáu hàng y = 48,80,112,144,176,208, mỗi hàng 256 mức. Ở 0,5 và 1, MAE khi cả hai ảnh không chạm biên là 0,54 và 0,33 trên 513 và 259 mẫu. Khi cả hai cùng có kênh 0 hoặc 255, MAE là 9,17 và 12,35 trên 1.013 và 1.274 mẫu. Tách riêng 10 và 3 mẫu hỗn hợp. Ví dụ tại x=304 y=80, input 24/192/24, radius 1, native 0/197/118, thử 0/214/0. Lỗi này đã có với các zone trung tính. Cần phân biệt cách xử lý biên màu với phép cộng chroma, chưa xác minh công thức gamut. Lỗi crossed pivot CAP139 vẫn độc lập, chưa có bằng chứng bỏ sort là đủ. Dừng sau một candidate.

## Kiểm tra nội bộ

- [Consumer union một lượt](../../.private/cap140/regression.json) 24,579 s. 43 graph × 3 fixture, 129/129 mặc định và project cũ khớp HEAD, gồm đủ 25 preset #0, Echo, Pink, Crumpled, Paper Towel và ba đường Teal. 75/75 lần lưu/mở v2 khớp. Candidate raw chỉ ở QA, không gắn vào factory.
- [31 test](../../.private/cap140/tests.log) 1,956 s, có Archived, migration, cách ly raw. Build 1,472 s, cảnh báo Vite chunk lớn. Raster.html cùng SHA với HEAD. [Chrome offline](../../.private/cap140/offline.json) 6,635 s và [web](../../.private/cap140/web.json) 6,978 s, 17/17 cặp PNG tải thật khớp sau giải mã và với preview full. Bao gồm Add/Reset/Undo/Save/Open, mặc định và v2. Cột QA thứ tư không có trong bản web/offline.
- [Phiên capture thành công](../../.private/cap140/live.log) 8,021 s đến receipt thứ hai, không tính khởi động và lượt kiểm identity ban đầu. Replay hai ca 0,518 s, sáu ca 1,120 s. Không CI hay broad audit.

## Chuẩn bị #71 · PREVIEW_ONLY

[Readback](../../.private/cap140/next.log) 11,790 s. 29 slot bật, 20 nhóm params, 5 nhóm lặp theo source. Kitsch ui12 Blurriness +1 (Raster Strength −1), Threshold 1, Ringing 1→0→1 giữ nguyên hash preview. Static Grain ui11 Blurriness −5 (Raster +5), Threshold 1, Ringing 1 khác ui10 và ui9 cùng 0,2. Hai slot 0,2 khớp preview. Chỉ sàng lọc các instance này, không suy các nhóm còn lại. Ưu tiên #71 wave sau, kiểm phản ứng Ringing theo dấu bằng cạnh sắc. Không đổi kernel #71.

~~~sh
mkdir -p .private/cap140/head
git archive f5ec09c app/src package.json | tar -xf - -C .private/cap140/head
node scripts/capture/measure140.js
node tests/consumers132.js --grade140
node --test --test-concurrency=1 tests/{capture123,capture136,capture139,v4}.test.js
npm run build
node tests/mix128-browser.js --grade140
node tests/mix128-browser.js --grade140 --web
node scripts/capture/check140.js
~~~
