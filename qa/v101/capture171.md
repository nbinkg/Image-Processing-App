# CAP171 · Polaroid 600 và độ chính xác giữa hai Exposure

HEAD `5214962` · [Ledger và SHA](ledger171.json) · [Replay](../../scripts/capture/closure171.js) · [CI #77](https://github.com/nbinkg/Image-Processing-App/actions/runs/52464650050)

**Chỉ thay QA.** 2 PNG native mới, 7 PNG cũ khác nhau. Giữ 87/89 slot đã nhận, renderer và các graph cũ. Không có xác nhận native full preset hoặc backend mới.

## A · Layer Mix 75-ui1

**PASS thị giác cho mô hình trên hai state đã đo. HOLD cho production.** [Ảnh D0 1:1](../../.private/cap171/photoD0.png) · [Ảnh D1 1:1](../../.private/cap171/photoD1.png). Từ trái sang phải là Effect.app, đối chứng QA CAP170, thử nghiệm QA CAP171. Cả hai mô hình đều được cấp scan thật. Không phải so với factory procedural.

Ảnh 480×640 `ec81737e…`, không crop, y < 500. Scan `2658abeb…`, Fill .78, curve RGB qua (58.88,45.79), Key hiển thị #73ff00, T .27, S .09, Mix 1, Normal 100%, Matte Alpha, không mask, frame 0:00.0. A/B/A/B khớp hash preview D1/D0 của CAP170. Chỉ tải thêm [D0](../../.private/capture/key171-75/manifest.json), dùng lại [D1](../../.private/capture/blind170-75/manifest.json). Không nhập lại HEX. OFF cùng ảnh chỉ là preview có kiểm trạng thái khôi phục. Cột OFF bên dưới dùng scan lấy mẫu qua curve, đối chứng riêng bằng PNG OFF 480×320 của CAP168. Không coi screenshot 481×640 là PNG 480×640.

| x tại y172 | Nguồn | OFF mô phỏng | Native D0 | Native D1 | D0 đo Key sau → trước curve |
|---|---|---|---|---|---|
| 394 | 24/3/0 | 28/232/28 | 24/3/0 | 24/3/0 | 24/3/0 → 24/3/0 |
| 395 | 23/2/0 | 157/224/156 | 157/224/156 | 175/203/208 | 120/163/113 → 157/224/156 |
| 396 | 22/3/0 | 224/232/222 | 224/232/222 | 226/229/230 | 224/232/222 → 224/232/222 |

**Điều đã cô lập.** Ở x395 sai lệch đã có khi Despill bằng 0. Giữ nguyên decoder, UV, lấy mẫu, RGB curve dùng cho màu xuất, alpha và bộ đo Y601/CbCr của CAP170. Chỉ đổi đầu vào tính khoảng cách Key từ màu qua curve sang mẫu thô. Tại y172, mẫu thô 183.49/232.87/182.83 cho hệ số giữ mực .999966 thay vì .724929. Quan sát D0 cho 1. Cả 388 điểm đục ở x395 khớp OFF mô phỏng trong 2 mã. Ở x394 và 396 không có điểm lệch quá 20 ngay từ đầu. Ở x85 có thêm một điểm D0 lệch trên 20 đã hết, x200 là đối chứng vùng xanh.

| Ca | Max RGB trên đen trước → thử | Pixel >20 | MAE trên đen | Max trên trắng sau |
|---|---:|---:|---:|---:|
| Ảnh D0 | 61 → 2 | 169 → 0 | .07247 → .04558 | 2 |
| Ảnh D1 | 58 → 3 | 123 → 0 | .07215 → .04699 | 3 |
| Chart D0, T .17 S .50 | 10 → 2 | 0 → 0 | .09143 → .06465 | 2 |

Trên ảnh, D0 và D1 native có cùng alpha. Chênh alpha giữa mô hình và native tối đa 1. 3.901 điểm alpha một phần có sai lệch tối đa 2 mã RGB sau ghép đen hoặc trắng. Các chart OFF, D0, D.5, D1 ở T .27/S .09 vẫn trong 2–3 mã. Tất cả các số là trên ROI ngoài watermark.

**Giới hạn.** Độ phủ trước curve giải thích dữ liệu đã thử, không xác nhận implementation nội bộ. D1 vẫn dùng giả thuyết Despill xanh CAP169, chỉ trong QA. Preview nhập lại HEX khác factory ở 17 điểm. Trong 103.464 điểm preview giống nhau ở D0 của hai key nhập rõ #73ff00 và #00ff00, có 325 điểm khác hơn 1 mã tại D.5. Chưa biết độ chính xác key gốc. Nếu chỉ làm tròn mỗi kênh tối đa nửa mã thì trong mô hình này độ đổi khoảng cách bị chặn bởi hypot(.713,.564)/255 và độ đổi coverage dưới .060, không đủ giải thích sai số 61. Không dùng màu nhập lại thay state factory. Ảnh D1 từng dùng để phát hiện lỗi, chart cũ là đối chứng khác nguồn đã biết. Chưa có PNG đổi key trên ảnh độc lập. Cần khóa luật Despill theo màu key rồi dùng cùng một ảnh chưa tham gia chẩn đoán, đối chiếu D0/D1 ở key khác trước khi promote.

## B · Exposure #3, Gamma 1

[Chart 1:1](../../.private/cap171/precision.png) · [Receipt stack](../../.private/capture/precision171/manifest.json) · [Dự đoán trước capture](../../.private/cap171/frozen.json). Chart CAP147 SHA `5a82accc…`, 480×320, y < 216. Kiểm lại PNG solo +1.47 EV của CAP147 trên đúng ROI. PNG cũ chưa có stack đối xứng. Preview nguồn = EV0, −1 = −1→0 và −1→+1 khôi phục sau khi đổi lại. Mỗi state có ba lần đọc ổn định. Normal 100%, không mask, mapping 0, Reinhard và clipping warning OFF. Chỉ tải PNG stack, không cần xuất thêm prefix.

| Dự đoán trước capture | Sai trên mã 1…253 | Sai trên 90.016 pixel RGB mọi kênh ≤253 | Sai toàn ROI | Max |
|---|---:|---:|---:|---:|
| Giữ nguyên phần lẻ giữa hai layer | 127 | 33.404 | 33.542 | 1 |
| 8-bit, ties-to-even / Raster JS | 64 | 23.649 | 23.760 | 2 |
| 8-bit, half-up | 0 | 0 | 0 | 0 |

**ROI_EXACT cho dự đoán half-up, không phải cho Raster.** Ví dụ 1/3/5 qua hai lớp thành 2/4/6 ở native, 0/4/4 ở JS. Tất cả mã chẵn được đo khớp. Đây là hành vi quan sát được giữa hai Exposure trong điều kiện này. Không suy ra định dạng framebuffer, mọi operator hay bắt buộc đổi backend. Không thấy khác biệt đáng kể khi soi ảnh, nhưng khác biệt số học tái lập được. Không đổi quy tắc làm tròn graph đã lưu.

## Tái lập

- `CAP170_ONLY=key node scripts/capture/closure170.js` rồi `node scripts/capture/closure171.js` với các receipt private. SHA ảnh, manifest, graph state và dự đoán trong ledger. Replay CAP170 trước và sau cho cùng kết quả trừ timing.
- `node --test --test-concurrency=1 tests/capture{141,147,168,171}.test.js` qua 11/11, gồm hồi quy graph đã lưu và probe tổng hợp. Không yêu cầu PNG private cho các test này.
- Không rebuild, không chạy full integration, không thay HTML, mặc định backend hoặc golden. Không kiểm lại web/offline ở wave QA này.

**Thời gian.** Từ checkpoint bắt đầu đến lúc tạo ledger 9 phút 53 giây, gồm gián đoạn. Replay Key ban đầu 2,52 giây. Capture D0 18,02 giây và Exposure 13,59 giây. Replay cuối 3,05 giây. Test scoped 5,70 giây. CI #77 trên HEAD đang chạy tại lần kiểm 13:47:13 UTC+7, chưa có kết luận cho CI. Các thay đổi QA cục bộ chưa nằm trên HEAD.
