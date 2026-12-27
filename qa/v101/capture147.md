# CAP147 · Exposure và Hue/Saturation

**#3 giữ nguyên. #4 FAIL trên hai state, sẵn sàng kiểm chứng cơ chế nhưng HOLD rollout.** Từ `4769590`, không thay engine, graph, recipe hoặc golden. [Bảng 1:1](../../.private/cap147/compare.png) · [Ledger](ledger147.json) · [Trung vị từng ô và mô hình](../../.private/cap147/results.json).

## Điều kiện

Chrome QA, một [chart opaque](../../.private/capture/tone147-old/raster-holdout.png) 480×320, 40 ô đo trung vị 25×25, ramp đủ 256 mức và dải màu hỗn hợp. So RGBA giải mã trên toàn x=0…479, y=0…215 (103.680 pixel), loại vùng watermark. Không cắt hay resize đầu vào. Mỗi ca chỉ bật đúng một layer trong group, Normal 100%, không mask. Frame và seed không hiện trên panel, ghi UNKNOWN. Đọc checkbox bằng trạng thái checked. Đối chiếu receipt, SHA, state trước/sau tải, PNG web và offline. Không gán kết quả solo cho cả preset.

## Gate A · PASS trên hai state đã đo

[Old Painting 32-ui1](../../.private/capture/tone147-old/manifest.json) `s295edca1668a`. EV +1,47, Gamut Mapping 0, Reinhard và Show Clipping tắt. [Gamma 2,2 → 1 → 2,2](../../.private/capture/tone147-old/aba.json) ổn định 3 preview mỗi mốc, khôi phục cả panel và hash A.

| Mức xám | 4 | 8 | 16 | 32 | 64 | 128 | Mã đầu ra trắng từ input |
|---|---:|---:|---:|---:|---:|---:|---:|
| Native và Raster γ 2,2 | 6 | 13 | 25 | 51 | 102 | 203 | 161 |
| Native và Raster γ 1 | 11 | 22 | 44 | 89 | 177 | 255 | 92 |
| Dự báo EV trên sRGB tuyến tính | 11 | 19 | 32 | 56 | 105 | 203 | — |

Cả hai PNG đạt **ROI_EXACT**. Phép nhân mã RGB với 2^(EV/γ) giải thích toàn dải. Mô hình giải mã sRGB rồi nhân EV và mã hóa lại lệch 75.245 pixel khi so với γ 2,2. Đặc biệt xám 16 cho 32 thay vì 25. Không cần candidate hoặc ảnh thật #3. Chưa kiểm các mode khác hay 9 full preset.

## Gate B · Hai sai lệch tách biệt

| Solo | Input | Effect.app | Raster | MAE RGB cả ROI |
|---|---|---|---|---:|
| [Bronze Vessel 122-ui8](../../.private/capture/tone147-bronze/manifest.json) | 150,60,40 | 150,40,60 | 124,71,14 | 18,822 |
| Cùng state | 64,128,160 | 61,146,145 | 87,119,183 | |
| [A Kind of Blue 76-ui9](../../.private/capture/tone147-blue/manifest.json) | 255,0,0 | 255,113,113 | 28,247,247 | 52,894 |
| Cùng state | 0,255,0 | 0,196,0 | 229,10,229 | |
| Cùng state | 0,0,255 | 201,201,255 | 252,252,33 | |

- **Bronze** `sf70ef243b871`. Hue 20°, Sat 1, Preserve ON, Invert OFF. Raster dùng HSV và bù độ sáng Rec.709. Chỉ thay hệ số sang Rec.601 vẫn MAE 18,603. Chỉ đảo dấu Hue vẫn 5,773. Dự báo quay RGB quanh trục xám cho 0 sai khác. Với m là trung bình RGB, kênh đỏ dự báo bằng m + (R−m)cos(20°) + (G−B)sin(20°)/√3, lặp vòng cho G và B. Chiều ngược lệch MAE 17,344. Chưa biết tác động riêng của Preserve khi tắt.
- **A Kind of Blue** `sb8f021e5f922`. Hue 0°, Sat 0,86, Preserve ON, Invert ON. Raster đảo từng kênh sau preserve nên đỏ chuyển sang cyan. Dự báo 255−Y + 0,86(C−Y), Y=0,299R+0,587G+0,114B, giữ hướng màu và đảo độ sáng. Chỉ 2 pixel lệch 1 mã. Thay Y bằng Rec.709 cho MAE 7,811. Đổi dấu phần màu để đảo cả RGB cho MAE 52,989. Xám 128→127 không phân biệt được các mô hình. Chưa phân biệt được chính xác thứ tự nhân Sat và đảo Y vì hai phép có thể giao hoán.
- **Cute Fungus ui2** `s460bcf60313b`. [Panel](../../.private/capture/tone147-cute/pink.json) và [ba preview](../../.private/capture/tone147-cute/screens.json) khớp Blue cùng SHA input, kích thước và wrapper. Canvas dịch 10 px nguyên trên trang, hash ảnh trùng. Dùng chung bằng chứng sàng lọc, không xuất PNG riêng hay gán full PASS.

Các dự báo trên chỉ chạy trong [script đo](../../scripts/capture/measure147.js). Không sửa #4. Wave sau nên giữ input và wrapper, chỉ đổi Invert OFF ở Blue và Preserve OFF ở Bronze để tách tác động từng mode. Kiểm một state phối hợp Hue khác 0 và Sat khác 1, khóa trước holdout ảnh thật. Chưa có bằng chứng tổng quát cho 8 slot trong 7 preset.

## Contour · HOLD offline

[Receipt CAP142](../../.private/capture/mix142-83/manifest.json) ở 0:00.2, SHA stock `8b6557e2…`, Tile 1, Screen 0,32. Tái lập đúng hash v4 `a9b6af8b…`. [Phân vùng](../../.private/cap147/contour.json) theo Y nguồn Rec.601. Toàn bộ 4.806 **giá trị kênh** sai hơn 5 mã ở Y<48. Với thay đổi v4 ≥10 mã, hệ số hồi quy qua gốc của (native−nguồn) theo (v4−nguồn) là 0,510 ở Y<1, 0,733 ở 16…<24 và 0,989 ở 48…<62. Phù hợp nghi vấn v4 bỏ transition khi Low=0 dù y=3,7%. Chưa xác định riêng độ rộng hay hàm trọng số. Cần cặp y=0 và y=3,7% giữ nguyên x=0 cùng texture. Không mở native hay sửa #75.

## Nghiệm thu

- 4 PNG tone mới, 0 PNG tone cũ trùng state. Tái dùng 1 PNG Contour. Rà [ledger](ledger147.json) để xem SHA, số pixel lệch và thời gian từng khâu.
- 12 test scoped, 12 lượt mở graph hiện hành/Archived/legacy, [30 phép so look khóa](../../.private/cap147/regression.json) đạt. Giữ #14 v2, Pinkish, Faded, #71, Echo, Pink, Crumpled, Paper Towel và ba Teal. Không sweep catalog.
- Lượt offline đầu đọc preview Bronze trước khi Blue kịp vẽ vì dùng chung tên nguồn. Hash preview đúng bằng Bronze, file tải đúng bằng Blue. Đã sửa test chờ lần vẽ full mới khi mở project cùng tên. Giữ assertion. Sau sửa, 10 cặp [web](../../.private/cap147/web.json) và [offline](../../.private/cap147/offline.json) trùng RGBA, gồm chỉnh Gamma, Undo, Save/Open, Add/Reset. HTML build lại giữ SHA `8a4da799…`.
- Mở bốn panel 20,29 s, A/B/A 5,02 s, phiên xuất 8,03 s, replay 0,51 s, unit 1,53 s, look khóa 1,92 s, build 1,56 s, Chrome offline/web 4,75/4,97 s. Lượt offline lỗi 3,54 s tính riêng.

```sh
node scripts/capture/measure147.js
node --test --test-concurrency=1 tests/capture{141,142,146,147}.test.js
npm run build
node tests/mix128-browser.js --tone147
node tests/mix128-browser.js --tone147 --web
node .private/cap147/contour.mjs
```

Replay native và Chrome cần cache local. Unit và build độc lập với reference riêng.
