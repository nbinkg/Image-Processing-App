# CAP176 · Adjust và Color · QA_PENDING

Nền `48cd76d`. [Ledger theo state và SHA](ledger176.json) · [Dự báo khóa trước đối chứng](forecast176.json) · [Khóa nguồn](lock.json) · [Raster.html](../../Raster.html). Chỉ nghiệm thu operator solo tại state đã đo. Ảnh trong thư mục QA riêng. Mỗi cột là ảnh 1:1, dùng 480×320 với y < 216 hoặc 480×640 với y < 500, opaque, Normal 100%, không mask. MAE tính trên ba kênh RGB thang 255.

| Ca | Kết quả | Đối chứng |
|---|---|---|
| Thermal #12 v2 | **PASS thị giác trên chart 0–9**. Bảy loại mới MAE 0,0001–0,0878. Lệch lớn nhất 6 ở Type 2, 8 pixel lệch trên 2. Cả 17 kết quả trước đây giữ nguyên RGBA Raster. | Effect.app / CAP176 cho [0](../../.private/cap176/adjust176-12-n0.png), [2](../../.private/cap176/adjust176-12-n2.png), [4](../../.private/cap176/adjust176-12-n4.png), [5](../../.private/cap176/adjust176-12-n5.png), [6](../../.private/cap176/adjust176-12-n6.png), [7](../../.private/cap176/adjust176-12-n7.png), [9](../../.private/cap176/adjust176-12-n9.png). [Ca 1/3/8 cũ](capture175.md). |
| Thermal Type 6 trên ảnh độc lập | **PASS thị giác**. Offsets +0,17/−0,08/+0,10, Shift 0,11, Repeat 1,6, Invert tắt, Edges bật, Range 0,38. MAE 0,2606, max 1. Chưa có ảnh thật cho từng loại còn lại ngoài 1/3/6/8. | [Effect.app / CAP176](../../.private/cap176/adjust176-12-photo6.png) |
| Color Temperature #9 v2 | **PASS thị giác tại 4 ca khóa trước**, max 1. MAE 0,0389 ở [9270 → 4210](../../.private/cap176/adjust176-9-endpoint.png), 0,0078 ở [2000 → 10000](../../.private/cap176/adjust176-9-limits.png), Gamma 1. [Add](../../.private/cap176/adjust176-9-add.png) 9249 → 8026, Gamma 2,2 đạt 0,0485. [Ảnh thật Kitsch](../../.private/cap176/adjust176-9-photo.png) 8632 → 8156 đạt 0,0178. | Ba cột Effect.app / kernel CAP175 với cùng Kelvin, Gamma, Warmth và Tint bằng 0 / CAP176. Cột giữa không phải recipe cũ. |
| Color Temperature, kiểm lại | [8156 → 5000](../../.private/cap176/adjust175-9-prediction.png) đạt 0,0458 so với dự báo QA CAP175 0,268. [Ảnh Y2K Street](../../.private/cap176/temperature161-photo.png) đạt 0,0286. Equal 8156 K Gamma 1 **ROI_EXACT**, Gamma 2,2 **NEAR** do native rò màu nhẹ trên kênh tối, MAE 0,1075, max 5. | Giữ identity khi Kelvin bằng nhau. Phần mở rộng Kelvin/Gamma của Raster và Warmth/Tint chưa có đối chứng hãng. |
| Color Grading #0 | **NEAR** ở [Strength 0](../../.private/cap176/grade176-0.png), [0,01](../../.private/cap176/grade176-1.png), [1](../../.private/cap176/grade176-100.png), max 1. **HOLD** ở [0,5](../../.private/cap176/grade176-50.png), MAE 1,4567, max 4. | Effect.app / CAP176. Wheel trung tính, Global EV +1, Sat 1. |
| Hue Curves #1 | **HOLD**. Chưa có phép thử mới tách biệt gamut và truyền màu ở endpoint bão hòa. | Giữ nguyên. |

## Cơ chế và phạm vi

- **Thermal** giữ nguyên cách xử lý tone, đảo, Shift, Repeat và Edges. Điểm gãy của ramp xám cho phép dựng từng gradient theo đoạn thẳng. Không đưa bảng pixel, ảnh native hoặc LUT hãng vào ứng dụng. Heat, Smooth, Linear dùng palette riêng. Project HEX cũ giữ schema cũ.
- **Temperature** chuyển RGB vào miền lũy thừa Gamma, đổi sang đáp ứng nón bằng Bradford × sRGB→XYZ, dùng sắc độ Planck theo Kelvin dưới dạng (x,y,1−x−y). Co giãn L/M theo tỉ số đích/nguồn. Kênh S dùng S đích nhân (S đầu vào / S nguồn) mũ (S nguồn / S đích)^0,0834. Đổi ngược, giới hạn rồi giải Gamma. Đây là mô hình kiểm nghiệm của Raster. Một ma trận RGB cố định bỏ qua phụ thuộc cường độ của S. Bốn SHA dự báo toàn ảnh khớp code tích hợp. Y2K Street và Kitsch mới lấy đúng Kelvin/Gamma theo panel. Bản lưu không marker và Archived giữ công thức cũ.
- **Grading** đo trung bình 64 dòng cho mỗi mã xám. Ở Strength 0,5, sai số trung bình của trộn encoded là 1,5874, trộn tuyến tính sau giới hạn đầu ra EV là 0,0412, nhân EV theo Strength là 4,3769, trộn tuyến tính trước giới hạn là 2,6702. Xám 128 cho trung bình 154,08 so với Raster 152. Chưa đủ căn cứ đổi cách trộn các wheel màu. Chỉ lưu phép thử.

## QA cục bộ

16 PNG native mới (8 Thermal, 4 Kelvin, 4 Grading) và 26 dùng lại. Tổng thời gian các lượt thu thành công 135,88 s, replay 2,32 s. Build 7,43 s. Web 96.206.110 byte, HTML 98.094.848 byte. Không có native full stack mới.

- Consumer 16,90 s. 18 graph × 3 đầu vào, 54/54 graph cũ khớp byte sau mở lại. Chỉ hai factory #9 đổi, năm factory #12 và 11 look bảo vệ giữ nguyên. Kiểm registry 89/89 texture, không đo lại native texture.
- Inspector Chrome offline 12,10 s. So preview thẳng trước Canvas cho 10 gradient và 3 palette riêng. Kiểm Undo, Save/Open, 9 trường số và Add → Reset → chỉnh tay → xuất PNG cho 7 slot. Panel 893 descriptor, 158 panel trong 8,12 s. Probe 2 operator trong 1,96 s.
- Xuất thật 32,54 s, 9 ca web và 9 ca HTML. PNG giải mã khớp theo cặp, gồm 3 ca solo, 3 preset và chuỗi #5 → #9 → #12 → #12 → #6. Hai operator ở CPU, hai đầu chuỗi chạy CPU, WASM hoặc WebGL2. Không thay backend mặc định.

## Chạy lại

Dùng thư mục riêng có đủ manifest và PNG theo ledger. Tạo thư mục baseline trống trước khi giải nén nếu chưa có. Dùng toolchain của repository.

```sh
mkdir -p .private/cap176
git archive 48cd76d app/src | tar -x -C .private/cap176
node qa/v101/replay176.mjs
node qa/v101/consumers175.mjs --tone176
npm run build
node qa/v101/fields174.mjs --tone176
node tests/export162.js --tone176
node tests/panels5.js
node scripts/probe.js --tone176
```

## Kiểm tra trước bàn giao

- **21/21** test theo phạm vi đạt trong 2,04 s. Hai lần thử tải liên tiếp khi đổi palette quá nhanh gặp timeout. Đã tách kiểm preview trực tiếp khỏi xác minh file. Khi đợi 350 ms sau khi render xong mỗi mode, Chrome lưu và giải mã đúng 13/13 file project trong 8,93 s. Chưa xác định nguyên nhân timeout khi tải dồn.
- [CI #82 của nền CAP175](https://github.com/nbinkg/Image-Processing-App/actions/runs/52604976725) lỗi ở `npm test`. API chi tiết trả 403. Local chạy một lượt `npm test` trong 314,39 s, 357 đạt và 2 lỗi fixture. Một lỗi tái hiện trên cả nền 48cd76d và candidate. Test v1 ghép marker Thermal v2 vào ba trường lưu đời v1, dẫn đến thiếu ShadowOffset. Bỏ marker ghép sai chỉ khi dựng 77 descriptor v1, giữ nguyên 142 recipe, 219/219 mở được. Kiểm ngược xác nhận v2 thật thiếu ShadowOffset vẫn bị từ chối.
- Lỗi còn lại nằm ở fixture CAP110. Y2K Street và Kitsch lịch sử cần Warmth −0,52 và +0,4, 6500/6500 K, Gamma 1 không marker theo 9c9d1d9. Đã phục dựng các trường đó trong test, giữ nguyên golden. Sau sửa, `node --test --test-concurrency=1 tests/capture110.test.js tests/still.test.js tests/capture176.test.js` đạt **12/12** trong 1,84 s. Không chạy lại toàn suite, chưa chạy gate tích hợp cuối hay CI của candidate. Tổng thời gian từ mốc bắt đầu đến kiểm tra lock khoảng 21 phút, gồm thời gian chờ và kiểm lỗi.
