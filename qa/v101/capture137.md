# CAP137 · Halftone Screen #60 K-only

**HOLD v3.** Baseline `8fefab9bc285bc076596ccf2d25cd61167662567`. Chỉ graph thử ghi rõ `operatorVersion:3` ở Round hoặc Line, bật K và tắt C/M/Y, mới chạy nhánh này. Add, Reset, factory, graph cũ, Archived và Dither giữ nguyên. Không có preset được promote.

[Bảng 1:1](../../.private/cap137/compare.png) · [Số đo, tham số, SHA](../../.private/cap137/results.json) · [Mốc khóa trước nghiệm thu](../../.private/cap137/freeze.json)

Đọc bốn cột từ trái qua phải theo thứ tự Effect.app, Raster hiện hành cùng tham số, v2, v3. Bốn hàng lần lượt là K clean, rough, Line và Cotton. Không scale. Hai hàng cuối chỉ bật slot cần kiểm. Cột Raster dùng state đã đồng bộ để tách lỗi render. Factory thực có thêm chênh lệch mapping.

| Ca | MAE RGB hiện hành → v2 → v3 | Soi 1:1 và quyết định |
|---|---|---|
| [K clean](../../.private/capture/print120-60-K/manifest.json) | 86,61 → 10,66 → 7,84 | NEAR. Đúng tâm và pitch, còn khác độ mềm ở mép và vài bậc xám. |
| [K rough](../../.private/capture/print120-60-rough/manifest.json) | 89,99 → 17,40 → 15,86 | NEAR. Không còn rải nhiễu cả ô, lỗ giấy trong vùng đậm còn nhỏ và đều hơn mẫu. |
| [Seed 1](../../.private/capture/print120-60-seed137/manifest.json) | 86,68 → 10,40 → 7,74 | PASS hành vi thay Seed ở Ragged 0 trong bản thử. Chưa xác minh cùng trường hạt. |
| [Ink Limit 200](../../.private/capture/print120-60-cap137/manifest.json) | 95,08 → 15,80 → 7,84 | PASS bất biến 300 → 200 trong bản thử. Chỉ áp dụng K-only. |
| [Line 52-ui2](../../.private/capture/slot137-52/manifest.json) | 56,63 → 19,09 → 13,47 | NEAR. Đã nằm ngang theo native, vạch vẫn quá rõ ở xám 192. |
| [Cotton 56-ui2](../../.private/capture/slot137-56/manifest.json) | 73,75 → 25,54 → 24,35 | FAIL thị giác. Mũ và bóng trên mặt lộ lưới sáng, nét vùng áo tương phản cao. |

## Phép thử phân biệt cơ chế

Native Normal 100%, không mask, trạng thái ảnh tĩnh, frame không đọc được. Chart SHA `499b56aeb69765ee8da002964322d5136befaeb69321197737a9afbf4fb97f77`, 512² nguyên ảnh, y < 416. Round 32, Black 0,50, Gain 0, góc 0°, K index 0, giấy #eff1f5, Mix 1, offset 0, Seed 0, cap 300. Chỉ thay một biến. Verify SHA input/PNG/RGBA, receipt, panel và ROI trước replay.

- V1 đặt tâm chấm tại giao điểm lưới. Native ở tâm ô (7,5 + 16n). V1 lấy trục u cho Line khiến sọc góc 0° dựng đứng. Trên hai chart chữ nhật, chu kỳ đo được là 10 và 15 px theo chiều cao 320 và 480 chia 32. V3 giữ quy ước pitch và pha của v2.
- V1 làm nhiễu ngưỡng độc lập toàn ô, kể cả vùng mực đặc. V2 giảm biên độ nhưng biên vẫn răng cưa rời rạc. V3 dùng trường nhiễu nội suy theo không gian ở biên, tách vân giấy/mực có Seed khỏi Raggedness và hiệu chỉnh chuyển tông từ các wedge Black. Đây là mô hình thực nghiệm. Chưa xác định được hàm lọc mép native.
- [Seed 1 khi Ragged 1](../../.private/cap137/seed-before.json) được giữ khi trả Ragged về 0 qua UI thường. MAE hai lượt native 3,5813, v1 0, v2 3,7499, v3 3,5433. Có thay đổi cả trên giấy trắng. Chưa loại trừ thành phần vân cố định.
- K-only cap 200 và 300 có **cùng SHA PNG** từ hai receipt riêng. V1 và v2 tính tổng mực trước khi loại C/M/Y đã tắt. Trong x 16–47, y 80–175, MAD kênh R lần lượt 55,36 và 70,71. Native và v3 cùng 0. V3 chỉ tính K. Không suy rộng sang CMYK.

| Ragged 0 → 1 | Native | V1 | V2 | V3 |
|---|---:|---:|---:|---:|
| MAE phản ứng RGB, cả ROI | 8,82 | 41,29 | 7,75 | 7,20 |
| MAD R vùng đen đặc | 0 | 46,24 | 0 | 0 |
| MAD R lõi chấm | 8,30 | 46,53 | 3,56 | 5,13 |
| MAD R biên | 65,81 | 112,48 | 76,66 | 66,49 |
| Cosine biến thiên giữa hai pixel kề ngang ở biên | 0,523 | 0,010 | −0,003 | 0,485 |
| Tỷ lệ R < 128 tại xám 128, % | 46,88 → 51,07 | 50,39 → 49,84 | 52,41 → 52,80 | 47,27 → 50,49 |

Phân vùng trong 32 × 96 px giữa mỗi patch. Tách riêng đen và trắng. Lõi có R < 40 và biên có R từ 40 đến 226 theo ảnh clean tương ứng của mỗi renderer. So biến thiên trên cùng tọa độ trong từng cặp. Tỷ lệ R < 128 là chỉ báo diện tích, không phải lượng mực vật lý.

[Ảnh phụ 1:1](../../.private/cap137/calibration.png), native trái, v3 phải, mỗi hàng 64 px. Theo thứ tự Seed 1, cap 200, Gain 0,2, Black 1 và 0, góc 45°, F16, Lines 0° và 30°, K80, portraitK và landK. Nhóm phụ NEAR, cùng hướng và pitch nhưng còn khác biên. Hai ảnh chữ nhật xác minh riêng quy ước pitch.

## Nghiệm thu đã khóa

Khóa SHA core, graph và render lúc 06:24:59 UTC trước hai lượt xuất. Không điều chỉnh lại theo holdout. Xác minh 25 giá trị, wrapper và các mắt layer. Line dùng chart nêu trên, Lines 117, Black 0,5, Gain 0,15, Ragged 0,43, góc 0°, giấy #f0f2f5. Cotton dùng ảnh thật SHA `ec81737edfa59da32fd943ed2d5d5a76c6eee5e30871dc15e6b9c4123ae7bd31`, 480×640, y < 500, Round 200, Black 1, Gain 0,25, Ragged 0,60, góc 45°, giấy trắng. Cả hai K index 0, cap 300, Mix 1, Seed 0 và không offset. Factory hiện lưu Ragged 0, Seed 27, cap 400, KInk #171619. MAE solo factory Line 46,12 và Cotton 65,38. Không thay mapping khi render chưa qua gate.

[Đo vùng](../../.private/cap137/density.log) theo R trung bình / độ lệch chuẩn / % R > 128. Xám 192 của Line có độ lệch chuẩn native 29,78 và v3 60,33. Vùng mũ Cotton (188,30,110,60) có R trung bình 21,11 và 39,84, độ lệch chuẩn 7,61 và 34,95. Vùng áo (165,354,140,53) có trung bình gần bằng nhau 155,20 và 155,58 nhưng tỷ lệ điểm sáng 72,72% và 60,54%. Sai khác còn thấy rõ ở pitch 4,38 và 3,2 px. Phép thử tiếp theo nên giữ Black/Gain và pitch của Cotton, dùng các patch tối cùng Ragged 0 để tách độ phủ ở pitch nhỏ khỏi dao động biên.

## Adaptive và hồi quy

[Readback duy nhất](../../.private/cap137/aba.json) trên permute512 SHA `15ce394d7ef69c1637bb6d1fda9a5c02d33c69c62d17ce965aa03bd1cb236bc8`. Adaptive 4, Random 0, Strength 2, Gamma 1,6, pitch 2. PASS thứ tự ở cả 2 → 0 → 2, luôn là `#000000 #a50707 #16a78b #9e726e`. Preview c3ef8a92 → bf14669c → c3ef8a92. UI hiện “distance mode” kèm số, không có nhãn chữ riêng. OKLab và RGB dựa trên [đối chiếu CAP117](capture117.md), HOLD xác minh tên trực tiếp. Không xuất PNG, không sửa Dither.

- 12 PNG CAP120 tái dùng, 4 mới (2 chẩn đoán và 2 nghiệm thu). Runner bổ sung đúng tên screen137 vào danh sách cho phép và ROI chart 512. Lượt Line được nối lại sau khi tên tải mới chưa được nhận, xác minh đúng file mới từ danh sách trước khi tải và digest sau trùng trước. Không xuất lại.
- [36 test](../../.private/cap137/verified.log) qua trong 6,487 s. [26 graph](../../.private/cap137/regression.json) × 3 trong 23,019 s và [BridglandDamnman](../../.private/cap137/bridg.json) × 3 riêng trong 0,290 s vì có prefix raster. Tất cả giữ RGBA fresh và saved sau mở. Gồm Shift, Line, Cotton và 6 Archived (Print Stamp tắt, Cross Hatch, Cube Hatch, Mixed Media, Broken Halftone, Emboss Dirt). Không nghiệm thu native Archived hay Shift. Có Echo, Pink, Paper Towel, Crumpled, ba Teal, các slot CAP135/136.
- Replay 4,072 s. Build 1,695 s, Raster.html SHA `fc4884337953c160ec22a5a6757d5017587a69900561d444c50318652eb7b136`. [Offline](../../.private/cap137/offline.json) 12,360 s, [web](../../.private/cap137/web.json) 12,828 s. 30 cặp PNG tải thật khớp RGBA giữa hai bản và preview full, gồm v1/v2/v3, factory Line/Cotton, mở lại v3, Curves và năm named palette, sửa/Undo/mở lại Custom. Đây là hồi quy nội bộ. Không chạy CI.
- Chẩn đoán native 6,706 s, ABA 2,622 s, Cotton 6,473 s. Line có thời gian phục hồi receipt nên không tính là lượt tải liên tục. Các số đo theo đồng hồ lệnh, không phải tốc độ kernel.

~~~sh
mkdir -p .private/cap137/head
git archive 8fefab9 app/src package.json | tar -xf - -C .private/cap137/head
node scripts/capture/measure137.js
node --test --test-concurrency=1 tests/{capture108,print120,capture123,capture126,capture131,capture134,capture135,capture136,capture137}.test.js
node tests/consumers132.js --screen137
npm run build
# Cần thêm .private/cap136/results.json và input của CAP136.
node tests/mix128-browser.js --screen137
node tests/mix128-browser.js --screen137 --web
~~~
