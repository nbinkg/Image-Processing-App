# Raster Still · Trạng thái đã kiểm

**31/12/2026 · CAP188** — [Báo cáo](../../qa/v101/capture188.md) và [ledger](../../qa/v101/ledger188.json). Rust lập thứ tự qua group lồng và biên dịch bảng tra cho các group tách kênh đủ điều kiện. Graph Screen + Gradient 24 MP có một đoạn WebGL2, sửa cuối một draw và không upload lại ảnh. Đổi 4K/24 MP với graph trống 392 → 83 ms trên Chrome M3 Max. Local 29/29 bước, 396 Node, 12 Rust, 32 tác vụ release, 145 graph, 89 texture, 144 Worker và 16 cặp PNG đúng đối chứng. Graph hỗn hợp vẫn cần WASM hoặc Canvas. Chưa xác minh phần cứng khác hay CI cho patch này.

**30/12/2026 · Renderer P0/P1** — [Kết quả](../../qa/v101/capture187.md) và [ledger](../../qa/v101/ledger187.json). So với `158a51a`, 78 frame chỉnh layer và 24 lần chạy preset 1080p giữ SHA RGBA. Kiểm riêng 145 graph, 144 preset Worker, 89 slot stock, 16 cặp PNG web/offline. Local qua 29 bước, gồm 32/32 stage QA. M3 Max, Chrome 159. Chưa kiểm máy thứ hai hay CI cho patch.

**30/12/2026 · Engineering Hardening** — [Hồ sơ kiểm](../../qa/v101/hardening.md). Đã kiểm Crop sớm, Undo/Redo, chuyển 4 ảnh 4K/24 MP, ZIP và 12 lượt tải PNG trên hai build. 144 preset Worker khớp baseline CAP186. Bản mới chưa chạy trên GitHub.

## Lịch sử kiểm thử

Ngày kiểm 21/12/2026, macOS arm64. Trạng thái chung **verification**. [Packet](../work-items/active/still/FEATURE_PACKET.md) áp dụng cho mọi dòng. Chưa phát hành. Bảng chi tiết nguồn, graph, mức thử và khoảng trống tại [QA theo ID](../../qa/index.html).

| Tính năng | Mức | Đã kiểm | Còn lại và bước tiếp | Bằng chứng | Ngày |
|---|---|---|---|---|---|
| Mở, thay nguồn, crop và compare | verification | Drop, JPEG/PNG, A→B→A, crop undo/redo và split | Kiểm Safari và cảm ứng nếu mở rộng nền tảng | [Chrome](../../qa/browser.log) | 21/12 |
| Graph và inspector | verification | Thứ tự, nhóm, mask, opacity, blend, slider số và phím | Cần kiểm tổ hợp mode nâng cao | [Unit](../../qa/unit.log) | 21/12 |
| Project và preset | verification | Mở lại, relink, preset không nguồn hoặc crop | Không lưu undo qua phiên, cần chọn đúng file khi gắn lại | [Offline](../../qa/offline.log) | 21/12 |
| Xuất và batch | verification | PNG, JPEG matte, cancel, lỗi từng ảnh, ảnh 4K | Theo dõi RAM khi nhiều file lớn | [Benchmark](../../qa/bench.json) | 21/12 |
| 77 module | verification | 76 xử lý, 1 bypass, 363 control có phản ứng | Cần log gốc 77 ID và panel còn thiếu | [Probe](../../qa/controls.json) | 21/12 |
| 141 Explore và 1 footer | verification | 142 recipe khác nhau, roundtrip và poster | Cần 4 stack còn thiếu và native poster | [Audit](../../qa/renders.json) | 21/12 |
| Khớp Effect.app | blocked | Đo ngoại hình hai PNG chart | Cần log xuất và PNG cùng trạng thái do người có quyền cung cấp | [Đối chiếu](../../qa/README.md) | 21/12 |

[Handoff](../operations/HANDOFF.md) · [Brief](../product/PRODUCT_BRIEF.md) · [Flow](../design/FLOW_AND_SCREEN_SPEC.md)

## Raster 2 · 22/12/2026 · verification

| UX | Control | Recipe | Output |
| --- | --- | --- | --- |
| [Chrome](../../qa/v2/editor.log), [offline](../../qa/v2/editor-offline.log) và [kiểm hồi quy](../../qa/v2/browser.log) kiểm Media A+B+C, A→B→A, selection theo ID, Cancel crop, mask, local, picker, ZIP 2/3 và hủy 1/2 | [579 trường](../../qa/v2/controls.csv) có A/B lặp ổn định. [19 test](../../qa/v2/unit.log) gồm cơ chế sort, UV, mực và alpha | [678 instance](../../qa/v2/stacks.csv) trong 142 preset. Kiểm 16 chuỗi A, 1 footer và 43 bộ ràng buộc B. 219 graph v1 nạp được | [438 PNG Node](../../qa/v2/renders.json) và [438 cặp Worker](../../qa/v2/workers.json) có 0 byte RGBA khác so buffer nội bộ. [Build lại HTML](../../qa/v2/clean.log) bằng mã nguồn không có QA |
| Chưa kiểm thiết bị cảm ứng thật hoặc Safari | Thiếu bản ghi từng mode, giới hạn và giá trị khi Add của hãng | Thiếu 4 biên bản stack và log thời điểm xuất. Các phần không có dữ kiện đều là thiết kế độc lập | [So ngoại hình](../../qa/v2/README.md) cho thấy Shift vẫn khác màu, chấm và lặp mảnh. Comics còn dư nét. Chưa xác minh parity |

[Tra cứu bản hiện tại](../../qa/v2/index.html). Các dòng ngày 21/12 là kết quả lịch sử v1. Chưa phát hành.

[Menu HTML offline](../../qa/v2/catalog.json) đã qua 218 cặp Blob project và PNG từ stack trống cùng một mục motion bị khóa. [Sáu file tải thật trên hai ảnh mới](../../qa/v2/artwork.log) qua kiểm hash RGBA. [Bảng bốn cột](../../qa/v2/matrix.csv).

## Bảo trì 03 · 22/12/2026

| Phần | Đã kiểm | Còn lại |
|---|---|---|
| Editor và lưu mở | [Chrome offline](../../qa/v3/clean.log) qua nhập, phím, chọn theo UID, mask, crop A/B/Replace, Undo, ZIP, relink, xuất và đọc lại. [Sample](../../qa/v3/artwork.log) v3 tải PNG đúng hash. V2 có cảnh báo chuyển bản sao. | V1/V2 có thể khác màu và viền. Chưa kiểm Windows, bộ gõ và clipboard thật. |
| Cơ chế ảnh | 28 test, [QA](../../qa/v3/qa.log) 220 ID, 660 ca worker khớp RGBA giải mã nội bộ. [4K](../../qa/v3/drag.json) xuất ngay khớp ảnh cuối, p95 nháp 322,8 ms. | Độ trễ ảnh nháp, kiểm thêm thiết bị. |
| Đối chiếu | [Bảng từng ID](../../qa/v3/index.html) có 77 panel Add/Reset, 723 lượt đọc lại hợp lệ trên 71 effect, 142 thứ tự nhóm Explore, 129 khớp thêm trạng thái ngoài. | [Giới hạn](../../qa/v3/README.md) gồm Pinkish Off-White, mode và asset bị khóa, thiếu ảnh trung gian. 2 mẫu ngoại hình, 0 cặp PNG hãng xác nhận cùng trạng thái. |

Trạng thái verification. Không phát hành.

[Reset trên ORBITAL](../../qa/v3/reset.json) đổi và phục hồi canvas cho 76 effect, mỗi effect thử một input. PNG stack trống đúng RGBA nguồn. Lần đọc canvas đầu còn sai khác tối đa một mức RGB trên phần bán trong suốt.

### Raster 0.4 · 22/12/2026 · verification

[Run trên macOS](../../qa/v4/README.md) từ 6dad42a qua 50 test và build sạch tái lập HTML. Chrome kiểm Media, preset, focus, relink, mobile, keyboard, 4K và batch. [220 ID](../../qa/v4/runs/qa4-6dad42a-01/index.html) có 660 phép so nội bộ, 219 lượt tải project và PNG offline, Frame Drop bypass. [TIDAL](../../qa/v4/runs/qa4-6dad42a-01/tidal-ui.json) có 12 PNG khớp canvas Chrome, Receipt khác Node. [Hai đối chiếu](../../qa/v4/runs/qa4-6dad42a-01/downloads.json) chỉ có giá trị ngoại hình, chưa xác minh parity. Chưa phát hành.

## Raster 0.5 · 22/12/2026 · verification

[CI local](../../qa/v5/logs/ci05.log) và [bộ test bổ sung](../../qa/v5/logs/supp05.log) qua trên macOS Chrome. Graph 5 mở 220 graph v4 qua bản sao. [Inspector](../../qa/v5/runs/qa5-13cbc1e-01/panels5.json) ghi 842 field, 135 trạng thái. Kiểm preset 249/250 layer, độ sâu 8, 4K xuất sau kéo, 20 PNG 4K nén gói ZIP, 219 project/PNG qua HTML. [Kết quả và giới hạn](../../qa/v5/README.md) gồm 2 ca đối chiếu ngoại hình, 0 reference cùng state. Chưa kiểm thiết bị thật, Windows, Safari hoặc parity hãng.

## Raster 0.6 · 22/12/2026 · verification

[Full release local](../../qa/v6/logs/release.log) và [kiểm cuối](../../qa/v6/logs/final.log) qua trên macOS Chrome. Nền 7966d31, graph 6, HTML trùng byte khi build không có gói QA. 81 test, 219 project + PNG tải qua HTML, 660 ca Worker. [846 field](../../qa/v6/runs/qa6-7966d31-01/active6.json) khôi phục đúng, 842 PNG trùng Worker full và 4 preview không xuất. 56 khác biệt với Node. [Shift 4K](../../qa/v6/clean/drag.json) p95 draft 35 ms, refine 122,4 ms, xuất tức thì trùng full. WebGL2 chỉ chạy proxy Grid Split và DOF khi đủ điều kiện. [Giới hạn](../../qa/v6/README.md) gồm sai khác migration, vật liệu thay thế, hai PNG cũ chỉ kiểm ngoại hình và 0 cặp cùng native state. Chưa deploy.

## Raster 0.7 · 22/12/2026

[Release local](../../qa/v7/logs/release.log) và [kiểm cuối](../../qa/v7/logs/final.log) qua trên Chrome macOS từ 05a2c4b phủ thay đổi. Graph 7 mở bản sao v1–6. [Bảng 220 ID](../../qa/v7/runs/qa7-05a2c4b-02/index.html) và [QA](../../qa/v7/README.md) ghi nhận 660 ca Worker, 219 project/PNG catalog, 76 Add/Reset, 854 trường UI, 286 option, 570 prefix, 34 PNG KITE/TIDAL và 8 PNG NIGHT. 0 PNG hãng cùng state. Chênh Node/Chrome, drift Red Lights, giới hạn proxy GPU, timing và phần cần capture nằm trong báo cáo. Chưa chạy CI từ xa hay triển khai.


### Raster 0.8 · 22/12/2026 · verification

[QA và giới hạn](../../qa/v8/README.md) · [Lịch sử](../../qa/v8/history/index.html) · [Timing](../../qa/v8/timings.md). 111 test qua, build sạch trùng HTML, 660 ca Worker và 219 lượt UI xuất PNG kèm project. Đo 111 slot Curves, 17 slot Dither, 95 slot vật liệu. Hai ảnh mới kiểm 220 ID qua từng tầng nội bộ. Riso và Faded cùng graph v7 trùng RGBA ở 6 ca full và 6 lần sửa. 5 preset và 2 effect đã có PNG PRISM đối chiếu, chưa xác minh đủ state preset. Original 70/142 trùng v1 trên Portrait7 96×128. Cần capture theo [từng ID](../../qa/v8/runs/qa8-31a17e4-04/inventory.json). Chưa phát hành.

### Raster 0.9 · 22/12/2026 · verification

[QA](../../qa/v9/README.md) · [Ma trận](../../qa/v9/index.html) · [Build sạch](../../qa/v9/logs/clean.log). 121 test, offline, E2E, QA, 660 lượt Worker và 20 PNG batch 4K đã kiểm. Thay đổi Match ở năm preset, giữ Original Teal và mở lại v8 đúng trên hai fixture. 77 effect, 142 preset đọc được panel, thiếu thẻ Pinkish Off-White. 7 ID có PRISM hãng, chỉ Curves Add khớp ROI. Cần PNG từng tầng, mask, stock, seed và frame cùng trạng thái. Riso còn chậm và tối, Faded Copy còn thiếu hạt. Chưa phát hành.

## Raster 1.0 · 23/12/2026

[Báo cáo kiểm chứng](../../qa/v10/README.md) · [Kết quả theo ID](../../qa/v10/index.html) · [SHA và trạng thái](../../qa/v10/summary.json). Working tree trên 6c0832f. 130 test qua, build sạch trùng HTML, luồng Chrome dev/offline qua, 76 lần Add/Reset và Frame Drop bypass. 143 preset và 77 Add khớp RGBA khi mở graph 0.9 trên hai fixture. Teal Original trùng trước và sau mở lại. Delete qua cả dev và offline. [Đo UHD](../../qa/v10/star-ui.json) Star Glow full sau Add từ 11.064 xuống 1.415 ms, cùng RGBA. Đây là kết quả một lượt trên máy đo. Đọc 219 panel/card, 213 ID thiếu PNG native. Bảy ID có PRISM gồm Curves identity ROI_EXACT, Dither khác và năm preset chỉ đối chiếu ngoại hình. Riso Print còn quá tối. Không có xác minh PIXEL_EXACT toàn ảnh native. Chưa phát hành.

### Raster 1.01 · Kiểm chứng ngày 23/12/2026

Bảo trì trên 6c76480, graph 11. [Hồ sơ](../../qa/v101/README.md) · [221 ID](../../qa/v101/index.html) · [CORE](../../qa/v101/runs/release101-6c76480/core.json) · [NATIVE](../../qa/v101/prism-reference.json). Đã sửa primitive kính, RGB Shift, Riso, Dither, sampling, mapping layer, chọn UID khi Delete, timeout render và Force stop. Thêm BridglandDamnman từ fcd4d68. Giữ 142 graph Original trên hold10. 660 lần mở graph 1.0 trùng RGBA trên ba ảnh. npm test 137/137, build sạch trùng HTML, E2E, offline, qa, kiểm 663 cặp worker/PNG, 220 project và 220 PNG tải bằng Chrome. So PRISM có 1 ROI_EXACT, 2 gần hơn, 3 không đổi, 1 tệ hơn theo MAE màu. 213 ID thiếu PNG tương ứng, 1 preset sáng tạo riêng. Chưa có preset xác minh toàn bộ state native. Vẫn ở verification, không triển khai bên ngoài.

### Bảo trì sau 59e7dab · 23/12/2026 · verification

[Ca hồi quy và số đo](../../qa/v101/fidelity.md). Sửa Adaptive Dither, Star Glow, Bloom Soft shoulder bằng phiên bản theo layer và cấp tiến độ Crystal Prism. Bản offline chạy bốn Ball 4096² trong 42,56 giây, nhận 512 cập nhật, tải PNG trùng RGBA đầu vào xám. Qua npm test 143/143, build, e2e, offline, qa. 663 cặp worker/PNG và 666 lượt mở graph cũ trùng RGBA. Cả ba đường Teal giữ kết quả. Dither và Blue Steel trên ORBITAL có thay đổi khi Add. Dither so PNG PRISM giữ MAE 19,8471. Các ca mới chưa có đối chứng native cùng state. Không deploy.

### CAP126 · verification

[Đo và quyết định](../../qa/v101/capture126.md). Levels v2 và trace mực Riso đã kiểm local, 54 test mục tiêu và 7 PNG offline qua. Snapshot CAP125 giữ RGBA trên 35 graph × 4 fixture. Pilot GPU chưa bật trong editor. Trạng thái cuối Actions #32 chưa xác minh.

### CAP127 · verification

[Gaussian 72 và kiểm hồi quy](../../qa/v101/capture127.md). Đã bật v2 cho layer mới. 51 graph × 4 fixture giữ RGBA khi mở snapshot dd00afc. Đã kiểm 8 PNG Gaussian, 7 PNG offline, 80 test mục tiêu và E2E trên Mac. CPU vẫn xử lý Gaussian trong editor và export. Bốn thay đổi preview có đối chiếu hash riêng. GitHub #33 chưa xác minh.

### CAP128 · verification

[Layer Mix và benchmark](../../qa/v101/capture128.md). Đã kiểm 21 PNG native, 6 slot dùng stock trong bản local, 60 slot còn giữ nguyên. 45 graph × 4 fixture mở lại khớp HEAD. 41 test mục tiêu và Chrome offline qua. Đã xác nhận CI #34 của deea3b4 thành công. Bản local chưa chạy CI. Gaussian v2 4K 14/0 full cold 2.323 ms, PNG cold 2.799 ms trên máy thử. Không đo cực đại ở 4K.

### CAP129 · verification

[Layer Mix 75](../../qa/v101/capture129.md). Đã kiểm web và HTML chính, build không cần dữ liệu private. 180 snapshot HEAD và 20 graph v3 giữ RGBA. 16 test mục tiêu qua, kiểm 66 slot. Contour Lines còn sai khác ở ngưỡng trắng và 48 slot có file nhưng chưa đủ đối chứng.

### CAP130 · verification

[Displacement #44](../../qa/v101/capture130.md). JPEG cũ, v2 cho 9-ui4 mới. 4 PNG dùng lại và 8 PNG mới. MAE khi dùng cùng prefix 2.106 → 0.034, full chart 2.244 → 0.161. 5 test scoped, 72/72 snapshot giữ RGBA, 12 cặp web/offline khớp. Chưa xác minh native 14 slot khác. Grid 1.08 NEAR.

### CAP131 · verification

[Pink Paint Brush](../../qa/v101/capture131.md). #44 PASS chart và ảnh thật, #65 NEAR, #75 PASS chart. Toàn stack HOLD. 162/162 RGBA legacy giữ nguyên, 7/7 cặp PNG web/offline khớp. Worker local 663/663 sau sửa fixture. CI #37 failure, chưa có log chi tiết để xác định nguyên nhân hosted.

### CAP132 · verification

[CAP132 local](../../qa/v101/capture132.md) trên 23e4a28. Pink Paint Brush full MAE chart 5.8219 → 0.913 và ảnh thật 12.952 → 0.9616. Pink LED chỉ xác minh hai operator trên chart, thiếu state full ổn định. QA local 269 unit, 894 field, 663 so worker, 8 cặp PNG web/offline, 71 graph cũ × 3 fixture đều qua. CI #38 thành công trên baseline. Chưa phát hành.

### CAP133 · Bloom #24

[Kiểm chứng local](../../qa/v101/capture133.md) trên 7a4eb08. Ca Pink mặc định Nam duyệt giữ nguyên RGBA. Tone 7 solo trên ảnh thật giảm MAE 32.3732 → 0.3776. Trong 15 preset Bloom chỉ MSX tạo mới đổi ảnh. 45/45 lượt kiểm graph cũ và 8/8 PNG Chrome web/offline khớp baseline tương ứng. Chưa có nghiệm thu MSX full hoặc Pink LED full.

### CAP134 · Crumpled Paper

[Kiểm chứng local](../../qa/v101/capture134.md) trên 53c1ccf. Đã nối một stock 9eb7d4f1 cho cả hai layer. Chỉ factory Crumpled Paper đổi trong 44 consumer. 132/132 lượt mở graph cũ giữ RGBA. PNG từ web và Raster.html khớp trên 6 cặp, gồm Pink và Paper Towel.

### CAP135 · Layer Mix

[Kiểm chứng local](../../qa/v101/capture135.md) trên e09a7d7. Đã sửa UV Stretch và dốc Blend If, nối đúng stock ở sáu slot. Hai scan đang dùng giải mã 2 lần thay cho 18 lần trong chín lượt render cùng kích thước. 11/11 hash buffer trước và sau sửa cache khớp. Web và Raster.html khớp 17 cặp PNG.

### CAP136 · Curves và Dither

[Kiểm chứng local](../../qa/v101/capture136.md) trên 6f38285. Curves v2 dùng Rec.709 cho Natural C/L. Đã xác minh và nối lại tên palette ở năm slot Dither, giữ RGBA. 82 graph × 3 fixture mở lại khớp. Web và Raster.html khớp 15 cặp PNG tải thật.

### CAP137 · Halftone Screen K-only

[Kiểm chứng local](../../qa/v101/capture137.md) trên 8fefab9. Chỉ opt-in #60 v3 K-only Round và Line. Qua kiểm tra hành vi Seed và Ink Limit, chưa đạt thị giác trên Cotton. Giữ nhánh mặc định, Archived, Dither và factory. Kiểm 36 test, 27 graph × 3 ảnh, 30 cặp PNG web/offline khớp sau giải mã.

### CAP138 · K-only pitch nhỏ

[Ledger](../../qa/v101/ledger138.json) · [Phép thử](../../qa/v101/capture138.md). 17 PNG tái dùng, 2 PNG chẩn đoán mới. Đã xác minh tăng sample đơn thuần không xử lý bước nhảy ở endpoint. Giữ v3 experimental và không promote mapping. Build giữ nguyên SHA. 27 graph × 3 fixture và 34 cặp PNG khớp nội bộ.

### CAP139 · Color Grading

[Ledger](../../qa/v101/ledger139.json) · [Đối chứng](../../qa/v101/capture139.md). Xác minh wheel raw hai slot, sửa thứ tự áp Global Saturation trong v2 chỉ nhận marker tường minh. Giữ mặc định và cả 25 consumer vì Heatwave 1,1 còn regression. 43 graph × 3 fixture mặc định giữ RGBA, 13 cặp PNG web/offline khớp.

### CAP140 · Global color wheel

[Ledger](../../qa/v101/ledger140.json) · [Báo cáo](../../qa/v101/capture140.md). Mapping HEX lệch hướng và chroma so với hai mốc hue 175°. Candidate QA vẫn lệch màu ở biên và thiếu ảnh thật có tint. Giữ v2 experimental. 25 consumer không đổi, 17 cặp PNG web/offline khớp, Raster.html giữ SHA.

### CAP141 · Renderer và Blur/Sharp

[Báo cáo](../../qa/v101/capture141.md) · [Ledger](../../qa/v101/ledger141.json). Normal 50% và phép thử matrix kế tiếp đạt trên chart đục. Đã bật #71 v2 qua registry cho Add/Reset/factory. Đã đối chứng riêng Kitsch 79-ui12 Strength −1, Threshold 1, Ringing 1 và 0. Chưa nghiệm thu nguyên preset. Graph cũ giữ RGBA, web và offline khớp.

### CAP142 · Layer Mix và Faded Copy

[Báo cáo](../../qa/v101/capture142.md) · [Ledger](../../qa/v101/ledger142.json). Chuyển 11-ui3 và 11-ui1 mới sang stock v4. Max 1 mức/kênh trên bốn PNG solo ngoài watermark. Giữ hành vi graph cũ. Chưa xác minh PNG full hoặc holdout Receipt Scans và Contour Lines.

### CAP143 · Faded Copy

[Báo cáo](../../qa/v101/capture143.md) · [Ledger](../../qa/v101/ledger143.json). Đã kiểm PNG full và từng prefix trên ảnh thật 480×640. Sai số đầu vào nhỏ làm đổi lựa chọn swatch ở 965 điểm. Vẫn có khác biệt cục bộ khi trùng đầu vào. Giữ #30 v5 và hai stock CAP142, chưa suy rộng kết quả cho chart màu.

### CAP144 · VHS #28

[Báo cáo](../../qa/v101/capture144.md) · [Ledger](../../qa/v101/ledger144.json). Preview không ổn định ở vùng màu, dù Color Delay và toàn bộ state trở lại giá trị gốc. Sai pha vạch xám đã xuất hiện trước khi đổi Delay. Chưa có PNG matched-state, không thay operator. Web và offline cùng RGBA trên 7 ca local.

### CAP145 · VHS xám

[Báo cáo](../../qa/v101/capture145.md) · [Ledger](../../qa/v101/ledger145.json). Cùng graph solo, 2 PNG chart và 1 ảnh thật. Sửa cách lấy mẫu trong phép thử QA chưa giải thích được cả hai profile cạnh. Không promote hoặc thay bản dựng. Đã kiểm 8 cặp PNG Chrome và 30 phép so graph cũ. Nhánh màu và preset đầy đủ chưa nghiệm thu.

### CAP146 · Monochrome #14

[Báo cáo](../../qa/v101/capture146.md) · [Ledger](../../qa/v101/ledger146.json). V2 dùng đường cong từng kênh cho Tint khi Normalize bật và tổng trọng số khác 0. Grunge và Cotton khớp RGBA ngoài watermark. Photo Booth solo lệch tối đa 1 mã. Sáu factory đổi ảnh trên fixture, không đổi project đã lưu. Chi phí trung vị tăng 3,96 ms trên ảnh 480×640. Chưa xác minh full preset hoặc Normalize tắt với hãng.

### CAP147 · Tone

[Báo cáo](../../qa/v101/capture147.md) · [Ledger](../../qa/v101/ledger147.json). #3 ROI_EXACT tại EV 1,47 và Gamma 2,2 hoặc 1. #4 FAIL tại hai state. Phép quay trục xám và đảo độ sáng là giả thuyết có bằng chứng trên chart, chưa promote. Giữ engine và HTML. Đã kiểm 10 cặp PNG trình duyệt.

## CAP148 · Hue/Saturation

[Báo cáo](../../qa/v101/capture148.md) · [Ledger](../../qa/v101/ledger148.json). V2 dùng phép quay RGB và Y từ nguồn ở ba tổ hợp đã đo. Old Painting solo khớp dự báo khóa trước trên 240000 pixel. Hai trạng thái Bronze ROI_EXACT, hai trạng thái Blue đạt thị giác. Bản lưu cũ giữ RGBA. Chưa xác minh tổ hợp tắt Preserve đồng thời bật Invert hay preset nguyên stack.

## CAP149 · Layer Mix và Hue Curves

[Báo cáo](../../qa/v101/capture149.md) · [Ledger](../../qa/v101/ledger149.json). Đã bật ngưỡng nguồn dưới độc lập tại x=0 cho Contour 83-ui3, v4. Chart A/B và holdout đạt thị giác solo. HSV vẫn là mặc định #1. Bốn slot thiếu OKLab giữ HOLD sau đối chứng Torn. Chrome và Node lệch tại 21 mức xám khi đổi Model sang OKLab.

## CAP150 · QA trên e0d1f46 và patch local

[Bằng chứng và thời gian](../../qa/v101/capture150.md). Không thay app hoặc golden. 25 graph White trùng baseline, Bloom cũ giữ RGBA, 17 slot #75 dùng 8 stock. Build sạch trùng HTML, 311 test đạt, 6 cặp PNG web/offline khớp RGBA, qa:full và release qua profile6. Ghi riêng lệch Node/Chrome, tùy chọn Luma có một lần không ổn định và thiếu reference riêng. GitHub #56 chưa được chạy lại.

## CAP151 · Hue Curves #1

[Đối chứng](../../qa/v101/capture151.md) và [ledger](../../qa/v101/ledger151.json). Xác nhận sai số tọa độ hue trên xám giữa Node và Chrome. Patch thử nghiệm riêng khớp hai chart Light, FAIL trên Torn Photo. Chưa bật v2 trong app. Không thay factory, graph cũ hay golden.

## CAP152 · Hai mapping tone giữ HOLD

[Báo cáo](../../qa/v101/capture152.md) · [Ledger](../../qa/v101/ledger152.json). Heatwave khớp một công thức gain chẩn đoán trong ROI. Kernel hiện hành vẫn lệch khi cấp đúng tham số. Y2K Street nâng sai vùng tối và có đáp ứng liên kênh chưa cô lập. Không thay source production, giới hạn hay lock.

## CAP153 · Color Balance #5 v2

[Báo cáo](../../qa/v101/capture153.md) · [Ledger](../../qa/v101/ledger153.json). Heatwave, Washed Green và Add/Reset solo khớp RGBA ngoài watermark. Đã áp dụng cho All, Keep Luma tắt và Gamma ≥ 0,2. Graph lịch sử và 30 mốc giữ nguyên. 25/25 bước local đạt. Chưa kết luận preset đầy đủ, #9 giữ HOLD.

## CAP154 · #9 giữ HOLD

[Báo cáo](../../qa/v101/capture154.md) · [Ledger](../../qa/v101/ledger154.json). Hai Gamma ở 8156/8156 K cho thấy đường hiện hành làm lệch xám. Ma trận từ Gamma 1 chưa giải thích được thay đổi ở màu bão hòa. Giữ nguyên mapping và HTML. Ba ca #5 giữ đúng hash.

## CAP155 · Layer Mix #75

[Báo cáo](../../qa/v101/capture155.md) · [Ledger](../../qa/v101/ledger155.json). Gritty Risograph 57-ui5 và Dot Matrix 91-ui2 chuyển từ Dust sang stock v4 cho lần áp mới. Bốn PNG solo đạt thị giác trong ROI. Stock không tăng, dự án cũ giữ RGBA. 319/319 test và 25/25 bước tích hợp local đạt. Chưa kết luận toàn preset.

## CAP156 · Backend thử nghiệm

[Báo cáo](../../qa/v101/capture156.md) · [Ledger](../../qa/v101/ledger156.json). Rust core và adapter WebGL2 cho #5/#6/#3/#7 theo nhánh, bật qua URL, mặc định JS. #4 và #14 HOLD do làm tròn. Đã so 43 preset sau mở lại, 24 PNG web/offline, hai build byte-identical trên cùng máy. 321 test JS, 2 Rust và 27 bước local đạt. Không thêm kết luận native toàn preset hoặc CI cho patch.

## CAP157 · Color/Tone

[Báo cáo](../../qa/v101/capture157.md) · [Ledger](../../qa/v101/ledger157.json). Chuỗi WebGL2 tự tách trước lớp chỉ chạy WASM. Trong 96 preset liên quan, 82 thực thi GPU trên fixture Chrome M3 Max và 12 chỉ đi JS. Đã xác minh nested group, graph cũ, 42 download và 27 bước local. Shader #4 còn HOLD. WASM riêng sửa cuối stack chậm hơn JS ở benchmark đã đo. Chưa đổi mặc định hoặc chạy CI trên patch.

## CAP158 · Neighborhood kernels

[Báo cáo](../../qa/v101/capture158.md) · [Ledger](../../qa/v101/ledger158.json). JS mặc định. Opt-in WASM #72 v2, #71 v2 âm và #24 v4 có giới hạn theo nhánh. WebGL2 chỉ thêm #71 đục ở −1/1/2 (Strength/Threshold/Radius). Worker khớp JS trên 112 graph, gồm 74 preset thuộc wave. Đã kiểm 48 PNG và 27/27 lệnh local. Cache trước lớp đang chỉnh giảm p50 sửa cuối WASM ở graph CAP157 UHD từ 145,3 xuống 26,9 ms. Mở lạnh graph mới chậm hơn JS. GPU Gaussian HOLD, chưa kiểm thiết bị thứ hai.

## CAP159 · Stock Scan

[Report](../../qa/v101/capture159.md) · [Ledger](../../qa/v101/ledger159.json). M3 Max, Chrome 159. Truyền cùng bitmap đã resolve cho executor. #44 XY v2/v3 có WASM, GPU HOLD. #75 v4 Hard Mix có WASM và WebGL2 giới hạn theo stock và UV. 1080p chạy GPU liền đoạn, 4K chuyển riêng #75 sang WASM theo trần 96 MiB. JS mặc định. 121 graph Worker khớp RGBA gồm 42 preset liên quan, 60 PNG web/offline và 30 kết quả lịch sử. Checkout sạch qua 27/27 lệnh local. 14 đối chứng stock và 59 đối chứng cũ được replay ngoài checkout. Không đổi golden.

## CAP160 · Noise và Dither cố định

[Báo cáo](../../qa/v101/capture160.md) · [Ledger](../../qa/v101/ledger160.json). Trên M3 Max, Chrome 159, 38/40 slot Noise bật chạy WASM. Hai slot giảm opacity chạy JS. Gameboy Camera dùng Dither v5 tăng tốc ở 1/16 slot Dither, một đoạn GL cho #5→#30→#6 ở 1080p và WASM cho #30 ở 4K. FP32 Noise HOLD. Đã đối chiếu 92 ca số với baseline và 78 PNG thực. Không đổi mặc định JS, marker lưu, stock hoặc recipe.

Tích hợp local đạt 27/27 lệnh trên snapshot CAP160. 441 đầu vào khớp với bản build tách biệt, WASM `38d5884a`, HTML `6258f75f`. Native local dùng lại 14 PNG. Checkout sạch thiếu reference riêng, giữ BLOCKED_REFERENCE tại gate native.

## CAP161 · Layer Mix và ba thí nghiệm màu

[Report](../../qa/v101/capture161.md) · [Ledger](../../qa/v101/ledger161.json). Smudged Scan 61-ui1 dùng lại JPEG `45d1343d…`, v7 trên CPU cho Stretch zoom khác 1, Screen có curve RGB khác đường chéo. Tách marker để giữ v6 đã lưu. Tổng 20 slot #75 dùng scan đã xác minh, gồm cả Pink. Hai bản dùng cùng SHA stock, mỗi bản một lần. #0/#1/#9 không đổi production. Không suy ra PASS preset từ layer.

Đã kiểm trên M3 Max với Chrome 159. Nhánh #5 → #75 → #6 dùng CPU riêng ở #75 rồi trở lại WebGL2 hoặc WASM. Cả sáu PNG của graph này khớp JS, web và offline. WASM `38d5884a…` giữ nguyên, HTML `282a01d5…`. 324 test Node và 10 test Rust đã qua.

Local CAP161 hoàn tất 27 bước sau khi tiếp tục tại probe và chạy lại riêng active6. CORE 894 trường, 663/663 preview và PNG khớp trong bộ worker. Ghi nhận riêng Scatter #43 ở lượt active6 đầu, MinSize 2,34, PNG tính mới lệch 88 pixel. Không tái hiện khi phát lại cô lập cả hai bản. HOLD, giữ bằng chứng tại `.private/cap161/first-failure/`. Báo cáo active6 và options6 cuối bằng CAP160. CI #67 chỉ cho baseline.

## CAP162 · Kiểm hồi quy bằng graph lưu và graph mới

[Ledger](../../qa/v101/ledger162.json) · [Cách chạy và ảnh đối chứng](../../qa/v101/capture162.md). 110 cặp ưu tiên trên sáu bản và 8 PNG tải thật web/offline qua Save/Open. CAP159–161 có 2.577 cặp preview/PNG khớp. Trong 286 graph, 285 không đổi và chỉ Smudged Scan fresh đổi từ #75 v7. Xác minh ảnh và 143 graph lưu từ 1.0 trên Portrait7. Chỉ thay QA. Gameboy solo đạt ROI_EXACT ở hai ca mới cùng kích thước. Gameboy full và Echo NEAR. Không hạ kích thước export, không tự đổi graph, không cập nhật golden. Scatter HOLD.

## CAP163 · Baseline CAP155 và Receipt Scans

[Gate](../../qa/v101/capture163.md) · [Ledger](../../qa/v101/ledger163.json) · [Asset queue](../../qa/v101/assets163.csv). CAP155 → CAP162 giữ 858/858 lượt mở lại và 285/286 graph fresh trên ba fixture. Smudged Scan là thay đổi có chủ đích. CAP163 chỉ chuyển fresh Receipt Scans 12-ui10 sang Scan v6. Solo PASS thị giác ở 1,46 và 1,92, không tăng stock bytes. Còn 42 Layer Mix, 11 Displacement và 11 Texture Blur procedural. 327/327 unit, 12/12 PNG Save/Open, full gate local qua. CI #69 SUCCESS chỉ áp dụng CAP162.

## CAP164 · Scan dùng chung cho Pencil Drawing và Scribble

[Đối chứng](../../qa/v101/capture164.md) · [Ledger](../../qa/v101/ledger164.json) · [Inventory](../../qa/v101/assets164.csv). Bốn slot fresh dùng một JPEG 23a2c73b… đúng hash, #75 v4/v6 và #44 v3 với trục X/Y tùy chọn. 8 PNG solo qua đánh giá 1:1, chưa có đối chứng full preset. 195/195 lượt graph cũ giữ RGBA, 18 PNG web/offline khớp. 329 test Node, 10 Rust và 27 bước local qua sau khi bổ sung MapAxis vào kiểm tra factory. CI #70 chỉ cho baseline CAP163. Còn 60 slot procedural, tách quyền phân phối đã xác nhận khỏi byte, state và outcome. Không đổi backend mặc định.

## CAP165 · Layer Mix trên Pencil Drawing và Pastel

[Đối chứng](../../qa/v101/capture165.md) · [Ledger](../../qa/v101/ledger165.json) · [Inventory](../../qa/v101/assets165.csv). Đã kiểm 25-ui2, 30-ui3 và 30-ui2 trên hai nguồn. Local 27/27, 195 lượt mở graph cũ giữ RGBA và 9 cặp web/offline khớp. Hai preset nguyên stack vẫn HOLD.

## CAP166 · Shared stock

[Đối chứng](../../qa/v101/capture166.md) · [Ledger](../../qa/v101/ledger166.json) · [Inventory](../../qa/v101/assets166.csv). Tám slot mới qua kiểm thị giác solo trên hai nguồn, dùng năm JPEG với #44 v3 và #75 v4/v6. Old Painting 32-ui12 và Bronze Vessel 122-ui11 còn HOLD ở Source High. 40/89 slot dùng stock. Đã xác minh 195 lượt mở graph cũ, 32 PNG tải thật và 27/27 bước tích hợp local. CI #72 chỉ xác nhận baseline.

## CAP167 · Stock đã kiểm theo slot

[Đối chứng](../../qa/v101/capture167.md) · [Ledger](../../qa/v101/ledger167.json) · [Inventory](../../qa/v101/assets167.csv). Thêm 23 Layer Mix, 7 Displacement và 2 Texture Blur cho 22 preset áp mới. Cộng dồn 72/89 slot. 17 file gốc mới, tái dùng giấy đen qua alias. Tách độ mềm ngưỡng Blend If nguồn và texture ở các endpoint đã đo. 70 graph cũ × 3 ảnh không đổi, 114 PNG tải thật khớp web/offline, 663 ca worker có delta 0. Hai preset giấy đạt đối chứng riêng trên cả hai nguồn. Riso Print NEAR. 17 slot còn BLOCKED. Gate local đã chạy hết sau sửa fixture và kiểm factory, CI #73 chỉ cho CAP166.

## CAP168 · Texture, Blend If và Transform Archived

[Đối chứng](../../qa/v101/capture168.md) · [Ledger](../../qa/v101/ledger168.json) · [Inventory](../../qa/v101/assets168.csv). Thêm 7 Texture Blur và 7 Layer Mix, nâng lên 86/89 slot. Pastel, Type Distress I và Polaroid 600 còn HOLD. Transform Archived được xác minh riêng ở 15-ui7. Full Scribble đạt trên ảnh thật, Ghosts và Riso Print NEAR. 219 so sánh graph lưu cũ không đổi. Rust 10/10, Node 337/337, 31 cặp PNG web/offline khớp. Đã chạy hết các bước tích hợp local sau khi tiếp tục từ bài options. Lần lỗi đầu Scatter #43 khác 12 pixel, chưa xác định nguyên nhân. CI #74 xác nhận baseline CAP167.

## CAP169 · Texture Blur Tile

[Report](../../qa/v101/capture169.md) · [Ledger](../../qa/v101/ledger169.json) · [Inventory](../../qa/v101/assets169.csv). #65 v5 lấy mẫu tại đường nối Tile cho stock đã đo. Type Distress I 133-ui5 đạt thị giác solo trên chart và ảnh độc lập. Giữ 86 slot trước, graph cũ khớp 219/219. PNG web/offline khớp 8/8 cặp gồm mixed CPU/WASM/WebGL2. Tích hợp local 27 bước hoàn tất sau resume. Hai slot texture HOLD, không đổi #9/#1/#0, Key hoặc Scatter.

## CAP170 · QA sau CAP169

[Đối chứng](../../qa/v101/capture170.md) · [Ledger](../../qa/v101/ledger170.json). Không đổi engine. Kiểm chứng phản ứng Falloff của Shadow trong gamut và Sharpening .72 của VHS xám ở 0:00.2. Hai nhánh còn thiếu bằng chứng để thay thuật toán chung. Pastel và Polaroid 600 giữ HOLD. Kiểm lại 12 graph cũ và hiện hành trên 3 nguồn cùng 16 PNG web/offline, giữ RGBA CAP169.

## CAP171 · Kiểm chứng QA

[Report](../../qa/v101/capture171.md) · [Ledger](../../qa/v101/ledger171.json). D0 xác nhận sai lệch #75 xuất hiện trước Despill. Đo Key trước RGB curve khớp thị giác trên hai state solo đã kiểm, chưa đủ chứng cứ thay factory. Với hai Exposure Gamma 1 đối xứng, native khớp mô hình half-up, JS giữ ties-to-even. Chưa suy rộng ra các operator hoặc backend khác. Không thay 87 slot đã nghiệm thu.

## CAP172 · Layer Mix v9

[Report](../../qa/v101/capture172.md) · [88/89 slot](../../qa/v101/assets172.csv). Chỉ 75-ui1 mới dùng scan 2658abeb… và key trước curve. 7 PNG cũ + 3 mới xác minh solo. 73 graph × 3 fixture giữ RGBA project cũ, 10 PNG Chrome và 3 đường mixed đã kiểm. 27 bước local hoàn tất qua tiếp tục có mục tiêu, không đổi backend hay golden. CI #78 chỉ cho 3f6547f. Pastel 30-ui4 và Hue Curves vẫn HOLD.

## CAP173 · Texture Blur v6

[Đối chứng](../../qa/v101/capture173.md) · [89/89 slot trong phạm vi đo](../../qa/v101/assets173.csv). Chỉ Pastel 30-ui4 mới chọn scan Tile v6. 6 PNG cũ và 4 mới, max RGB 2 trên ảnh độc lập, sai số cục bộ còn ở chart nét mảnh. 219/219 ca lưu cũ khớp, 5 cặp PNG web/offline trùng file và RGBA. Gate local hoàn tất sau khi chạy lại đúng một test CAP165. CI #79 chỉ cho 77694a4. Chưa có kết luận native nguyên Pastel.

## CAP174 · Adjust và Color

[Report](../../qa/v101/capture174.md) · [Hợp đồng 16 effect](../../qa/v101/contracts174.json). Đã kiểm local trên ea8092b cộng patch. Thêm pretest cho WASM, giới hạn thời gian và biên nhận có khóa cho QA tuần tự. Bản sao sạch 352/352 test, 0 skip. HTML và 368 file web tái lập đúng SHA. 10/10 cặp PNG tải thật trùng web/offline. Bốn nhánh v2 giữ đường lịch sử. 21/21 slot hiện hành của bốn nhánh nhập lại qua panel cho PNG đúng factory. #10 còn sai nhẹ ở vùng sáng, #12 thiếu control tương đương, #0/#1/#9 chưa đủ bằng chứng. CI #80 lỗi trên baseline, patch chưa chạy từ xa.

## CAP175 · QA_PENDING
[Report](../../qa/v101/capture175.md) · [Ledger](../../qa/v101/ledger175.json). Build local trên 2227ac2. Thermal v2 đạt thị giác trên ba state ảnh thật, Contrast v3 ROI_EXACT ở chín state solo. Inspector dựng lại 8/8 slot, 57/57 ca lịch sử khớp RGBA, 9 cặp PNG web/offline khớp. Không thay #9, #0, #1 hoặc backend. Chưa nghiệm thu full preset native và full QA cuối batch.

## CAP176 · QA_PENDING

[Đối chứng](../../qa/v101/capture176.md) · [Ledger](../../qa/v101/ledger176.json). Thermal v2 bổ sung 7 loại, giữ RGBA ở 17 ca cũ. Temperature v2 được kiểm trên 4 dự báo khóa trước, gồm ảnh Kitsch. Hai slot Temperature hiện hành đổi kết quả, graph đã lưu giữ phiên bản cũ. Chưa nghiệm thu full preset hay full QA.

## CAP177 · QA_PENDING

[Report](../../qa/v101/capture177.md) · [Ledger](../../qa/v101/ledger177.json). Revision 3 cho #0/#4/#5/#13 và mặc định mới của #4/#14. 8 preset mới đổi pixel do Strength trung gian. 89 slot texture giữ nguyên và 210/210 ca lưu cũ khớp. Scoped QA đạt, còn giới hạn gamut #1, wheel #0 và timeout Save Project khi tải dồn. Chưa nghiệm thu full QA.

## CAP178 · QA_PENDING

[Report](../../qa/v101/capture178.md) · [Ledger](../../qa/v101/ledger178.json). Đã kiểm xử lý kênh âm và cắt vùng sáng OKLab, tọa độ wheel và bề rộng chuyển vùng trên 14 PNG cũ và 5 PNG mới. 22 preset áp mới đổi qua #0. Không đổi graph đã lưu, HSV, renderer hay backend. 120/120 đối chứng RGBA cũ, 8/8 cặp PNG web/offline và cả hai thao tác Inspector đạt. npm test 365/366, lỗi giả định Strength cũng tái hiện trên 860c0f2. Sau sửa test chạy riêng v6 đạt 15/15. Chưa xác minh lại toàn suite hoặc CI.

## CAP179 · QA_PENDING

[Report](../../qa/v101/capture179.md) · [Ledger](../../qa/v101/ledger179.json). Color Grading v5 và Hue Curves v3 dùng cho layer mới. Đã đo 38 ca từ 39 PNG, gồm 3 holdout sau khi khóa dự báo. 27 preset áp mới đổi pixel. 120/120 graph × input cũ giữ đúng RGBA, 89/89 slot texture giữ danh tính, 9 cặp PNG web/offline trùng RGBA. Còn sai số cục bộ trên Heatwave và HSV. Chưa xác minh toàn bộ preset hoặc full gate.

## CAP180 · QA_PENDING

[Report](../../qa/v101/capture180.md) · [Ledger](../../qa/v101/ledger180.json). Đã kiểm RGB Shift v2, Perspective v2 và Transform Archived Bilinear v3 trên chart và ảnh thật. Chrome đối chiếu 24 trường số, 14 cặp export web/offline trùng RGBA. Giữ nguyên 96/96 ca graph CAP179 và 89 binding texture. Đã xác nhận lỗi fixture Torn Photo tại máy, chưa có kết quả CI trên patch. Không phát hành.

## CAP181 · QA_PENDING

[Scoped validation](../../qa/v101/capture181.md) · [Ledger](../../qa/v101/ledger181.json). Verified local Add/edit/Reset/Undo/Save/Open, 28 real downloads, 50 slots across 46 presets, 165 historical comparisons and 89 texture bindings. Scoped native findings include #66 and uniform #35. Random #35, Adaptive #30, pigment coverage and Halftone remain open. Seven fresh fixture deltas. Release gate pending.

## CAP182 · QA_PENDING

[Evidence](../../qa/v101/capture182.md) and [ledger](../../qa/v101/ledger182.json). Fresh #30 v7 samples Adaptive 2–18 consistently on eligible inputs, #58 resolves 35 dry ink IDs, #60 v4 corrects isolated K direction and pitch, and #35 v3 uses tile Lightness/Saturation. Inspector and test-unit conversions include archived behavior. Preserved 89 stock bindings and 150 old RGBA comparisons. Final scoped Node 118/118, browser 14 identical decoded PNG pairs. No new native full-stack approvals. Remote and full release gates remain open.

## CAP183 · QA_PENDING

[Scoped results](../../qa/v101/capture183.md). Real web/offline downloads matched in 14 pairs. 44 consumer slots and protected graphs preserve saved RGBA, including the 89 stock bindings checked for membership and identity. Fresh pixel differences on the three small fixtures were confined to Line Halftone and Cotton Halftone. Adaptive 8 changes the CAP182 portrait palette on its original 432×576 input. No change to Risograph. Fine-screen tone, default Grid Split placement and remaining Dither boundary cases need review.

## CAP184 · QA_PENDING

[Measured backend coverage](../../qa/v101/capture184.md). Opt-in auto selects WebGL2, WASM, then JS. M3 Max Chrome Worker matched all 144 preset graphs on the measured fixture. 158 GPU, 479 WASM and 142 JS operator calls. Frozen CAP183 reopen comparison passed 145 cases. Verified 89 texture bindings, context loss recovery and 10 paired web/offline PNG downloads on the final build. CI 90 Dither dispatch reproduced and corrected locally. Hosted candidate and full release gate pending. JS remains default.

## CAP185 · Local default · Hosted CI pending

[Backend and integration proof](../../qa/v101/capture185.md). Auto is the web/offline default. The Chrome Worker cohort had 161 WebGL2 and 599 WASM calls, 17 WASM layout plus Canvas calls, and two Text calls on Canvas. Unknown revisions and unsupported inputs can still reach JS. 10 Rust tests, 392 Node tests and local workflow checks passed. The production source and artifacts stayed fixed across the resumed batches. The legacy draft test changed after the two holdouts. CI 91 failed on the prior commit. Hosted candidate pending.

## CAP186 · Rust sessions and device-aware WebGL2

[Report](../../qa/v101/capture186.md) · [Evidence](../../qa/v101/ledger186.json). Local workflow completed with one correction to transparent Threshold and zero golden edits. CAP185 digests matched on 145 reopened graphs, 144 browser graphs and 89 textures. The M3 Max used 168 WebGL2 calls and 592 WASM calls, plus 19 browser draws in the measured Worker cohort. Four large web/offline download pairs matched at 3840×2160 and 6000×4000. JS orchestration and compatibility paths remain. Hosted CI #94 succeeded at `28828d1` before hardening.

## Engineering Hardening · 30/12/2026 · Local verified

[Report](../../qa/v101/hardening.md) · [Measurements](../../qa/v101/hardening.json). Full local workflow and release comparisons completed in one pass. Rust 11, Node 394, 32 serial QA stages, 905 responsive stable controls. Exact CAP186 on the 145/144/89 cohorts and 16 export pairs. Offline HTML SHA-256 `1e93084916232e65093c9aa29452abf1a9926882209e2b8953b921cc661fca07`. Await hosted CI after authorized push. No other physical devices measured.
