# CAP138 · K-only ở pitch nhỏ

**HOLD.** Không promote operator hay mapping. Bản thử chỉ chạy trong QA. Add, Reset, factory, project cũ và Raster.html giữ đúng đường render của `48513a4ccb60bdc98b93a4ed23ae9961f1213009`. V3 vẫn experimental. Không suy kết quả K-only sang CMYK hay Archived.

[Bảng 1:1](../../.private/cap138/compare.png) · [P0/P1/P2](../../.private/cap138/diagnostic.png) · [Ledger từng case](ledger138.json) · [Đo RGB, sigma, độ phủ, pha](../../.private/cap138/diagnostic.json) · [Kết quả replay](../../.private/cap138/results.json)

Bảng 1:1 có ba cột Effect.app, v3 và candidate. Từ trên xuống là Cotton và Line Ragged 0, K rough, Line 52-ui2, Cotton 56-ui2 và holdK. Ảnh P0/P1/P2 có bốn cột native, P0, P1, P2. Tất cả là crop nguyên pixel ngoài watermark. Hai bảng chứa dữ liệu riêng, không đóng gói vào app.

## Bằng chứng và phạm vi

Tái dùng 16 receipt CAP120/137 và một holdout riêng CAP120 [holdK](../../.private/capture/print120-60-holdK/manifest.json). Thu đúng 2 PNG mới trong Chrome QA qua UI, không xuất Dither. Kiểm hash input, PNG, buffer RGBA, kích thước, state trước/sau và ROI. Hai chart có cùng bố cục trong 480×320 đầu, 10 patch xám, vạch 1–3 px, RGB/CMY và ramp. Cả hai chỉ bật slot 2, Normal 100%, full crop, không mask, K index 0, góc theo bảng, Mix 1, cap 300, Seed 0, offset 0. Frame UNKNOWN. Kiểm 25 giá trị panel CAP137 và chỉ thay Edge roughness về 0.

| Slot | Tham số cố định | ROI | SHA input → PNG |
|---|---|---|---|
| [Cotton 56-ui2](../../.private/capture/slot138-56/manifest.json) | Round 200, pitch 3,2, Black 1, Gain 0,25, 45°, #ffffff | 480×640, y < 500 | 04809e27 → a4811771 |
| [Line 52-ui2](../../.private/capture/slot138-52/manifest.json) | Lines 117, pitch 4,376, Black 0,5, Gain 0,15, 0°, #f0f2f5 | 512², y < 416 | df1069c0 → d4675810 |

## Kiểm giả thuyết

P0 chạy ramp v3 tại tâm pixel và kiểm RGBA khớp renderer nguyên bản. P1 tích phân số 4×4 cùng ramp. P2 dùng trung bình 4×4 của `rank < area` khi Ragged 0. Cùng prefilter, tone, Gain, hình học, CDF, pha và góc. Vân mực và màu chỉ áp một lần sau tính độ phủ. Chỉ dùng 8×8 trên 10 ô 32² và dải biên 96×64 để kiểm hội tụ. MAD giữa 4×4 và 8×8 theo R ở Cotton/Line là 0,26/0,30 với P1 và 1,04/2,68 với P2. Không coi P2 4×4 là tích phân chính xác.

Với rank liên tục đều, tại area tiến về 0 từ phía trong, diện tích tam giác dưới ramp là 1/(8k), k = 0,45 × pitch. Ở đầu còn lại thiếu cùng một lượng. Tại đúng 0 và 1, nhánh đặc biệt trả thẳng endpoint. Dự báo sai 8,68 và 6,35 điểm % cho Cotton và Line. Dữ liệu dưới đây đo độ phủ quang học từ kênh đỏ giữa hai mốc đen và trắng của từng ảnh, trên 72² px giữa các patch. Đây là đại lượng quan sát, không phải công thức native.

| Ca | Native | P0 | P1 | P2 | Candidate |
|---|---:|---:|---:|---:|---:|
| Cotton xám 1 | 100,0% | 91,3% | 91,3% | 100,0% | 100,0% |
| Cotton xám 254 | 1,1% | 8,6% | 8,5% | 1,8% | 0,0% |
| Cotton xám 128 | 85,8% | 83,4% | 83,4% | 93,9% | 90,1% |
| Line xám 1 | 99,9% | 93,3% | 93,3% | 99,6% | 99,9% |
| Line xám 254 | 0,0% | 6,0% | 6,1% | 0,0% | 0,0% |
| Line xám 192 | 11,2% | 18,8% | 19,0% | 24,7% | 15,5% |

**Đã xác minh lỗi biên của hàm ramp v3.** P1 giảm dao động nhưng giữ bước nhảy. Loại giả thuyết chỉ cần tăng số mẫu. P2 xử lý hai đầu nhưng làm đậm trung sắc. Ở ô 192, pha cơ bản theo trục v lệch dưới 0,02 px giữa P0 và native. Không có căn cứ đổi phase. Vùng vạch mảnh Line có MAE RGB 20,52 / 21,25 / 25,85 / 21,85 lần lượt cho P0/P1/P2/candidate. Vùng màu cùng thứ tự là 21,42 / 18,34 / 33,01 / 10,85. Candidate có regression cục bộ về cạnh.

Chỉ một candidate sau chẩn đoán. Chuẩn hóa P1 bằng hai giới hạn một phía của chính ramp trên cùng footprint, `clamp((P1−lo)/(hi−lo))`. [Khóa mã và hash chart lúc 06:58:45 UTC](../../.private/cap138/freeze.json) trước khi replay ảnh thật. Không đổi tone, Gain, texture hoặc recipe. Không thử thêm mô hình sau holdout.

## Nghiệm thu

| Ca | MAE RGB v3 → trial | Kết quả soi 1:1 |
|---|---:|---|
| Cotton chart, Ragged 0 | 20,75 → 12,86 | HOLD. Không còn lưới trong gần đen, còn sai các bậc 128/250. |
| Line chart, Ragged 0 | 17,55 → 10,69 | HOLD. Cạnh mảnh có chỗ đứt và vùng xám sáng còn sọc. |
| [Cotton ảnh thật](../../.private/capture/slot137-56/manifest.json), Ragged 0,60 | 24,35 → 16,12 | FAIL. Mũ cải thiện rõ, má quá tối và vân áo quá mềm. |
| [Line chart cũ](../../.private/capture/slot137-52/manifest.json), Ragged 0,43 | 13,47 → 8,74 | NEAR. Xám 192 vẫn có sigma R 41,99 so với 29,78 native và 60,33 v3. Không có manifest Line ảnh thật, HOLD riêng ca này. |
| holdK độc lập, Round 32 | 9,68 → 9,07 | HOLD. Còn khác cách tạo các chấm nhỏ và mép chuyển sáng. |
| K clean / rough | 7,84 → 7,37 / 15,86 → 15,59 | NEAR. Còn khác mật độ khe giấy. |
| Seed và cap | Xem ledger | PASS hành vi. Seed 0→1 cho MAE 3,58 / 3,54 / 3,51 ở native/v3/trial. Cap 300→200 đều 0. |

Mũ Cotton (188,30,110,60) trung bình R / sigma là 21,11 / 7,61 native, 39,84 / 34,95 v3, 19,92 / 7,14 trial. Má (276,134,41,46) trung bình là 81,16 / 80,23 / 69,20. Áo (165,354,140,53) sigma 76,12 / 83,96 / 66,29. Độ phủ ngoài hai đầu và phân bố nét theo tone vẫn chưa khớp. Chưa cô lập đủ nguyên nhân để thay thuật toán. Các ca phụ không có nghiệm thu thị giác riêng giữ HOLD. Kết thúc vòng #60, chuyển sang operator độc lập khi có brief tiếp theo.

## Hồi quy local

- [27 graph × 3 fixture](../../.private/cap138/regression.json) 23,764 s, 81/81 giữ RGBA khi mở graph cũ và dùng factory mới. 9 consumer #60, gồm cả slot tắt và Archived, các look đã khóa, Curves và palette CAP136. [16 test](../../.private/cap138/test.log) pass trong 1,082 s.
- [Chrome offline](../../.private/cap138/offline.json) 12,842 s và [web](../../.private/cap138/web.json) 12,844 s. 34 cặp PNG tải thật khớp preview full và giữa hai bản sau giải mã. Sunny 8→7 đổi palette và ảnh, 7→8 khôi phục cả hai. Mở lại từng count, chỉnh swatch thành Custom, Undo và mở lại Custom đều pass. Đây là bản app đang giao, không chứa candidate QA.
- Capture hai PNG 15,881 s. Chẩn đoán 1,552 s. Replay và benchmark 10,725 s. Node trên Mac, 1 lượt làm nóng, trung vị 5 lượt xen kẽ tuần tự. Cotton chart v3 38,31 ms và thử nghiệm 322,81 ms. Line 30,93 và 219,33 ms. Thử nghiệm chạy qua hàm đo có overhead, không phải benchmark export hay kernel đã tối ưu.
- Build 1,414 s. Raster.html SHA-256 `fc4884337953c160ec22a5a6757d5017587a69900561d444c50318652eb7b136` giữ nguyên. Vite cảnh báo kích thước chunk. Không CI hay broad audit.

### Chạy lại khi có các manifest riêng và kết quả CAP136/137

~~~sh
mkdir -p .private/cap138/head
git archive 48513a4 app/src package.json | tar -xf - -C .private/cap138/head
node scripts/capture/footprint138.js
node scripts/capture/measure138.js
node --test --test-concurrency=1 tests/{print120,capture123,capture136,capture137}.test.js
node tests/consumers132.js --screen138
npm run build
node tests/mix128-browser.js --screen138
node tests/mix128-browser.js --screen138 --web
~~~
