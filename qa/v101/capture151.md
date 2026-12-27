# CAP151 · Hue Curves #1 · HOLD

Base `d65be57`. [Ledger và profile](ledger151.json) · [Bảng ảnh 1:1](../../.private/cap151/compare.png) · [Patch thử nghiệm](hue151.patch). Giữ nguyên app, HTML chính, factory, Add/Reset và lock. V2 chỉ có trong bản build thử tách biệt. Không thu Y2K vì Torn còn lệch rõ.

## Kết quả

Chrome 159.0.8154.113, PNG 480×320 đục, crop toàn ảnh, Normal 100%, không mask. So x ∈ [0,480), y ∈ [0,216). Ảnh gốc có watermark vẫn nguyên vẹn. Hai PNG mới, một PNG dùng lại. Ở A và B chỉ có Hue Curves OKLAB, Amount 1, Hue/Luma Softness 0, Hue vs Hue và Hue vs Saturation phẳng 50. Panel đọc được đủ điểm. Mỗi trạng thái A/B/A/B có 4 lượt đọc preview giống nhau và mỗi lần trở lại trùng hash ban đầu. Frame và seed không hiển thị. Kiểm SHA đầu vào, đầu ra, receipt tải và panel trước/sau. Preview chỉ dùng kiểm ổn định.

| State | Native SHA | MAE RGB trước → thử | Max kênh trước → thử | Soi 100% |
|---|---|---:|---:|---|
| A · Light (0,60) (100,60) | 3aed062b | 31,1245 → 0,1104 | 124 → 1 | PASS trên chart. Không còn bạc màu và nâng xám |
| B · Light (0,65) (50,35) (100,65) | 7dcc78ce | 33,9562 → 0,1042 | 96 → 1 | PASS trên chart. Hết vạch sọc ở ramp, hướng sáng/tối đúng |
| Torn Photo 10-ui6 solo · OKLab, điểm đọc trực tiếp CAP149, softness .025/.13, Amount 1, frame 0:00.3 | 26261f2c | 8,8281 → 3,0235 | 57 → 46 | FAIL. Vàng tối và bớt bão hòa, đỏ ngả hồng, xanh dương còn lệch |

Torn là ảnh chart khác từ CAP149, không phải toàn stack. Cả hai cột Raster dùng cùng Model OKLab thủ công với tọa độ panel được làm tròn. Factory hiện hành vẫn HSV. Không dùng sai lệch nhỏ giữa điểm panel và điểm lưu để suy tham số gốc chính xác. RGB dưới đây là trung vị ô nên có thể khác mẫu một pixel.

| Input | Native | CAP150 | V2 |
|---|---|---|---|
| A xám 128 | 128 | 164 | 128 |
| B xám 128 | 128 | 77 | 128 |
| A 160,150,105 | 174,163,114 | 202,192,146 | 174,163,114 |
| B 90,130,160 | 78,114,140 | 59,98,127 | 78,114,140 |
| Torn 200,180,50 | 204,162,64 | 192,178,95 | 178,165,88 |
| Torn 255,0,0 | 237,0,34 | 211,0,49 | 237,0,74 |
| Torn 0,0,255 | 3,53,217 | 3,32,219 | 6,44,225 |

## Nguyên nhân và mức chắc chắn

- **VERIFIED** · Cùng graph, nguồn và kích thước, lặp cùng runtime ổn định. Giữa Node và Chrome, tại xám 222, a,b là (0,0) hoặc (−2,22e−16,1,11e−16). atan2 đổi ô 0 thành 109. Có 29/256 mức xám tra ô khác nhau, giải thích đủ 21 mức lệch trên Torn ở cả knots lưu và panel. A lệch 0 giữa runtime vì đường phẳng, B lệch 29. 36 ô gần xám ±1/4/16 và 33 ô màu không lệch. Native giữ đủ 256 mức xám ở cả ba ca. Bản thử kiểm R=G=B trước khi tính hue. Không dùng epsilon cho quyết định này.
- **VERIFIED** · Ở A, xám 128 giữ 128. Chỉ nhân L OKLab 1,2 sẽ cho 164, cộng 0,1 cho 158, nhân encoded 1,2 cho 154, nhân tuyến tính 1,2 cho 139. Cả bốn mô hình áp lên mọi pixel đều bị loại. Màu gần trung tính phản ứng tăng dần với chroma.
- **HYPOTHESIS** · Trial dùng gain RGB tuyến tính, đường Light tuần hoàn gốc đỏ sRGB trong OKLab. Trên B, 25 ô có chroma > .04, max sai số kênh khi dùng trục chưa xoay là 16. Đổi gốc đỏ và nội suy tuần hoàn giảm còn 1. Chỉ hai đường thử nên chưa suy được spline tổng quát. Hệ số smoothstep .004–.035 ước lượng từ 36 ô gần xám A theo sai số bình phương, hai nửa cho .004–.034 và .003–.036. Chưa chứng minh các hằng số native. Giữ nguyên cách áp Hue, Saturation và Softness.
- **HOLD** · Khóa patch SHA 7f125bff… lúc 14:03:44 UTC trước replay Torn. V2 đồng nhất Node/Chrome trên 4 graph và PNG Torn. Vẫn còn 31.267 pixel Torn có ít nhất một kênh lệch trên 5. Chưa cô lập được hue rotation, chroma transfer, đường Light nhiều điểm hay hai softness. Lần sau cần đối chứng riêng Hue vs Hue và Hue vs Saturation với Light phẳng 50, softness 0 trước khi đo lại từng softness. Không chỉnh tiếp hay áp revision cho consumer nào.

## Regression và tái lập

25 test scoped đạt (2,24 s). Kiểm 8 instance bật trong Torn Photo, Riso Print, Y2K Flash, Y2K Summer, Handheld Portra, Kitsch ×2 và Old Editorial, thêm slot tắt Light Streaks. Kiểm Save/Open, Add/Reset, explicit OKLab, Archived, Contour và 30 khóa CAP149 trên hai bản (6,02 s). Không đổi golden. 12 PNG tải thật từ web/offline của hai bản trùng preview và trùng từng cặp sau giải mã (11,90 s). Probe Node/Chrome 2,31 s và 2,19 s. Hai lượt xuất native gồm kiểm state mất 3,71 và 3,66 s. Không chạy CI hoặc full gate.

Chạy từ root với Node 24, Chrome và dependency sẵn có. Lệnh cuối cần ba bộ receipt riêng ở .private/capture/{hue151-A,hue151-B,gate149-torn}, web build CAP150 trong dist và HTML chính. Không áp patch vào working tree.

~~~sh
node scripts/capture/hue151.js
T=$(mktemp -d)
git archive d65be57 app scripts package.json package-lock.json | tar -xf - -C "$T"
(cd "$T" && patch -p1) < qa/v101/hue151.patch
(cd "$T" && npm ci && npm run build)
node scripts/capture/hue151.js --trial "$T"
node scripts/capture/replay151.js "$T"
~~~
