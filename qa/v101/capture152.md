# CAP152 · Color Balance #5 và Color Temperature #9

**HOLD cả hai mapping.** Trên HEAD `8dc44a0`, hai slot chính đều sai thị giác sau khi cấp đúng tham số. Không sửa app, factory, giới hạn Gamma, lock hoặc HTML. [Ledger](ledger152.json) · [Bảng ảnh 1:1](../../.private/cap152/compare.png) · [Chart gốc](../../.private/cap152/chart.png).

## Đối chứng

Hai PNG native mới, không có receipt solo cũ đủ điều kiện dùng lại. Không xuất holdout. Chrome QA qua UI Free, cùng chart đục 480×320, full crop, ROI x [0,480), y [0,216). Mỗi slot được cô lập trong group, Normal 100%, không mask, không có nhãn Archived hay chọn Model. Frame và seed đều UNKNOWN. Từng vòng bật → tắt → bật có 3 mẫu preview ổn định mỗi trạng thái. Bốn lượt tắt cùng hash, mỗi lượt bật lại trùng trạng thái và hash trước đó. Chỉ PNG tải về được dùng để đo. Đã kiểm receipt, input SHA `8d3daea9…` và SHA dự báo khóa lúc 14:31:01 UTC.

| Slot | Raster factory trước | Panel live và cách ánh xạ thử | Verdict |
|---|---|---|---|
| Heatwave 73-ui6 | {} → .18 / 0 / −.12, Gamma 1 | −.54 / −.79 / −.72, Keep Luma off, Gamma 2.51, thử All | FAIL trên chart |
| Washed Green 72-ui5 | Shadows, Blue .44 | −.14 / −.87 / −.69, Keep Luma off, Gamma 3.06 | HOLD, chỉ đọc panel |
| Y2K Street 37-ui5 | Warmth −.52 | 6153 / 6878 K, Gamma 2.35, thử Warmth và Tint 0 | FAIL trên chart |
| Kitsch 79-ui16 | {} → Warmth .4 | 8632 / 8156 K, Gamma 2.20 | HOLD, chỉ đọc panel |

Panel #5 không có Zone, Gamma .2–5 bước .01. Giữ Raster .1–3 vì chưa qua gate. #9 không có Warmth/Tint, panel cho 2000–10000 K và Gamma .5–10. Hai mapping thử là graph tạm trên kernel hiện hành. Không suy diễn hành vi Add/Reset của hãng hoặc toàn preset.

## Kết quả 1:1

| Solo | MAE RGB trước → mapping | Max trước → mapping | Khác biệt còn thấy |
|---|---:|---:|---|
| Heatwave | 42,623 → 15,862 | 118 → 34 | Midtone bị nâng sáng và vùng tối ngả đỏ |
| Y2K Street | 17,865 → 50,102 | 36 → 94 | Xám tối thành xám sáng, highlight ngả ấm, màu nhạt |

| Xám | #5 native | #5 mapping | #9 native | #9 mapping |
|---|---|---|---|---|
| 32 | 23/17/19 | 42/10/19 | 31/32/33 | 99/105/112 |
| 128 | 94/69/77 | 125/93/102 | 123/127/132 | 191/190/190 |
| 224 | 164/120/135 | 173/141/150 | 215/221/231 | 248/241/234 |

**#5.** Trong tone.js, nhánh All áp lũy thừa lên input rồi cộng 128 × balance. Native giữ đen và cho ramp tỉ lệ theo kênh. Phép kiểm hậu nghiệm `round(input * (1 + balance) ** (1 / Gamma))` có gain 0,734 / 0,537 / 0,602. Khớp RGBA 103.680 pixel trong ROI, kể cả ô màu. ROI_EXACT chỉ thuộc phép kiểm toán học trên Heatwave. Chưa kiểm hệ số dương, Keep Luma on hoặc ảnh thật. Lần sau nên khóa công thức trước khi đo Washed Green và kiểm riêng cách xử lý màu dương.

**#9.** Trong tone.js, kênh xanh lá của mapping thử chỉ chịu Gamma. Tại xám 128, riêng kênh này ra 190 thay vì 127. Đổi Kelvin đơn thuần không thể khắc phục. Sai số trung bình có dấu (mapping trừ native) tại ramp 0–63 là +61,53/+67,02/+71,83. Tại 192–255 còn +31,78/+19,94/+4,28. Tra từng kênh theo ramp xám native vẫn lệch tối đa 39 trên màu. Đen và vàng cùng B=0 nhưng cho B lần lượt 0 và 39. Cần cô lập Gamma với hai Kelvin cố định, sau đó đo tác động liên kênh. Chưa xác định công thức Kelvin hay thứ tự transfer.

## QA

- 20 test scoped đạt trong 1,68 s. 4 consumer full/solo và bản sao Archived/legacy, 3 fixture mỗi ca, so Save/Open theo RGBA và kiểm Reset. 30 khóa lịch sử và hai kết quả Contour khớp, tổng 4,52 s.
- 8 PNG Raster tải thật (2 state × 2 graph × web/offline) trùng preview cùng bản, Node và web/offline sau giải mã. 8,85 s. Manifest nguồn đúng. Không chạy CI hoặc full gate vì cả hai mapping HOLD.
- Đọc panel và kiểm preview 39,17 s, hai lượt native export 4,88 s, replay đo và tạo ảnh 1,77 s. [Heatwave](../../.private/capture/tone152-heat/manifest.json) · [Y2K Street](../../.private/capture/tone152-street/manifest.json) · [Dự báo](../../.private/cap152/freeze.json) · [Regression](../../.private/cap152/regress.log).
- Chạy lại `node scripts/capture/measure152.js` từ root với dự báo và hai thư mục receipt local. Script không liên hệ Effect.app. Dữ liệu native và bảng ảnh chỉ lưu local.
