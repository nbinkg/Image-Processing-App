# CAP139 · Color Grading #0

**HOLD v2.** Từ `6068b5c01de42777414d6b8fe0d138a118dbadf0`. V2 sửa hành vi mất màu khi Global Saturation về 0. Tại 1,1 của Heatwave, sai lệch màu tăng. Chỉ graph thử Oklab có marker 2 dùng nhánh mới. Add, Reset, factory và các graph lịch sử giữ nhánh cũ. Không bật thử trên Archived. Không sửa #71 vì có regression.

[Bảng ảnh 1:1](../../.private/cap139/compare.png) · [Ledger, wheel raw và SHA](ledger139.json) · [Thông số và kết quả](../../.private/cap139/results.json)

Cột trái Effect.app, giữa Raster mặc định, phải v2. Từ trên xuống là Fight Club 45-ui2, Heatwave 73-ui5, Heatwave Saturation 0 và ảnh thật độc lập Saturation 0. Mỗi lần chỉ bật Color Grading. Không nghiệm thu full preset. Tất cả PNG native và ảnh đối chứng giữ trong .private.

## So trước khi sửa

Không có PNG cũ khớp đầy đủ. Tái dùng mapping, bảng Add CAP118 và runner. 4 PNG mới. [Chart](../../.private/cap139/chart.png) 480×320 có ramp xám và RGB/CMY, x 112–367 là input 0–255. Đo ngoài watermark y < 216. [Ảnh thật](../../.private/capture/grade139-satPhoto/raster-photo118.png) 480×640, y < 500. Cả hai full crop, Normal 100%, không mask. Frame/seed UNKNOWN. Xác minh readback trước và sau, danh sách tải, inode, thời gian, SHA input và PNG, RGBA giải mã. Tên file Fight Club có hậu tố timestamp khi Chrome trùng nhiều tên, đã xác minh lại trên tab gốc và nhận đúng file mới, không tải lần hai.

Đọc live 32 giá trị kể cả opacity và checkbox. Khớp lịch sử ở cả hai slot. Bán kính/góc theo thứ tự Global, Black, Shadow, Light, Highlight, Specular.

| Slot | Wheel radius/hue | EV từng wheel | Saturation từng wheel |
|---|---|---|---|
| [Fight Club](../../.private/capture/grade139-fight/manifest.json) s777067afae11 | .14/69°, .30/142°, .28/221°, .10/40°, .30/92°, .24/186° | 0, −1, −.36, −.54, 0, −.09 | 1, .73, .92, .95, 1.02, .86 |
| [Heatwave](../../.private/capture/grade139-heat/manifest.json) sfec818ed939c | 1/175°, .01/10°, 0/0°, .03/342°, .16/12°, 0/0° | .57, .06, −.18, .44, 0, 0 | 1.1, 1.04, 0, 1, 1, 1 |

Cả hai Strength 1. Không cần đổi Strength vì lỗi màu đã xuất hiện ở mức tối đa và phép đổi Saturation giữ nguyên Strength. Không suy ngược HEX. Raster vẫn dùng WHEEL_TO_RGB_APPROX. Màu #01ffea là mapping Raster của 1/175°.

- **PREVIEW_ONLY** [Add](../../.private/cap139/add.json) → [+1 EV](../../.private/cap139/ev1.json) → 0. Giữ wheel trung tính. RGB xám 32/64/96/128/160 trên preview thành 47/90/132/175/218, Raster 47/90/133/176/218. Preview CSS rộng 481 px khi canvas 480 px. Chưa thấy lý do đổi đơn vị, không xác nhận pixel-exact.
- **FAIL hành vi pivot**. [Heatwave](../../.private/cap139/heat.json) 1.05/.90 → [.90/1.05](../../.private/cap139/pivot.json) → 1.05/.90. Cả hai giá trị được giữ nguyên khi đọc lại. Preview b3ff35c4 → 33add608 → b3ff35c4. [Show Zones](../../.private/cap139/zones.json) cũng đổi f95c2b01 → 379ceeb8 → f95c2b01. Raster sort nên hai ảnh giống hệt. Chưa có căn cứ chọn công thức weighting khi pivot cắt nhau. Giữ nguyên theo giới hạn một cơ chế.
- **PASS hành vi Saturation 0 ở v2**. [1.1 → 0 → 1.1](../../.private/cap139/sat0.json) khôi phục đúng hash preview. Mốc [.5](../../.private/cap139/sat05.json) vẫn có tint yếu hơn. [PNG 0](../../.private/capture/grade139-sat0/manifest.json) xác nhận độ lệch kênh tối đa 1 trên toàn ROI. Raster cũ nhân Saturation vào chroma nguồn rồi cộng tint. V2 nhân cả tổng tint bằng Saturation trong grade() ở tone.js, giữ nguyên EV, wheel, zone và wrapper. Đây là giả thuyết tuyến tính giữa các mốc. Chỉ endpoint mất màu được chứng minh.

## Nghiệm thu solo

| State | MAE RGB cũ → v2 | Kết luận thị giác |
|---|---:|---|
| Fight Club 1 | 12,79 → 12,79 | FAIL. Highlight xanh lục, thiếu đỏ. Global Sat 1 nên v2 giữ nguyên. |
| Heatwave 1,1 | 25,85 → 27,90 | FAIL. Ám cyan quá mạnh trên xám, dải đỏ mất màu thêm. |
| Heatwave 0 | 44,01 → 1,27 | NEAR. Đã mất ám cyan, còn lệch độ sáng ở một số đoạn ramp. |
| [Ảnh thật Heatwave 0](../../.private/capture/grade139-satPhoto/manifest.json) | 47,89 → 1,46 | NEAR. Mặt và áo về trung tính, còn sai số chuyển sáng. |

Fight Club có MAE trên ramp xám ở ba khoảng input 0–63, 64–159, 160–255 là 6,72 / 10,72 / 26,30. Đây là dải chẩn đoán, không phải biên zone native. Đầu vào 192 cho native 188/179/155, Raster 163/199/109. Heatwave 0 trên ảnh thật có trung bình max(R,G,B) trừ min(R,G,B) giảm từ 135,96 xuống 0. Khóa candidate lúc 07:26:52 UTC trước ảnh thật. Không chỉnh thêm sau holdout. Bước độc lập còn thiếu để phân biệt độ mạnh và hướng wheel là Global tint đơn ở bán kính khác 0 trên ramp trung tính với mọi zone trung tính, EV 0, Saturation và Strength 1.

## Regression

- [Một lượt union](../../.private/cap139/regression.json) 24,286 s. 43 graph × 3 fixture. Cả 129 giữ RGBA mặc định và mở lại graph cũ. Gồm 25 consumer đang bật, ba đường Teal, Echo, Pink, Crumpled, Paper Towel và các mốc đã duyệt. Bật thử marker trên 25 consumer làm đổi 13 preset ở ít nhất một fixture. 75/75 lượt thử save/open khớp. Không promote preset nào.
- [37 test local](../../.private/cap139/tests.log) 6,852 s. Build 1,462 s, cảnh báo kích thước chunk Vite. SHA Raster.html `f2a8e49020fdb006c27b8c51f6fe43e979e485c10eff10871aceccf836cdd139`. [Offline](../../.private/cap139/offline.json) 5,586 s và [web](../../.private/cap139/web.json) 5,835 s. 13 cặp PNG thật khớp preview full, web và offline sau giải mã. Có Add, Reset, Undo và mở lại graph v2.
- Preview ba panel 14,658 s. Heatwave chart gồm hai export và preview bổ sung 9,431 s. Ảnh thật 8,468 s. Fight Club có gián đoạn kiểm tên file nên không tính thời gian liên tục. Replay 4 receipt 0,649 s. Không chạy CI hoặc broad audit.

~~~sh
mkdir -p .private/cap139/head
git archive 6068b5c app/src package.json | tar -xf - -C .private/cap139/head
node scripts/capture/measure139.js
node --test --test-concurrency=1 tests/{capture108,capture123,capture136,capture139,v4}.test.js
node tests/consumers132.js --grade139
npm run build
node tests/mix128-browser.js --grade139
node tests/mix128-browser.js --grade139 --web
~~~
