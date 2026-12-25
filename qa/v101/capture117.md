# CAP117 · Dither và bộ đo dùng lại

**Quyết định** — Dùng Dither v5 cho Add, Reset chủ động và 17 slot factory mới. 23 pattern đều có mapping và PNG. Giữ v4 khi mở graph đã lưu. Bảng màu Adaptive vẫn là phần lệch thấy rõ nhất, đặc biệt ảnh thật nhiều tông. Chưa xếp toàn bộ Dither vào nhóm đạt.

Baseline `5ea74abce4dc30fff80f396f4a86fb8a5b47d9e4`, patch local chưa commit. SHA-256 của Raster.html `689fa9ecf56a6066d794587eff133dd37b92c7b9df0f86d8a4da044973abd1c6`. [Lock](lock.json) · [Ledger 77 effect](ledger117.md) · [91 hàng CSV gồm hash và sai số](dither117.csv).

## Bảng ảnh 1:1

[Toàn bộ ảnh](../../.private/cap117/proof/index.html) · [Graph, palette, state và số đo](../../.private/cap117/proof/metrics.json). Mở trên máy có kho QA, zoom 100%, kéo ngang và chuyển matte đen/trắng. Cột fixed dùng swatch đọc trực tiếp từ UI để chẩn đoán. Ảnh hãng và ảnh thật không đi vào Git hoặc app.

| Ảnh cũ và ảnh mới | V4 → V5 | Nhận định khi soi 1:1 |
|---|---:|---|
| [Portrait7, Adaptive 4](../../.private/cap117/proof/dither116-photo-adaptive4.png) | 32,80 → **3,39** | Nền vàng, tóc xanh và da gần native. Cùng lỗi khối với swatch panel. |
| [Ảnh áo, Adaptive 4](../../.private/cap117/proof/dither116-hold-small.png) | 9,70 → **6,75** | Vẫn khác vùng sáng. Dùng màu panel còn 4,01. |
| [Ảnh thật độc lập, 4 màu](../../.private/cap117/proof/dither117-blind-a4.png) | 12,75 → **5,73** | Áo và tương phản mặt tốt hơn, trời còn lạnh. Fixed 3,98. |
| [Ảnh thật độc lập, 8 màu](../../.private/cap117/proof/dither117-blind-a8.png) | 5,41 → 5,41 | [Bản thử bị loại](../../.private/cap117/rejected-a8.png) lên 6,22, trời và áo ngả xám, mất xanh. Giữ extractor v4. |
| [Ảnh thật độc lập, Add 18](../../.private/cap117/proof/dither117-blind-add.png) | 4,95 → 4,83 | Còn hạt xanh ở nếp áo, trời khác sắc. MAE từng pixel **xấu hơn** 17,03 → 18,45. Fixed 4,27 theo khối. |
| [Astronaut, 18 màu](../../.private/cap117/proof/dither115-photo-adaptive.png) · [Portrait7](../../.private/cap117/proof/dither116-photo-adaptive.png) | 4,63 → 4,27 · 9,43 → 4,41 | Giảm sai màu vùng, chưa đồng nhất sắc hạt trên ảnh thật. |
| [P21 ảnh thật mới](../../.private/cap117/proof/dither117-blind-dots.png) · [astronaut](../../.private/cap117/proof/dither115-field-dots.png) | 2,323 → **0,048** · 3,023 → **0,119** | MAE pixel. Cụm chấm trên chữ, da và nền gần mẫu, còn điểm đổi màu sát ngưỡng. |
| [P2](../../.private/cap117/proof/dither117-blind-p2.png) · [P3](../../.private/cap117/proof/dither117-blind-oblique.png) · [Gameboy](../../.private/cap117/proof/dither117-blind-game.png) | 32 · 0 · 0 pixel lệch | Trên 193.536 pixel mỗi ca. P3 và Gameboy solo ROI_EXACT. |

Sáu dòng Adaptive dùng MAE khối RGB 8×8 trên thang 255. Tính trung bình có dấu từng kênh trong mỗi khối đủ 64 pixel rồi lấy trị tuyệt đối. Hạt khác pha vẫn có thể cho cùng màu theo vùng. Không tính độ giống tổng hợp. Ảnh mới là ảnh gốc người dùng đã cho phép ở Echo, resize một lần 432×576 cho cả hai, chưa dùng để fit Dither. Khóa candidate trước khi mở ảnh. Chỉ dùng kết quả nghiệm thu để loại đường 8 màu, không tìm hệ số mới trên ảnh này.

## Cơ chế và giới hạn

**Adaptive.** [64 readback](../../.private/capture/swatches117/) trên 16 chart, mỗi chart 2/4/8/18 màu, không cần export. Cặp 128² có cùng 8 màu với trọng số 11/7/5/3/2/2/1/1. Sọc ngang và dọc trùng bảng màu. Xáo vị trí, vẫn giữ histogram, kết quả 2 màu đổi từ #4d0303/#608d7d sang #1b442f/#914d51. Trên comb 128, kênh đỏ xen kẽ 0/255 ra 128. Trên comb 256, cả đỏ lẫn xanh lá được trung bình. Swatch có lặp và có thứ tự, ví dụ sparse 4 màu cho xám 0, 0, 32, 192. Histogram toàn ảnh, loại trùng và xếp lại theo luma làm mất thông tin này.

V5 lấy mẫu ở tâm lưới 64², nội suy RGB mã hóa có trọng số alpha, chia đôi dãy mẫu đã sắp ổn định theo trục có khoảng rộng nhất. Chọn hộp theo khoảng rộng, giữ thứ tự các nhánh và swatch lặp. [Xếp hạng](../../.private/cap117/calibration.json) theo chênh lệch RGB tuyệt đối của swatch theo thứ tự, phạt 255 cho vị trí thiếu. Điểm 64² là 5,67 so với 15,98 ở 32² và 22,48 ở 128². Điểm histogram 72,14 có cả phạt thiếu màu, không dùng để kết luận visual. Đây là mô hình thực nghiệm. Chưa xác định pipeline resize của hãng ở 512 trở lên, tie-break và xử lý màu bán trong suốt khi trích bảng màu. Hai hướng thêm trung gian resize và lọc hộp 2× không cải thiện nhất quán, dừng. Chỉ dùng trích mẫu mới cho 2/4/18 với cả hai chiều ≥64 và 3 distance có chứng cứ. 18 được giữ vì cải thiện màu vùng trên các ca đã đo và chi phí full thấp hơn, **chưa đạt thị giác trên mọi ảnh**. 8, các count thiếu đối chứng, ảnh dưới lưới, Indexed và Luma giữ extractor trước. Có thể thấy bước nhảy palette khi đi qua các count này.

**Quantization.** Primaries 8, gamma 1, pitch 1, 256×320, ROI 256×224. Strength 0 dùng để tách nearest-color, Strength 2 để đánh giá Random. Seed native không biết, Raster 27. Native / Raster dưới đây dùng độ lệch chuẩn luma sau trừ trung bình mỗi khối 8×8 và tương quan ngang lag 1. Chart có cấu trúc, đây là thống kê đầu ra chứ không phải RMS thuần noise.

| Distance | S0 MAE pixel · số pixel khác | S2 RMS | S2 lag ngang | S2 chênh tỷ lệ màu tối đa |
|---|---:|---:|---:|---:|
| 0 RGB | 0,081 · 60 | 55,66 / 55,95 | 0,300 / 0,292 | 0,103 điểm % |
| 1 weighted RGB | 0,091 · 58 | 52,55 / 52,71 | 0,325 / 0,322 | 0,201 điểm % |
| 2 OKLab | 0,088 · 50 | 54,77 / 54,90 | 0,405 / 0,414 | 0,248 điểm % |

Gamma 1,6, pitch 2, Distance 2, Strength 0 còn MAE 0,139. Crystals gamma 0,6 không hạt còn 0,083. Giữ transfer gamma và distance. Chưa cô lập precision ở các điểm hòa. Random trên xám 128 giữ kết quả CAP116, trắng 51,07% / 50,90%. Không ép khớp pha.

### 23 Pattern

Chart chung 512², 212.992 pixel ROI, Monochrome 2, strength 2, gamma 1, distance 1, step 1. Số đếm là pixel có ít nhất một kênh RGBA khác, không phải phần trăm chất lượng. **18/23 ROI_EXACT trên chart này.** Các mode chỉ có chart vẫn thiếu nghiệm thu ảnh màu.

| P | Mode Raster | Pixel lệch | Bằng chứng hoặc giới hạn |
|---:|---|---:|---|
| 0 | Random | 10.446 | So thống kê và vùng màu, không khóa được seed hãng |
| 1 | Bayer 16 | 0 | Giữ |
| 2 | XOR 256 | 16 | Mới. Hai file repeat thang xám trùng RGBA và PNG, ROI_EXACT. Ảnh thật còn 32 |
| 3 | Oblique 256 | 45 | Giữ. Ảnh mới và half strength khớp ROI. Thang xám còn 684 |
| 4 | Bayer 2 unshifted | 0 | Giữ |
| 5 | Bayer | 0 | Giữ. Gameboy 4 màu khớp ROI mới |
| 6 | Bayer 8 | 0 | Giữ |
| 7 | Vertical bands | 0 | Thêm thang xám khớp |
| 8 | Horizontal bands | 0 | Chart |
| 9 | Rising bands | 0 | Chart |
| 10 | Falling bands | 0 | Chart |
| 11 | Vertical weave | 0 | Thêm thang xám khớp |
| 12 | Horizontal weave | 0 | Chart |
| 13 | Interlock | 0 | Thêm thang xám khớp |
| 14 | Folded bands | 0 | Chart |
| 15 | Chevron | 0 | Thêm thang xám khớp |
| 16 | Herringbone | 0 | Chart |
| 17 | Checker | 160 | Giữ, còn lệch biên ngưỡng. Cần thang xám mịn và nhiều màu |
| 18 | Diagonal cross | 0 | Thêm thang xám khớp |
| 19 | Square dot | 0 | Thêm thang xám khớp |
| 20 | Round dot | 0 | Thêm thang xám khớp |
| 21 | Clustered print | 48 | Thang xám còn 20. Half strength và ảnh áo khớp ROI. Chart Crystals MAE 2,273 → 0,739 |
| 22 | Corner dot | 0 | Thêm thang xám khớp |

[P2 · đo chu kỳ và hai mô hình](../../.private/cap117/period.json). Tương quan nhị phân dịch 128 dọc hoặc ngang là −0,96875, dịch đồng thời hai trục hoặc 256 ngang là 1. Dò riêng hai hệ số 0–255 trên nền xám, pha XOR cho 0 sai trong 16 hàng đầu, cộng tuyến tính tốt nhất vẫn sai 1.666. Dùng toán học theo tọa độ ô. P21 đổi thứ tự góc hai cực, xen kẽ các điểm đồng bán kính. 14 mode xấp xỉ cũ sai ở ngưỡng, gồm điểm hòa tại xám 102 và thứ tự các nấc trong ô. Không chép texture hãng. Không nâng P17 theo suy đoán.

### Alpha và nét nhỏ

[Pitch 2](../../.private/cap117/proof/dither117-alpha-s2.png) · [4](../../.private/cap117/proof/dither117-alpha-s3.png) · [8](../../.private/cap117/proof/dither117-alpha-s4.png). 319×321, ROI 319×225. Trung bình alpha ở 2×2 giữa ô dự báo đúng tới ±0,5 mã trước làm tròn, khác tối đa 1 mã sau làm tròn. Khi giữ cùng coverage, RGB có trọng số alpha còn MAE trên đen 3,57/4,62/8,14, RGB thẳng còn **0,154/0,156/0,269**. Bản cũ giữ alpha đích là 6,385/13,515/22,846. V5 trên trắng còn 0,156/0,187/0,302. Kiểm lại 317×257 pitch 4 trên đen, Strength 0 từ 5,337 xuống 0,077 và Strength 2 từ 5,924 xuống 0,781. Các pixel RGB ẩn được xóa trước lấy mẫu. Mép dưới native vẫn nằm trong vùng loại.

**Thay đổi nhìn thấy** — ở pitch lớn, chữ cực mảnh có thể biến mất hoặc nhập thành ô như mẫu. Giữ graph cũ để giữ nét theo alpha cũ. Ảnh dưới chỉ chứa output Raster trên fixture tự tạo. Trái v4, phải v5, trên pitch 2, dưới pitch 8, mỗi ô chia nền đen và trắng.

![Chữ nhỏ và alpha trên hai nền](dither117.png)

## Nghiệm thu và chi phí

- **60 PNG tái dùng + 31 PNG mới** gồm 8 thang xám có P2 repeat, 2 chart bổ sung, 4 alpha, 9 quantization và 8 ảnh thật. Tổng 91 file gồm 2 base, 89 phép so, 43 ROI_EXACT tính cả repeat. 4 ca P2 chưa có đối ứng v4. Trong 85 cặp còn lại, MAE pixel giảm 44, 40 RGBA không đổi và 1 tăng (Add ảnh mới). Không có chứng nhận parity toàn preset.
- Giữ crop full, layer solo Normal 100%, không mask. SHA input và PNG, readback UI, trạng thái trước/sau, file receipt, crop, kích thước, seed/frame khi đọc được ở `.private/capture/dither11*-*/manifest.json`. Loại 96 hàng cuối cho chart mới, 128 hàng cho ảnh thật mới. Các file cũ giữ ROI gốc. 58 kết quả v4 cũ có đối ứng được kiểm hash với CAP116, đều khớp.
- Runner đọc schema/conditional/palette, giữ CDP metadata và hash preview cục bộ. Không tải lại bởi thay đổi renderer. Sau chỉnh swatch Gameboy, chuyển palette trong cùng editor không qua readback, runner chặn **trước Export**. Mở lại đúng một ca còn thiếu ở editor mới. Đã tách phiên sau edit swatch để tránh lặp lỗi. Re-run toàn bộ 91 ca không tải thêm file. Chưa thử đường tách tự động trên một batch mới. Phần tự động nhập UI cho operator khác vẫn cần xác nhận layout riêng.
- 64 readback mất 38,04 s. Trong các phiên capture, mở và nạp 8,025 s, Add 2,857 s, chỉnh và xác nhận 9,113 s (gồm chờ ổn định 6,795 s), tải 4,888 s. Tổng từ lúc chỉnh đến ghi nhận 31 ca thành công 15,424 s, không cộng trùng hai dòng trước, không tính thời gian khôi phục ca bị chặn. Xếp hạng palette và pha P2 khoảng 0,61 s.
- [Cold](../../.private/cap117/final.json) 10,42 s gồm 1,22 s kiểm reference, 2,74 s render và 2,39 s xử lý PNG của cache. [Warm](../../.private/cap117/proof/metrics.json) 4,47 s, 187/187 hit, decoded RGBA trùng cold. Khóa cache cục bộ gồm engine, backend, graph với marker và tham số, SHA RGBA nguồn, kích thước, SHA và kích thước asset. Từ chối blob sai hash. Cache độc lập với receipt hãng, chưa có chính sách tự dọn.
- [Regression](../../.private/cap117/consumers.json) 16 preset Dither cùng Echo, Teal Match, Original và BridglandDamnman, bốn fixture 32×24, 37×31 alpha, 48×35, 96×80. Mở graph cũ 80/80 trùng baseline. Lưu/mở graph mới 80/80 trùng. 21 lượt fresh đổi đúng phạm vi. Faded Copy, Vintage Poster và Bvel Wave dùng P21. Blue Steel, PS1 và Nokia 3310 dùng Adaptive. Bvel Wave còn một Adaptive tắt. Gameboy Camera, Receipt Scans, Hrungy Light Glow và Grunge Dither chỉ đổi trên fixture alpha. Receipt, Scribble, Scribble Frames, Bad Signal, Digital Gobelen và Grunge giữ nguyên trên bốn fixture. Không sửa Noise, Echo hoặc ba Teal, không vá recipe.
- **58 test chọn lọc** qua. Chrome offline tải 33 PNG, gồm Add/Reset, số màu 2/8/18/4, A→B→A, chỉnh từng ô Custom, Undo/Redo, Save/Open, Gameboy/Faded Copy/Receipt và ba pitch alpha. 30 ca đục khớp canvas. Ba ca alpha khớp buffer RGBA sau giải mã, canvas trên hai nền lệch dưới 1 mã do premultiplication. Không chạy CI, không render toàn catalog.

[Benchmark Adaptive 18, OKLab](../../.private/cap117/perf.json) · M3 Max, Chrome 159.0.8154.113 offline, một worker, nguồn thật 1536×2048, draft 512×683, Gamma 1,6, Strength 2, Scale 2, seed 27. Cold một lượt, phần còn lại trung vị 5 lượt sau làm nóng, ms. Bao gồm truyền worker, không tính ghi đĩa.

| Rev | Cold | Draft | Full sau chỉnh | Cache | Encode từ full | Tính lại + PNG |
|---|---:|---:|---:|---:|---:|---:|
| v4 | 444,8 | 67,2 | 200,7 | 1,0 | 167,1 | 368,1 |
| v5 | 384,2 | 48,9 | 126,1 | 1,0 | 160,4 | 298,1 |

Khác biệt hình giữa revision là có chủ đích. Trong từng revision, buffer full, PNG tái dùng và PNG tính lại trùng SHA RGBA. Chưa xác minh hạt draft trùng vị trí full ở mọi zoom.

## Chạy lại tuần tự trên Mac

```sh
npm run build
node --test --test-concurrency=1 tests/{capture108,capture116,capture117,v9,semantic104,capture110,noise114,dither115}.test.js
node --test --test-concurrency=1 --test-name-pattern='Dither|Adaptive|[Pp]alette|[Ss]watch|[Gg]amma threshold|dispatch honors|factory cannot|Gameboy|[Rr]eceipt' tests/{v6,v8,v10,v101,fidelity101,operators106}.test.js
node tests/dither115-browser.js
mkdir -p .private/cap117/head
git archive 5ea74ab app/src package.json | tar -x -C .private/cap117/head
node tests/dither117-replay.js
node scripts/capture/ledger117.js
# Cần reference local, không đăng nhập để replay
node scripts/capture/calibrate117.js
node scripts/capture/measure117.js
node scripts/capture/summary117.js
node tests/noise112-perf.js --dither117
# Chỉ để thu phần thiếu, dùng profile Chrome QA như CAP116
node scripts/capture/swatches117.js
node scripts/capture/study117.js steps alpha quant detail blind
```

**Đề xuất tiếp** — Curves có 71 preset bật nhưng mới có bằng chứng Add identity. Đo PNG solo plateau và Master/RGB, sau đó Gaussian Blur (48 preset bật) bằng xung và cạnh alpha. Riêng Dither cần xác nhận bước resize trước khi trích màu với nhiều kích thước viewport, một ảnh thật mới ở 8/18 màu và P17 đa mức. Không dùng lại holdout này để fit. Risograph vẫn ở backlog.
