---
doc_type: feature-packet
feature_id: still
title: Raster Still
status: verification
owner: Codex
created: 2026-12-21
updated: 2026-12-30
---
# Still · Editable render
## Outcome and authority
[Brief](../../../product/PRODUCT_BRIEF.md) theo yêu cầu build cục bộ. [Research](../../../research/RESEARCH.md) giới hạn mọi kết luận parity.
## Scope, states and input
[Flow](../../../design/FLOW_AND_SCREEN_SPEC.md) và [design](../../../design/DESIGN_SYSTEM.md). Không có UI cũ hoặc control tùy biến bắt buộc. Soi mask và ảnh 1:1, dùng số thay cho kéo. Hủy job cũ khi thay đổi. Mục tiêu 512² phản hồi trong 500 ms sau ngừng kéo với hai preset ưu tiên.
## Data
[Architecture](../../../engineering/ARCHITECTURE.md). Chỉ app, scripts, tests, samples, qa, docs và cấu hình local. Đồng bộ handoff theo yêu cầu bảo trì. Không có dependency production từ xa.
## Execution gates and acceptance
|Gate|Proof|State at admission|
|---|---|---|
|P0|Chart, bốn module tới PNG, đo spacing, coverage, UV, stroke, ramp|active|
|P1|P0 rồi graph và UI, import → edit → đổi nguồn → undo → save → reload → export, mask, order, bypass, alpha, batch lỗi riêng|gated by P0|
|P2|219 ID, chart đã khóa trước poster, test trình duyệt và build không lọt QA|gated by P1|
## Checks
npm test, npm run build, npm run e2e, npm run qa. Kiểm thủ công ngoại hình ở full size. Không phát hành.
## Agent result
Xem [trạng thái](../../../engineering/IMPLEMENTATION_STATUS.md) sau kiểm chứng.
### Kết quả 21/12/2026
P0 qua bốn module tới PNG và các phép đo cơ chế. P1 đã qua hai phiên Chrome gồm bản tải từ ổ đĩa ở trạng thái offline. P2 đã kiểm kê 219 ID và 438 PNG theo [báo cáo](../../../../qa/README.md). Trạng thái verification. Phần đối chiếu hãng còn thiếu các tệp nêu trong [ghi chú](../../../research/RESEARCH.md). Chưa phát hành. Đo 8 lần đổi Stroke ở 512², [thời gian hiển thị ước lượng](../../../../qa/latency.json) dưới 500 ms. Giao diện độc lập, CSS responsive và control HTML có thao tác số hoặc phím. Không hỗ trợ motion, tài nguyên hãng hay xử lý ngoài máy.

### Bảo trì 22/12/2026 · Raster 2

Phạm vi được yêu cầu trực tiếp trên code hiện có. Giữ visual, stack ảnh tĩnh và tệp v1. P0 tách Media, Layers, Inspector, crop riêng từng ảnh, mask có hàng và chỉnh trực tiếp, lưu preset và export. P1 mở rộng control và hành vi, đo Shift và Abstract Comics trên chart giữa chặng. P2 rà từng ID, giữ báo cáo v1, đối chiếu preview Worker với PNG và kiểm artwork mới sau khóa. Chạy lại các lệnh ở Checks và npm run offline. Không thay đổi file nghiên cứu, không motion hoặc phát hành.

### Kết quả bảo trì 22/12

- P0 qua Chrome 1440×900 và 390×844, cả Vite và offline. Kiểm A+B+C, đổi lại nguồn, trial và commit, mắt, duplicate, reorder, undo theo ID, mask đỏ, crop apply/cancel, local update, mở lại nguồn và scan, ZIP riêng theo selection và hủy có giữ kết quả.
- P1 ghi [checkpoint](../../../../qa/v2/checkpoint.json) trước khi mở rộng các nhóm khác. [PNG tải xuống](../../../../qa/v2/downloads.json) giữ nguyên ROI loại trừ của manifest. Ảnh đối chiếu chỉ kiểm ngoại hình, thiếu thời điểm, seed và thông số. Đã thêm control và thuật toán ở nhiều nhóm. Chưa khẳng định đủ panel gốc.
- P2 giữ [khóa ban đầu](../../../../qa/v2/initial-lock.json), tách menu Scan bị lặp, không thay đổi thuật toán sau khi mở poster. [Bản khóa kiểm lại](../../../../qa/v2/lock.json) qua npm test (19), npm run build, npm run e2e, npm run offline, npm run editor, node tests/editor.js --offline, npm run qa, node scripts/bench.js và kiểm build lại không cần QA. Hai ảnh gốc không vào app. Kết quả [theo ID](../../../../qa/v2/index.html), [hạn chế và phép đo](../../../../qa/v2/README.md). Trạng thái verification. Chưa phát hành.

[Kiểm bổ sung HTML offline](../../../../qa/v2/catalog.json) bằng node tests/catalog.js. Đọc Blob của 218 project và PNG ở nút tải do chạy hàng trăm lượt liên tiếp bị timeout sự kiện trình duyệt. Frame Drop disabled. Node tests/artwork.js kiểm thêm [sáu file tải thật](../../../../qa/v2/artwork.log) trên OFFSET và ORBITAL, cả hai sample JSON v2. [Bảng bốn cột](../../../../qa/v2/matrix.csv).

### Bảo trì 03 · 22/12/2026 · verification

Yêu cầu trực tiếp từ e36fae0 trên Raster ảnh tĩnh. Giữ nhận diện và khả năng đọc file cũ. Chỉnh engine, recipe, crop từng nguồn, khôi phục media, kiểm ngân sách lưu/mở, bảo vệ bản gốc khi chuyển v3, phím tắt và Help. Chưa phát hành.

- [Bản sạch](../../../../qa/v3/clean.log) qua npm ci, npm test 28/28, npm run build, cmp HTML với workspace, npm run e2e, npm run offline và node tests/editor.js --offline có và không có --keys. Không kèm bộ riêng.
- [Editor](../../../../qa/v3/editor.log), [QA đầy đủ](../../../../qa/v3/qa.log), [catalog offline](../../../../qa/v3/catalog.json), [artwork và sample](../../../../qa/v3/artwork.log) đã chạy. 219 cặp project và PNG qua Chrome, Frame Drop khóa ở Add. 660 ca worker PNG giải mã cùng RGBA. Kéo 4K xuất ngay trùng bản hoàn thiện ở ca đã thử. P95 ảnh nháp còn 322,8 ms.
- [Ma trận](../../../../qa/v3/index.html) tách UX, Control, Recipe, Output. 77 panel Add/Reset, 142 thứ tự Explore và 1 footer chưa mở được. 129 nhóm trùng thêm trạng thái con và blend/opacity ngoài. Chưa xác minh hết setting, mode, mask và asset. Hai PNG hãng chỉ đo ngoại hình, 0 PNG xác nhận cùng trạng thái. [Bằng chứng, sai khác và capture cần thêm](../../../../qa/v3/README.md). Chưa kiểm Windows thật.

Kiểm bổ sung [node tests/reset.js](../../../../qa/v3/reset.json) trên logo ORBITAL. 76/76 effect cho đổi canvas với một control và Reset trả lại giá trị cùng hash. Khi stack trống, lần đọc canvas đầu lệch 53 giá trị RGB bán trong suốt tối đa 1/255, alpha giữ nguyên. PNG tải ngay khớp RGBA nguồn.

### Bảo trì 0.4 từ 6dad42a · 22/12/2026 · verification

Yêu cầu trực tiếp về alpha, blend, blur, mask, màu, in, biến dạng, recipe và editor offline. Đã giữ skin, chỉ ảnh tĩnh. Graph 4 mở file cũ thành bản sao, chưa đảm bảo giữ hình. Đã kiểm npm ci, 50 test, build tái lập HTML, e2e, offline, editor, phím, flows và npm run qa trên bản sao sạch. Kiểm riêng toàn catalog, 76 Add/Reset, 4K, batch 20, 100 Replace và 50 Undo/Redo. [Số liệu và giới hạn](../../../../qa/v4/README.md).

220 ID × 3 nguồn qua so Worker và PNG. Đã tải 219 project và 219 PNG qua HTML, Frame Drop chỉ bypass. TIDAL sau khóa có 12/12 canvas Chrome trùng PNG tải. Receipt lệch Node 72 pixel. Hai PNG cũ chỉ đo ngoại hình. Chưa có ảnh hãng cùng trạng thái. [Tra theo ID](../../../../qa/v4/runs/qa4-6dad42a-01/index.html). Chưa deploy.

## Raster 0.5 · 22/12/2026 · kiểm chứng local

Phạm vi bảo trì được yêu cầu trên 13cbc1e, graph 5, còn mở v1–v4 qua bản sao. Không đổi skin, không video, không deploy. [Bàn giao](../../../../qa/v5/README.md) và [matrix](../../../../qa/v5/runs/qa5-13cbc1e-01/index.html) tách quan sát và quyết định độc lập.

Trong clone có áp diff và không có QA riêng, npm ci, test, build, e2e, offline, editor, phím tắt, flows và qa chạy thành công. [CI local](../../../../qa/v5/logs/ci05.log) và [bổ sung 66/66](../../../../qa/v5/logs/supp05.log). 842 descriptor trên 135 trạng thái panel. 1.622 ca biên trong Chrome. 219 lượt tải project và PNG, 660 so sánh Worker, ARC và TIDAL mỗi ảnh 12/12 canvas trùng PNG Chrome. Giữ hạn chế Receipt Node, vân giấy và vật liệu thay thế. Hai PNG hãng thiếu state, không xác nhận parity. Xem phần capture trong báo cáo.

## Raster 0.6 · 22/12/2026 · kiểm chứng local

Bảo trì trong phạm vi người dùng giao trên 7966d31. Giữ editor ảnh tĩnh, nhận diện, HTML offline và cơ chế bản sao cho v1–v5. Không thêm video, không deploy. [Báo cáo, giới hạn và cách tái lập](../../../../qa/v6/README.md) và [bảng 220 ID](../../../../qa/v6/runs/qa6-7966d31-01/index.html).

- [Clone độc lập](../../../../qa/v6/logs/release.log) qua npm ci, test 81/81, build, cmp HTML và npm run qa:full. [Kiểm cuối](../../../../qa/v6/logs/final.log) qua phím, e2e, offline, PNG, JPEG, asset và state. [Smoke](../../../../qa/v6/logs/smoke.log) có npm run qa. Không dùng gói riêng để build.
- Kiểm 219 cặp project và PNG, 660 lượt Worker, 76 Add/Reset, 846 field giao diện, 267 lượt đổi mode và 27 tổ hợp panel × viewport. Bốn field chỉ preview không xuất. Có 56 khác biệt Node trong lượt field và 22 trong lượt mode. KITE và TIDAL mỗi ảnh 13/13 canvas full trùng PNG Chrome, Receipt khác Node.
- [Kéo 4K](../../../../qa/v6/clean/drag.json) PNG xuất ngay trùng full. [Batch](../../../../qa/v6/runs/qa6-7966d31-01/multipart.json) 20 ảnh, 4 phần kiểm hash theo thứ tự. [Migration](../../../../qa/v6/runs/qa6-7966d31-01/migration-4.png) vẫn có khác biệt. Hai reference cũ APPEARANCE_ONLY. Cần snapshot, cặp PNG lặp và prefix đúng state. Không xác nhận parity.

## Raster 0.7 · 22/12/2026

Bảo trì cục bộ trên 05a2c4b theo yêu cầu người dùng. [Báo cáo](../../../../qa/v7/README.md) tách graph, panel, output và giới hạn. Giữ skin và standalone. Slot/renderer v7, film và vật liệu Raster tự tạo. [Clone sạch](../../../../qa/v7/logs/release.log) đã qua npm ci, 97 test, build, Chrome online cục bộ và offline, phím và qa:full. [Kiểm cuối](../../../../qa/v7/logs/final.log) xác nhận build trùng, NIGHT, scan và review.

[Matrix](../../../../qa/v7/runs/qa7-05a2c4b-02/index.html) có 220 ID. 219 tải PNG và project, Frame Drop bypass. Sáu lượt kéo Shift 4K qua ngưỡng rig và khớp PNG full. Teal giữ bốn hash. Red Lights từ v6 đổi 1.682 pixel trên Orbital. Hai chart lịch sử chỉ APPEARANCE_ONLY. Chưa có PNG hãng đúng state, CI từ xa hoặc kiểm duyệt stock thật. Không deploy.


### 0.8 · Kiểm chứng ngày 22/12/2026

Bảo trì theo yêu cầu từ 31a17e4, giữ skin và ảnh tĩnh. [Kết quả, các trường hợp lệch và cách chạy](../../../../qa/v8/README.md). 111 test, build, E2E, offline, phím, editor và QA cơ bản qua trên bản sao không có QA riêng, HTML giống từng byte. QA tổng qua trên workspace. 143 graph v7 mở lại trùng RGBA trên Portrait7 96×128. Original Teal trùng v1 trên ba ảnh đục. So từng tầng Raster trên PRISM và LINE, 7 cặp xuất Effect.app trên PRISM. Chưa có preset xác minh đủ state hoặc prefix hãng. Cần panel và ảnh riêng từng tầng theo [ma trận](../../../../qa/v8/runs/qa8-31a17e4-04/index.html). Giữ trạng thái verification. Không phát hành.

### 0.9 · Kiểm chứng ngày 22/12/2026

Bảo trì ảnh tĩnh trên b0f54e2 theo yêu cầu người dùng. [Báo cáo](../../../../qa/v9/README.md) và [hồ sơ 220 ID](../../../../qa/v9/index.html). Sửa ánh xạ từng slot, Curves, tách mực, nền Transform, palette Dither và tỷ lệ draft giấy. Giữ các bản thử ngoài factory đang dùng. 121 test, build, E2E, offline, npm run qa, batch 20 PNG 4K, phím, relink và kiểm kéo 4K đã qua. [Bản sao sạch](../../../../qa/v9/logs/clean.log) tạo HTML trùng byte. 440 lượt mở lại graph 0.8 trên hai fixture khớp RGBA. 215/220 ID giữ nguyên trên từng ảnh chart và poster. Bảy ID so PRISM, một ROI_EXACT, ba gần hơn theo MAE RGB và ba giữ nguyên. Faded Copy còn giảm mật độ biên. Không có preset xác minh đủ state. Không deploy.

### 1.0 · Kiểm chứng ngày 23/12/2026

Bảo trì engine ảnh tĩnh trên 6c0832f. [Báo cáo](../../../../qa/v10/README.md) · [220 ID](../../../../qa/v10/index.html) · [Lượt QA](../../../../qa/v10/logs/qa-final.log). Đã chạy npm test (130/130), build sạch cùng SHA, E2E và offline, Reset 76 effect, 885 biến local, 660 so sánh worker/PNG và 440 ca mở graph cũ trên hai ảnh. Frame Drop bypass. Kiểm Delete sau blur, hủy Star Glow khi đang tính, Undo/Redo và export sau thả. Mọi phép đo và giới hạn nằm trong báo cáo. Chỉ Curves identity khớp ROI. Chưa xác minh toàn trạng thái xuất native của preset nào. Giữ trạng thái verification.

### Raster 1.01 · Kiểm chứng ngày 23/12/2026

Bảo trì trên 6c76480, graph 11. [Hồ sơ](../../../../qa/v101/README.md) · [221 ID](../../../../qa/v101/index.html) · [CORE](../../../../qa/v101/runs/release101-6c76480/core.json) · [NATIVE](../../../../qa/v101/prism-reference.json). Đã sửa primitive kính, RGB Shift, Riso, Dither, sampling, mapping layer, chọn UID khi Delete, timeout render và Force stop. Thêm BridglandDamnman từ fcd4d68. Giữ 142 graph Original trên hold10. 660 lần mở graph 1.0 trùng RGBA trên ba ảnh. npm test 137/137, build sạch trùng HTML, E2E, offline, qa, kiểm 663 cặp worker/PNG, 220 project và 220 PNG tải bằng Chrome. So PRISM có 1 ROI_EXACT, 2 gần hơn, 3 không đổi, 1 tệ hơn theo MAE màu. 213 ID thiếu PNG tương ứng, 1 preset sáng tạo riêng. Chưa có preset xác minh toàn bộ state native. Vẫn ở verification, không triển khai bên ngoài.

### Bảo trì sau 59e7dab · 23/12/2026 · verification

[Ca hồi quy và số đo](../../../../qa/v101/fidelity.md). Sửa Adaptive Dither, Star Glow, Bloom Soft shoulder bằng phiên bản theo layer và cấp tiến độ Crystal Prism. Bản offline chạy bốn Ball 4096² trong 42,56 giây, nhận 512 cập nhật, tải PNG trùng RGBA đầu vào xám. Qua npm test 143/143, build, e2e, offline, qa. 663 cặp worker/PNG và 666 lượt mở graph cũ trùng RGBA. Cả ba đường Teal giữ kết quả. Dither và Blue Steel trên ORBITAL có thay đổi khi Add. Dither so PNG PRISM giữ MAE 19,8471. Các ca mới chưa có đối chứng native cùng state. Không deploy.

### Kiểm chứng workflow local · 23/12/2026

Thử đọc checkpoint trong tiến trình sạch trên main tại 0c87d09. Xác nhận Git bỏ qua state, nhận biết HEAD giả lập đã cũ và kiểm lại hash bản HTML, renderer cùng sáu fixture từ bằng chứng hiện có. Không thay đổi app hoặc chạy lại bộ QA. Chưa đo token hoặc thử gián đoạn thật trong Codex.

### Bảo trì sau 0c87d09 · 23/12/2026 · verification

Chrome offline tái hiện mất click khi rê 6–8 px trong nút mắt. Đã chặn kéo hàng từ nút, kiểm UID, group/con, Undo/Redo, phản hồi trễ và ảnh cuối so với graph lưu. [Screen](../../../../tests/screen103.test.js) giới hạn phần sáng còn lại ở ngưỡng trắng cho Bloom và Halation mới. Mở file cũ, Reset, Undo, tải PNG và mở lại đã qua [kiểm tra offline](../../../../tests/reopen101.js). Đã kiểm hai trạng thái Adaptive trong panels5. Gate CORE yêu cầu đáp ứng từng A/B, kể cả MacPaint với mảng tương phản.

Chrome Effect.app trên PRISM cho preview và panel của Chromatic light streaks, Crystal Prism, Faded Copy và Receipt. Export mới cần đăng nhập. Bloom không hiện Background Gain, Halation giới hạn gain và intensity ở 1 nên ca Screen 1,5 × 4 chỉ có chứng cứ nội bộ. Hai PNG Faded Copy cũ thiếu state, thử Tile/Fill và zoom 1,4 với vật liệu thay thế làm MAE RGB vùng 107 × 130 tăng từ 27,7281 lên 27,7709 và giảm chi tiết ngang. Giữ look hiện hành. Chưa xác nhận parity.

Sau panels5, interactions6 tìm Colors khi bảng Custom đã chốt. Kiểm được 18 màu Adaptive giữ nguyên thứ tự và số lượng khi chuyển sang Custom, đổi một màu có pixel thật trong PNG, lưu/mở lại và Gamma. polish7 kiểm đổi số màu khi còn Adaptive và xóa riêng một màu Custom. Hai bài kiểm tra trực tiếp đã qua.

Đã tách Echo và Shift v6 khỏi factory trong artwork.js. Hai PNG tải thật trên ATLAS3 trùng hash RGBA của graph lưu mở bằng 0c87d09. Sáu preset mới × ba ảnh vẫn so riêng với worker hiện hành. Echo v6 khác Echo mới đúng như đường legacy.

### Engine local 104 · verification · 23/12/2026

Từ `cb9581f` đến `73269d2`. [Báo cáo và cách tái lập](../../../../DOTAudit/2312/Raster-104-engine.md). Sửa Dither Custom v3 và Layer Mix bitmap v2, giữ cách đọc layer chưa đánh dấu và Dither v2. 156 unit, E2E, offline, 666 graph cũ, 663 cặp worker/PNG và 221 ID × chart/holdout qua local QA. Đã kiểm 894 field, 328 option, có 60 và 24 khác biệt Canvas/Node như trước. Hai hash đổi ở Dark/Light đã khớp bảng màu tường minh. Giữ ba đường Teal. 200 ca và 75 cặp benchmark bổ sung giữ pixel khi tối ưu. Scatter 160 lượt trên mỗi bản chưa tái hiện mismatch. Chưa có ảnh cùng state của hãng cho 12 Stone và 3 preset. Không thay factory theo ảnh preview. Không chạy CI hoặc deploy.

### Echo · đối chứng local 24/12/2026

Từ 160fc12. [Kết quả, phạm vi và cách tái lập](../../../../qa/v101/echo105.md). Full Echo trên Pasted sau khi tải PNG 1113×1483 và thu nhỏ về 540×720 có MAE RGB 18,525 → 7,808 trong ROI ngoài watermark. Đã tách Zoom không mask, Shape, Range, Paper và Noise. Giữ Curves. 163 unit, build, browser E2E, offline và hồi quy đích trên 124 graph đã qua. Không chạy sweep catalog hoặc 4K theo yêu cầu. Chưa có đối chứng native holdout.

### Operator Consistency & Migration · 24/12/2026 · verification

Mốc 8cd6e1b. [Báo cáo](../../../../qa/v101/operators/README.md) · [77 effect](../../../../qa/v101/operators/effects.csv) · [837 slot](../../../../qa/v101/operators/slots.csv) · [Asset](../../../../qa/v101/operators/assets.json). 828 slot chuẩn khớp Add/Reset trên hai fixture, 9 ngoại lệ có lý do. Giữ graph lịch sử, 672 ca so với baseline, Echo MAE 7,8075 và ba đường Teal. Sửa 5 ID vật liệu lệch và khóa cache theo kích thước ảnh phụ. 168 unit, E2E, offline, build và local QA qua, 663 cặp worker/PNG giữ RGBA. Cả năm panel hãng yêu cầu nâng cấp để gắn ảnh ngoài. 95 slot thiếu cùng asset, chưa xác nhận native parity. Không phát hành.

### Paper White và Noise · WHITE107 · verification

Baseline b5cee1b. [Kết quả và cách tái lập](../../../../qa/v101/white107/README.md). White v3 chỉ trong graph thử nghiệm, giữ các default, Echo 7,8075 và 54 consumer còn lại. Trên holdout full → 576×720, B MAE 4,508 → 4,440 và C 70,938 → 0,304 so với v2. Đo Noise suy giảm do nội suy sau render, giữ v2. 173 unit, browser E2E, offline, build, QA 663 cặp worker/PNG, 162 ca so consumer, 672 ca lịch sử qua. Chưa nghiệm thu global hoặc suy luận parity ngoài hai mức Contrast đã đo.

### CAP108 · Paper Scan White · capture local

[Hướng dẫn và số đo](../../../../qa/v101/capture108.md). Trên 8fffb947, Chrome Free tự lưu 4 PNG thật 512×512, đã đối chiếu SHA và readback. Base ROI_EXACT. B/C/D APPEARANCE_ONLY, còn thiếu seed, frame và texture đồng nhất. Kiểm resume offline, 14 ảnh báo cáo và 178 unit qua. Không sửa app hoặc nâng revision. Bộ ảnh nằm ngoài Git.

### CAP109 · Paper White Distortion · kiểm chứng local

[Runner, kết quả và giới hạn](../../../../qa/v101/capture109.md). Từ 6987e03. Giữ nguyên 21 file CAP108, thêm đúng 2 PNG Distortion 0. Tách archive và kết quả của từng engine. White v4 thử nghiệm cải thiện phân bố phản ứng cạnh nhưng tăng MAE trên chart và holdout, không nâng mặc định. 181 unit, build, E2E, offline và QA qua. 432 so sánh graph cũ, 663 cặp worker/PNG, 12 lượt tải PNG offline qua. Không thay preset.

### CAP110 · Paper Scan · kiểm chứng chọn lọc

[Network, capture lặp và đối chiếu](../../../../qa/v101/capture110.md). Từ 9c9d1d9. Hai JPEG có tác động riêng tới preview mode 0/1. D1 512 lặp khớp PNG và RGBA. Đo thêm cặp ảnh thật và 256. White v5 thử nghiệm sửa thứ tự ghép, chưa tăng độ chính xác toàn ảnh. Không promote hoặc đổi Echo v2. 23 test, 52 so sánh graph đã lưu, build và E2E offline qua. Không quét catalog.

### CAP111 · Receipt, material và Noise

[Phân tích và cách kiểm](../../../../qa/v101/capture111.md). Linux ARM64 cùng font cho kết quả như nhau giữa 9c9d1d9 và 65f70d7, sai khác với Mac từ Text của Receipt và ASCII của Marathon. Giữ golden, thêm kiểm toàn stack với glyph kiểm soát. Paper Scan nằm trong backlog quyền material. 9 PNG Free mới, đối chiếu Noise với Echo105 và White107. V3 chỉ opt-in, chưa đủ điều kiện đổi mặc định. 188/188 unit ở Linux local và Mac, build, E2E web và offline, 10 PNG trình duyệt, 126 phép so với graph cũ, 663 so preview/PNG và 894 probe control qua. Không chạy CI từ xa.

### CAP112 · Chốt Noise sau CAP111

[Tám PNG mới và quyết định](../../../../qa/v101/capture112.md). Tại cde4ce0, v3 trong ngưỡng xám ở 5/7 ca mới. Chưa promote vì Amount cao và Floor, 36/40 layer Noise bật dùng Floor dương. Hai cỡ nguồn cùng xuất 576×720 cho residual gần trùng trên holdout. Sửa riêng slider Size và giữ miền lưu cũ. Đã kiểm 29 test chọn lọc, 5 project Size, build, web E2E, offline và benchmark một worker. Kết quả đối chứng CAP111 giữ nguyên.

### CAP113 · Noise Floor và Amount cao

[Phép đo, ảnh đối chứng riêng và giới hạn](../../../../qa/v101/capture113.md). Baseline 3ad06c1. Thêm 8 PNG Free, replay 26 reference Noise. V4 thử nghiệm dùng lại trường hạt v3, sửa transfer và clipping theo kênh. 20/21 ca trong ngưỡng xám, còn sai khác R−G ở Floor 0,30, vùng màu tại Amount 3 và ảnh thật Vintage. Chưa đổi mặc định, preset hay graph cũ. 40/40 test chọn lọc, 126/126 so graph cũ và ba look Teal, build, E2E web/offline, ba PNG v4 trong Chrome qua. Tối ưu full 189,2 → 130,3 ms trên một ảnh 1536×2048, giữ RGBA trong các phép thử.

### CAP114 · Noise v4 mặc định

[Đối chứng và kết quả](../../../../qa/v101/capture114.md). Bật v4 qua registry cho Add, Reset và 41 slot thuộc 38 preset. Echo giữ v2. 9 PNG Free mới gồm 6 ảnh chân dung và 3 chart. Size 3 vẫn hơi nhẹ hơn mẫu. Đã kiểm 45 test, web và offline, PNG tải thật, 126 phép so graph cũ, 112 kết quả replay CAP113. Benchmark một worker 1536×2048, trung vị draft 17,0 ms và full 213,9 ms. Giữ spatial kernel, graph cũ và ba Teal. Không xác nhận parity từng preset.

### CAP115 · Shared Dither v4

[Đo và giới hạn](../../../../qa/v101/capture115.md). Registry v4 cho Add, Reset và 17 slot mới. Đã xác nhận 26 PNG Free solo, 11 ROI_EXACT, 43 test chọn lọc, 25 lượt PNG offline, 60/60 replay giữ RGBA cũ. Adaptive còn khác màu và pha, full p50 tăng 15,4 ms. Noise v4 giữ nguyên, backlog Size lớn và CPU full.

### CAP116 · Dither và profiler

[Đối chứng, ảnh và cách chạy](../../../../qa/v101/capture116.md). Tái dùng 26 PNG và thu 34 PNG. 23 index có mẫu, 22 có mapping. Dùng mode mới P3 và P21 cho 6 preset mới, giữ mode lịch sử trong graph cũ. 14 ROI_EXACT, 9 giảm MAE. Còn lệch Adaptive, P2, ngưỡng và alpha. Profiler đã thử Dither, 7 tổ hợp pairwise và tái dùng PNG qua manifest khác. 54 test chọn lọc, 18 PNG offline, 60/60 graph cũ trùng baseline. Không đổi Noise hay các look đã khóa.

### CAP117 · Dither và QA

[Báo cáo](../../../../qa/v101/capture117.md) · [77 ID](../../../../qa/v101/ledger117.md). Dither v5 cho Add/Reset/factory, graph v4 giữ nguyên. 60 PNG cũ và 31 mới, 23 pattern đã map, 18 khớp ROI chart chính. Adaptive 8 màu giữ extractor cũ sau hồi quy trên holdout. 18 màu còn lệch thị giác. 58 test chọn lọc, 33 PNG Chrome offline, 80 lần mở graph cũ và 80 lượt graph mới đều qua. Full Adaptive 18 p50 200,7 → 126,1 ms. Chưa xác nhận parity toàn effect.

### CAP118 · QA theo nhóm và đồng bộ palette draft

[Báo cáo](../../../../qa/v101/capture118.md) · [Ledger 77 ID](../../../../qa/v101/ledger118.csv). Dùng `npm run qa:wave -- --scope=30,76 --checks` sau build. 75 effect có khảo sát Add và một thay đổi qua UI, 63 ghép được ít nhất một field để sàng lọc. Dither và Noise dùng 125 PNG cũ, thêm 3 PNG Free Dither. Đã xác minh kích thước canvas lúc Add ảnh hưởng palette trên permute512. Draft dùng palette đúng input layer khi đủ checkpoint, 7/7 ca giữ bảng màu, còn fallback khi thiếu prefix. Không đổi thuật toán full. 310/310 buffer local và 54 graph × 4 fixture khớp CAP117. Kiểm build, browser, offline, alpha, project cũ, Echo và ba đường Teal. Kết quả này chưa chứng minh parity native.

QA local chuẩn CAP118 qua 663 cặp worker, PNG và A/B/A 221 graph. [Log](../../../../.private/cap118/qa.log). 216 unit tại thời điểm chạy suite, file wave 4/4 sau bổ sung test màu ẩn. Chạy lại từ cache 310 ca mất 12,19 s. Không publish.

### CAP119 · Color Matrix, Gradient Map và Threshold

[Report](../../../../qa/v101/capture119.md) · [38 ca](../../../../qa/v101/metrics119.csv). Đổi Add/Reset Matrix, revision 2 Gradient OKLCH và Threshold, mapping Threshold theo instance. 23 ROI exact, 15 ROI tối đa một mức/kênh. 140 lần mở graph cũ giữ RGBA. 222 unit, E2E, offline và 12 PNG UI qua. Chưa xác minh native toàn stack. Không publish.

### CAP120 · Risograph và Halftone Screen

[Report và backlog](../../../../qa/v101/capture120.md) · [đối chứng](../../../../qa/v101/metrics120.csv). 70 PNG native, 5 base exact trong ROI. V2 thử nghiệm, 13/13 ca Riso khô lệch tối đa 1 mức/kênh, chưa duyệt grain lớn, CMYK hoặc Archived. 20 preset bật, Print Stamp tắt và 4 look khóa × 4 fixture giữ RGBA baseline. Crop cold/hit, cache ảnh cặp, Ink Bleed Scan+Tile và Paper Scan draft đã sửa. 228 unit qua, build, offline, E2E và 8 PNG từ UI qua. Baseline CAP119 giữ 44/44 hash. Không publish.

### CAP121 · Paper Scan

[Report, ảnh nghiệm thu và cách tái lập](../../../../qa/v101/capture121.md). V6 opt-in dùng hai JPEG có quyền, gồm lọc đa mức và hai phép ghép riêng. 17 receipt cũ, 8 PNG mới. Tĩnh White/Black đạt trên ca đo, HOLD distortion và rollout. 31 graph × 4 fixture giữ baseline ab8fb4d. 230 unit, build, offline, E2E, 16 PNG UI và hai ca đối chiếu worker web qua. Không phát hành.

### CAP122 · Paper Scan mặc định và hạt mực Risograph

[Report và ảnh 1:1](../../../../qa/v101/capture122.md). Paper v6 cho Add, Reset và 27 factory mới. Giữ Echo, Teal Match, Original và BridglandDamnman. Riso v3 chỉ opt-in. Kiểm 32 receipt cũ, 6 PNG mới, 13 ca khô giữ RGBA, 42 graph × 4, 62 test mục tiêu và Chrome offline. Còn khác pha nhiều bản in.

### CAP123 · Revision theo instance và Risograph nhiều mực

[Báo cáo và bảng 1:1](../../../../qa/v101/capture123.md). Fresh Echo dùng Paper 6 và Noise 4, Teal Match dùng Paper 6, Film Grain Archived giữ nguyên. Risograph v4 cho Add, Reset và 12 preset. Holdout RGB MAE 27,077 → 0,077, Grainy Riso đúng prefix và mực 24,335 → 0,160. Full Grainy vẫn lệch từ Vignette và mapping mực. D có grain chưa kiểm. 69 graph × 4 giữ RGBA khi mở lại. Chrome boundaries qua 1.825 ca sau khi dùng decoder stock chung, 91 test mục tiêu, 28 PNG, offline và E2E qua. Không chạy CI từ xa.

### CAP124 · Vignette hiện hành và mapping mực

[Báo cáo, panel và ảnh 1:1](../../../../qa/v101/capture124.md). Vignette v2 cho Add, Reset và 6 instance hiện hành, giữ 3 Archived. Đọc 12 panel Risograph, áp 5 ID đã đo cho factory mới, giữ kernel v4. Grainy chart 25,765 → 0,296, ảnh thật không Vignette 8,875 → 0,077. 13 dry và 96 lượt mở lại giữ RGBA. Chrome 14 PNG, offline, dev và probe/active6 local qua kiểm tra. Chưa có dữ liệu từng dòng của 26 NODE_DIFFERENCE GitHub #30. Chưa thay Film Grain Archived hoặc Echo.

### CAP125 · Film Grain Archived Portra 800 và stock trong Node

[Báo cáo và ảnh so 1:1](../../../../qa/v101/capture125.md). Kiểm Type 14 trên bốn panel. Áp id20 v2 cho factory mới của Teal and Peach, Thermal Scan, Handheld Portra và Glass Panes. Teal toàn chart MAE 9,070 → 3,757. RMS hạt trên ảnh thật độc lập native / trước / sau 4,38 / 19,25 / 4,46 khi cố định Interval 0. Giữ 96/96 lượt mở lại theo HEAD 5841034, Teal Original và BridglandDamnman, id20 hiện hành và các stock khác. Preload stock trong bốn tiến trình Node, sửa cách đo vùng Range v2 trong QA. factory7, outcome4, night7, mechanisms, Chrome offline và 31 test mục tiêu đã qua trên Mac. Chưa kiểm GitHub Actions.

### CAP126 · Levels và thử nghiệm GPU

[Đối chứng và kiểm hồi quy](../../../../qa/v101/capture126.md). Levels v2 dùng endpoint có thứ tự và luma 1:2:1. Kiểm 26 slot, 6 PNG solo và 140 lượt mở snapshot. Sửa trace mực Riso. CPU vẫn là mặc định, pilot Teal lệch 2 giá trị trên KITE. Gaussian, Halftone, Bloom và Halation giữ nguyên. GitHub #32 chưa đọc được.

### CAP127 · Gaussian Blur v2

[Đối chứng và giới hạn](../../../../qa/v101/capture127.md). Đã dùng Gaussian v2 cho Add, Reset chủ động và 65 slot mới của 48 preset. Tám PNG solo có MAE giảm, hai ca trên cùng một ảnh thật giữ sai số tối đa một mức màu. 204 lượt mở snapshot giữ RGBA. Đã kiểm 80 test, bảy PNG offline và E2E. Sáu control 6/13 có phản ứng trên fixture đã sửa. Đã tái lập bốn preview CHANGED_REVIEW, giữ nguyên golden. GitHub #33 chưa xác minh. GPU v2 chỉ thử nghiệm, giữ Noise v4 và tách vấn đề resize của Echo.

### CAP128 · Layer Mix 75

[Đối chứng và giới hạn](../../../../qa/v101/capture128.md). Đã xác định 58/66 slot và 34 SHA. Bản QA local dùng v3 cho 6 slot thuộc 5 preset. 21 PNG native kiểm sampler và Blend If, còn sai khác ở Contour Lines và Receipt. Bản thường giữ v2 và không thêm file texture. 180 snapshot giữ RGBA, 20 PNG Chrome offline khớp canvas. Gaussian 4K 14/0 chạy được trên CPU, 50/2 chỉ tính workload và kiểm ở 128². Không mở rộng GPU.

### CAP129 · Layer Mix 75

[Đối chứng và hồi quy](../../../../qa/v101/capture129.md). Web và HTML dùng chung ba stock được phép phân phối, v4 cho sáu slot mới. 22 cặp PNG khớp RGBA. 21 PNG cũ và 4 prefix/full mới xác định Receipt 13-ui6 cải thiện, Paper Towel Print còn lệch từ Displacement. Không thay operator khác.

### CAP130 · Displacement 44

[Đối chứng và giới hạn](../../../../qa/v101/capture130.md). V2 cho một slot 9-ui4, dùng lại JPEG có SHA 519c6051. Kiểm 15 slot, 72 lượt mở project cũ và 12 cặp PNG Chrome. Chart full và ảnh thật solo đạt thị giác tại 0.36. Nét 1 px ở 1.08 còn chênh sáng cục bộ. Các slot khác giữ nguyên.

### CAP131 · Pink Paint Brush

[Đối chứng](../../../../qa/v101/capture131.md). Thử nghiệm riêng #44 v3, #65 v2, #75 v5. Không đổi mặc định. Cùng PNG theo SHA, lưu riêng cho QA. Đã kiểm 17 PNG native, 11 test, 162 snapshot và 7 cặp PNG Chrome web/offline. Pink HOLD ở cạnh sáng và màu, Paper Towel Print PASS trên ảnh thật. Fixture worker đã cấp stock cho preview và export.

### CAP132 · Bloom và Gradient Map

[Đối chứng và phạm vi nghiệm thu](../../../../qa/v101/capture132.md) · [28 consumer](../../../../qa/v101/consumers132.csv). Đã tích hợp PNG được cấp phép theo SHA cho #44/#65/#75, Bloom v4 và 12 mapping Gradient v2. Pink Paint Brush NEAR, LED hai tầng NEAR, LED full HOLD do trạng thái không ổn định. 269/269 unit, 213/213 graph cũ × fixture, 8/8 cặp PNG Chrome, build lại giống từng byte. MSX tone 7 và ba Shift theo frame chưa nghiệm thu.

### CAP133 · Bloom

[Đối chứng](../../../../qa/v101/capture133.md) · [Nam duyệt đúng ca Pink mặc định trên ảnh thật](../../../../qa/v101/ledger133.json). Không đổi sampling. Bloom v4 có thêm transfer tone 7 qua tham số tường minh, chỉ MSX ASCII mới nhận mapping đã kiểm. 16 test, 45/45 so sánh graph cũ và 8/8 PNG Chrome đạt. MSX và LED full vẫn HOLD.

### CAP134 · Crumpled Paper

[Đối chứng 1:1](../../../../qa/v101/capture134.md). #44 v3, #75 v4 và full PASS thị giác trên grid và ảnh thật tại state mặc định. Hai slot dùng cùng JPEG được cấp phép. Đã kiểm 17 test, 132 lượt graph cũ và 12 PNG Chrome. Không mở rộng nghiệm thu sang state khác.

### CAP135 · Layer Mix

[Đối chứng 1:1](../../../../qa/v101/capture135.md). Hai slot Overlay Stretch v6 và bốn slot Screen Fill v4 PASS trên chart và ảnh thật. 123/123 lượt mở graph cũ giữ nguyên RGBA. 34 PNG Chrome khớp preview và Node. Phạm vi nghiệm thu native chỉ gồm từng slot.

### CAP136 · Curves và Dither

[Đối chứng 1:1](../../../../qa/v101/capture136.md). Curves v2 chỉ đổi luma nội bộ Natural Color/Luminosity. Kiểm 5 PNG native, 5 palette có tên, 53 test, 246 lượt mở graph cũ và 30 PNG Chrome. Còn sai số cục bộ ở dải vàng. Phạm vi Dither là mapping, chưa đánh giá native toàn preset.

### CAP137 · Halftone Screen K-only

[Đối chứng 1:1](../../../../qa/v101/capture137.md). 12 PNG tái dùng, 4 mới. V3 thử nghiệm tách vân mực khỏi mép hạt và loại plate tắt khi tính giới hạn K. HOLD vì Line còn lệch độ đậm và Cotton lộ lưới sáng ở vùng tối. Không đổi default hay factory. 36 test, 81 lượt so graph và 30 cặp PNG web/offline đạt kiểm tra nội bộ. Adaptive 4 giữ nguyên swatch khi đổi Distance 2 → 0 → 2.

### CAP138 · Halftone Screen K-only ở pitch nhỏ

[Đối chứng và nghiệm thu](../../../../qa/v101/capture138.md). Xác minh sai lệch độ phủ sát hai đầu của ramp v3. Một candidate QA khắc phục lưới vùng mũ nhưng làm tối má và mềm vân áo. Cotton FAIL, Line NEAR, giữ HOLD. 16 test, 81 lượt graph, 34 cặp PNG web/offline và Sunny 8→7→8 đạt kiểm tra nội bộ. Không đổi engine phát hành.

### CAP139 · Color Grading

[Đối chứng](../../../../qa/v101/capture139.md). Bốn PNG mới. V2 Oklab thử nghiệm đưa tint về trung tính ở Global Saturation 0, nhưng Heatwave 1,1 lệch thêm. HOLD. Pivot A/B/A thay đổi preview native. Không đổi factory. Kiểm 37 test, 129 lượt hồi quy graph cũ và 13 cặp PNG web/offline.

### CAP140 · Global color wheel

[Đối chứng](../../../../qa/v101/capture140.md). Hai PNG mới, bốn tái dùng. Cặp raw hue 175° cải thiện ramp nhưng sai RGB/CMY và Fight Club. HOLD, chỉ thử trong QA. 31 test, 129 lượt hồi quy và 17 cặp PNG web/offline đạt kiểm tra nội bộ. #71 chỉ đọc preview.

### CAP141 · Renderer và Blur/Sharp

[Đối chứng](../../../../qa/v101/capture141.md). A và A+B khớp RGBA ngoài watermark. #71 v2 cho layer mới, nhánh âm Threshold 1. Chart khớp ROI, ảnh thật sai lệch tối đa 1. 120/120 lần mở graph cũ giữ ảnh, 34 test và 13 cặp PNG Chrome đạt. Chỉ Kitsch mới đổi hình trong tập kiểm.

### CAP142 · Layer Mix và Faded Copy

[Đối chứng](../../../../qa/v101/capture142.md). Hai slot Faded Copy v4 đạt trên chart và ảnh thật. Độ mềm của hai gate được lưu riêng khi có dữ liệu. Full chỉ NEAR trên preview. Hai slot phụ giữ HOLD. 195 lượt mở graph cũ và 22 cặp PNG web/offline khớp RGBA.

### CAP143 · Faded Copy

[Đối chứng](../../../../qa/v101/capture143.md). Ba PNG mới trước/sau #30 và toàn preset. PASS thị giác trên ảnh thật CAP142. Cấp đúng prefix native giảm số điểm lệch từ 1.112 còn 192. Giữ v5. 18 test, 30 lượt mở lại và 20 cặp PNG Chrome đạt kiểm tra nội bộ.

### CAP144 · VHS #28

[Đối chứng](../../../../qa/v101/capture144.md). Messy Desktop solo giữ đúng readback 2→8→2 nhưng 15 preview khác hash ở cùng playhead. HOLD, chưa thu PNG native. Bất biến Delay ở vùng xám đạt, đáp ứng vạch mảnh khác. Giữ engine. 10 test scoped, 30 lượt mở graph và 7 cặp PNG local đã kiểm.

### CAP145 · VHS xám

[Đối chứng](../../../../qa/v101/capture145.md). 15 preview chart và 5 preview ảnh thật ổn định trên hai nền ở 0:00.2. Ba PNG native cho thấy sai khác lấy mẫu khi Sharpening 0. Mô hình QA cải thiện viền nhưng tương phản chưa đạt, giữ HOLD. 12 test, 30 lượt mở graph và 8 cặp PNG web/offline đạt nội bộ.

### CAP146 · Monochrome

[Đối chứng](../../../../qa/v101/capture146.md). V2 sửa Tint khi Normalize bật. Hai chart solo ROI_EXACT, ảnh thật Photo Booth đạt thị giác. Không tự nâng graph cũ. 10 test, 40 ca mở lại consumer, 30 ca look khóa và 10 cặp PNG trình duyệt đạt.

### CAP147 · Exposure và Hue/Saturation

[Đối chứng](../../../../qa/v101/capture147.md). Exposure khớp hai Gamma trên chart. Hai ca #4 lệch màu, chờ holdout và tách mode. Sửa đồng bộ test khi mở liên tiếp project trùng tên nguồn. 12 test và 10 cặp PNG local đạt. Không thay engine.

## CAP148 · Hue/Saturation #4

[Đối chứng](../../../../qa/v101/capture148.md). Đã bật revision 2 cho ba tổ hợp Preserve/Invert có bằng chứng. Ba ROI khớp từng byte, hai ROI lệch tối đa một mức màu. Đã kiểm 8 slot, 7 graph cũ, 16 test và 12 cặp PNG web/offline. Giữ HSV cho Preserve OFF cùng Invert ON và graph lịch sử.

## CAP149 · Hue Curves và Contour Lines

[Đối chứng](../../../../qa/v101/capture149.md). #1 HOLD vì chọn đúng Model vẫn sai màu. #75 xác minh hai độ mềm nguồn và holdout. Chỉ fresh 83-ui3 dùng stock có sẵn cùng SourceLowSoftness. Đã kiểm 26 test, graph cũ và 17 cặp PNG tải thật.

## CAP150 · QA lịch sử và release

[Đối chứng](../../../../qa/v101/capture150.md). Đã khôi phục fixture CAP110 và Bloom, kiểm 17 slot stock theo SHA, phân loại tham số không có widget và khóa lại nguồn CAP149. 311/311 test, 25 lệnh workflow thành công tại local sau sửa. Còn theo dõi một phép lặp tùy chọn Luma trên Node. Chưa chạy lại GitHub.

## CAP151 · Hue Curves #1

[Đối chứng](../../../../qa/v101/capture151.md). Bản thử tách riêng giữ ramp xám và khớp thị giác hai ca Light. Torn Photo còn lệch trên cùng input native. HOLD, không đổi app. 25 test scoped đạt, 12 PNG web/offline đã giải mã.

## CAP152 · #5 và #9

[Đối chứng](../../../../qa/v101/capture152.md). Xác nhận bốn panel. Cả hai mapping thử đều FAIL thị giác trên chart. Giữ nguyên app, hai holdout chưa sử dụng. 20 test scoped đạt, kiểm 8 PNG web/offline và hồi quy 4 consumer.

## CAP153 · Color Balance

[Đối chứng](../../../../qa/v101/capture153.md). Ba ca solo khớp RGBA trong ROI. V2 áp dụng cho All khi tắt Keep Luma và Gamma ≥ 0,2. Hai factory #5 mới dùng thông số đã đo. Project cũ giữ transfer cũ. Kiểm 315 unit test, 12 PNG tải thật web/offline và 25 lệnh tích hợp local. #9 giữ HOLD.

## CAP154 · Color Temperature #9

[Đối chứng](../../../../qa/v101/capture154.md). 8156/8156 K ở Gamma 1 giữ nguyên ROI. Gamma 2,20 còn lệch trên màu bão hòa. HOLD, không đổi production. 16 test scoped đạt, 12 PNG web/offline khớp engine.

## CAP155 · Hard Mix #75

[Đối chứng và hồi quy](../../../../qa/v101/capture155.md). Hai slot mới 57-ui5 Tile ×1 và 91-ui2 Fill ×5 dùng chung flecks v4 với 11-ui3. Cả hai đạt thị giác solo trên chart và ảnh thật. Kiểm 66 slot, 41 graph, 20 PNG web/offline và 25 bước tích hợp local. Không đổi kernel hay graph cũ. Chưa chấm native toàn preset.

## CAP156 · Rust/WASM + WebGL2 opt-in

[Phạm vi và kiểm chứng](../../../../qa/v101/capture156.md). #5, #6, #3 và #7 đạt nội bộ trên các nhánh đủ điều kiện. #4 và #14 giữ JS. 65 ca tăng tốc, 101 fallback, 24 PNG thực và 27 bước tích hợp local đạt. 25 receipt cũ, không thêm native. Giữ mặc định JS và schema cũ.

## CAP157 · Color/Tone

[Bằng chứng](../../../../qa/v101/capture157.md). #2 Natural/Normal, #11 OKLCH và #14 Normalize đã vào backend thử theo nhánh. #4 v2 đi WASM, shader còn HOLD. 96 preset Worker khớp JS trên fixture, 42 PNG web/offline qua kiểm giải mã. 36 native receipt dùng lại, không nghiệm thu thêm toàn preset. 27 bước local đạt. Giữ JS mặc định.

## CAP158 · Gaussian, Blur/Sharp và Bloom

[Bằng chứng](../../../../qa/v101/capture158.md). Đã kiểm backend tùy chọn trên 74 preset liên quan và 112 preset khi gộp CAP157, 48 PNG web/offline, 27/27 bước local. Gaussian v2 và Bloom v4 dùng WASM theo nhánh. Blur/Sharp v2 có shader cho Strength −1, Threshold 1, Radius 2 trên ảnh đục. GPU Gaussian HOLD do sai 3 byte trên M3 Max. Không đổi mặc định hoặc nâng mức nghiệm thu native của preset.

## CAP159 · Displacement và Layer Mix với stock

[Đối chứng](../../../../qa/v101/capture159.md) · [Ledger](../../../../qa/v101/ledger159.json). Từ `5b7f534`, giữ JS mặc định. WASM chạy #44 XY v2/v3 ở hai stock đã kiểm. Hard Mix #75 v4 Tile ×1 và Fill ×5 có WASM và WebGL2 trong ngân sách bộ nhớ. Không đổi preset, revision hay tệp stock. GPU #44 HOLD do lệch 13 và 325 byte trên hai chart. Không mở phạm vi nghiệm thu native. Đã kiểm 42 preset bị ảnh hưởng trong 121 đồ thị Worker, 60 lượt tải PNG, 27/27 bước local và 73 PNG tham chiếu cũ. CI #65 thành công trên baseline.

## CAP160 · Noise và Dither cố định

[Đối chứng](../../../../qa/v101/capture160.md) · [Ledger](../../../../qa/v101/ledger160.json). Giữ JS mặc định. Noise v4 có WASM. Shader Noise bị loại vì sai một byte tại (131,23). Dither v5 Custom 4, Bayer 5, pitch 4, Perceptual, Invert tắt có WASM và WebGL2 theo ngân sách. Chỉ công bố palette của đoạn tăng tốc sau khi nhận kết quả. Đã kiểm 51 preset liên quan, 78 PNG tải từ web/offline, 30 ảnh khóa và 21 phép so graph revision cũ. Tái dùng 14 PNG gồm một ảnh Base, không thu mới. Hai ca Gameboy solo khớp ROI. Giữ CAP114 làm mốc thị giác Noise. [CI #66](https://github.com/nbinkg/Image-Processing-App/actions/runs/52209563767) thành công trên baseline `55ad3cc`.

Kiểm cuối từ checkout tách biệt đạt 27/27 lệnh local, 10 test Rust, 321 test Node, 894 trường CORE ổn định. Hai báo cáo active6/options6 giữ nguyên 60/24 khác biệt Node. Build xác minh 441 đầu vào, 368 file web và HTML `6258f75f`.

## CAP161 · Đối chứng màu và Layer Mix

[Đối chứng](../../../../qa/v101/capture161.md) · [Ledger](../../../../qa/v101/ledger161.json). Đạt thị giác trên chart và ảnh riêng cho Smudged Scan 61-ui1. V7 kết hợp lấy mẫu Stretch và curve RGB trên texture trước Blend If. Giữ v6 cho file đã lưu. Không đổi Tile, renderer mặc định, UI hay WASM. #0 và #1 còn lệch ở màu bão hòa. #9 dự báo đúng ảnh riêng trong phạm vi 6153/6878 K nhưng chưa có quy luật Kelvin. Giữ ba nhánh màu ở HOLD.

12 PNG cũ và 6 PNG mới. Ba fixture trên 66 graph cho thấy chỉ Smudged áp mới đổi ảnh. Kiểm 30 render đã duyệt, 8 PNG chart/ảnh web và offline của v2/v7 và 84 PNG phối hợp ba đường thực thi. Chưa nghiệm thu toàn preset.

Lượt tích hợp CAP161 hoàn tất 27 bước local, 32 tác vụ qa:full, 894 trường phản ứng. So với CAP160 có 660/663 hash worker giữ nguyên, ba ảnh khác thuộc Smudged mới. Lỗi gián đoạn Scatter #43 MinSize ở lần đầu vẫn HOLD. Replay active6 và options6 trùng báo cáo CAP160. Giữ trace lần lỗi, chưa kết luận nguyên nhân.

## CAP162 · Đối chứng chéo phiên bản

Trên HEAD `802a3b8`, [đối chứng](../../../../qa/v101/capture162.md) xác nhận Dither riêng khớp ROI khi đưa cùng ảnh vào cùng kích thước làm việc. Gameboy Camera cả stack còn 41 ô khác trên ảnh 480×640. Echo còn lệch ở Zoom trước mask và hạt sau thay đổi kích thước. Giữ nguyên các revision, backend mặc định và artifact. 20 PNG native cũ được kiểm lại, 4 mới từ Gameboy. Giữ bằng chứng Scatter #43 ở CAP161 và đúng một trace hoàn tất tại token 1444. Không tái hiện lỗi, chưa khép nguyên nhân.

Gate catalog trên ba ảnh và ba phiên bản kiểm đủ 143 preset, 142 bản Original và BridglandDamnman. 285 graph giữ RGBA, chỉ Smudged Scan fresh thay #75 theo bằng chứng CAP161. Chuỗi Edit/Undo và Save/Open được kiểm riêng. 8/8 PNG tải thật web/offline khớp, 19 test scoped qua. Không có thay đổi production để build hay chạy lại release local.

## CAP163 · Đối chứng trước migration và stock Receipt Scans

Trên baseline 6abac9c, đối chiếu HTML thật của CAP155 3fa1386 cho 286 graph và 858 lượt mở lại trên ba ảnh. Chỉ fresh Smudged Scan đổi có chủ đích từ CAP161. Nam đã duyệt Echo. Giữ độ phân giải export Gameboy. Đã xác minh 12-ui10 ở hai mức Zoom trên chart và ảnh, chuyển fresh từ Dust sang JPEG đã có và nhánh v6 giữ mềm ngưỡng trên. Kiểm 65 graph × 3 fixture, project cũ giữ RGBA, 12 PNG tải thật khớp web/offline, 327 unit và 27 lệnh tích hợp local qua sau khi phục hồi fixture CAP110, không đổi golden. [Báo cáo và giới hạn](../../../../qa/v101/capture163.md). Full Receipt Scans chưa có reference cùng state. Không phát hành.

### CAP164 · Tích hợp một stock đã xác minh

Đã đối chiếu 25-ui3 và 29-ui1/2/3 trên chart và ảnh thật. Bản mới chỉ thay các slot fresh trên. Một JPEG trong mỗi build, kiểm SHA file và bitmap. 195 lượt mở graph cũ không đổi, kiểm 18 PNG tải thật, fallback CPU giữa hai đoạn tăng tốc và 27 bước workflow local. Quyền phân phối được Nam xác nhận cho 30 nhóm SHA. Thiếu đối chứng toàn preset, 77-ui4 và 87-ui3/5 chờ frame ổn định. [Bằng chứng và cách tái lập](../../../../qa/v101/capture164.md). Không phát hành.

### CAP165 · Pencil Drawing và Pastel

Đã kiểm ba slot #75 trên chart và ảnh độc lập. Một JPEG dùng chung trong mỗi build, v4 cho 25-ui2, v6 cho 30-ui3 và 30-ui2. Giữ 195/195 lượt mở lại graph cũ. 27/27 bước local và 18/18 PNG web/offline đạt. Pencil Drawing nguyên stack vẫn ám vàng sau #58, Pastel còn thiếu asset #65. [Kết quả và giới hạn](../../../../qa/v101/capture165.md).

### CAP166 · Texture dùng chung

[Đối chứng CAP166](../../../../qa/v101/capture166.md) ghi kết quả tám slot trên chart và ảnh thật, hai ca HOLD ở ngưỡng sáng. Năm JPEG được nhúng một lần mỗi file ở mỗi bản. Kiểm 195 lượt mở graph cũ không đổi, 16 cặp PNG web/offline và 27/27 bước local sau sửa fixture CAP110/149. Chưa nghiệm thu preset nguyên stack từ các ca solo.

### CAP167 · Đối chứng 49 slot stock còn lại

[Báo cáo và ảnh 1:1](../../../../qa/v101/capture167.md) · [Kết quả từng slot](../../../../qa/v101/ledger167.json). Đã xác minh danh tính cả 49 slot. Nhận 32 slot cho preset áp mới, giữ 17 slot chưa qua kiểm. Không còn ứng viên sẵn sàng chưa thử. Thin Paper Print và Folded Paper đạt trên chart và ảnh thật. Riso Print còn NEAR, sai lệch cấu trúc đầu tiên tại Transform Archived. Bảo toàn 210 phép kiểm graph đã lưu. Đã tải và so 57 cặp PNG web/offline, kiểm chuyển graph và giải phóng cache. Đã chạy 27 bước tích hợp local, sửa ba kỳ vọng cũ và chạy lại đúng ba file (19/19), tiếp tục gate từ bước kiểm factory sau khi cập nhật ràng buộc. Chưa có CI cho patch local.

### CAP168 · Khép 17 slot texture và kiểm Riso Print

Bảo trì đúng phạm vi trên CAP167. [Kết quả và ảnh](../../../../qa/v101/capture168.md) · [Hồ sơ từng ca](../../../../qa/v101/ledger168.json). Đã xác minh độc lập 14 slot solo và nhánh co Transform Archived. Không đổi backend mặc định hay di trú graph cũ. 25 PNG dùng lại, 21 PNG mới. 73 graph × 3 fixture giữ RGBA cũ và 31 cặp tải thật khớp web/offline. Tích hợp local đã chạy hết, có một lần tiếp tục tại active6 --options. Giữ HOLD cho hai ca nét #65, Key/Matte của 75-ui1 và sai khác gián đoạn Scatter #43. Chưa chứng minh toàn preset Riso Print và Ghosts.

## CAP169 · Shared operator closure

[Đối chứng và nghiệm thu](../../../../qa/v101/capture169.md) · [Ledger](../../../../qa/v101/ledger169.json). Đã kiểm và dùng Texture Blur v5 cho Type Distress I 133-ui5 mới. 87/89 slot có bằng chứng solo, giữ HOLD Pastel và Polaroid 600. 219/219 lượt mở graph cũ giữ nguyên RGBA, 8/8 cặp PNG web/offline khớp. 10 Rust, 339 Node và đủ 27 bước local qua các lần tiếp tục trên cùng source. #9, #1 OKLab, #0 và Scatter chưa đủ bằng chứng đổi engine. Không xác nhận native toàn stack từ solo.

## CAP170 · Đối chứng sau CAP169

[Report](../../../../qa/v101/capture170.md) · [Ledger](../../../../qa/v101/ledger170.json). 7 PNG mới và 9 dùng lại. Pastel còn lệch hai vai vạch, Polaroid 600 còn lỗi tại mép trong, Shadow có bằng chứng cho bề rộng gấp đôi trên wheel đã đo, VHS khớp phản ứng midpoint native nhưng sai profile Raster. Giữ production và cả 87 slot đã duyệt. 9 test scoped, 72 lần mở graph và 8 cặp PNG tải thật qua kiểm tra. Chưa xác nhận full preset mới.

## CAP171 · Key trước curve và độ chính xác Exposure

[Đối chứng](../../../../qa/v101/capture171.md) · [Ledger](../../../../qa/v101/ledger171.json). 2 PNG mới và 7 dùng lại. Sai lệch Polaroid đã có ở D0. Thử đo độ phủ trên mẫu trước curve đưa max D0/D1 về 2/3 trên cả hai nền. Chưa có holdout độc lập mới hoặc PNG key khác nên giữ HOLD. Chuỗi −1/+1 EV Gamma 1 khớp dự đoán half-up trên 103.680 pixel, JS có 23.760 pixel lệch. 11/11 kiểm thử scoped đạt, không đổi production.

## CAP172 · Layer Mix với Matte Alpha

[Report](../../../../qa/v101/capture172.md) · [Ledger](../../../../qa/v101/ledger172.json). Fresh factory 75-ui1 dùng v9. Đã kiểm pre-Curve coverage, Despill theo màu key và viền trên hai nền bằng 10 receipt solo. 219/219 ca lưu cũ giữ nguyên. Gate local hoàn tất sau khi sửa fixture và phép so Canvas. 5/5 cặp PNG web/offline khớp. 88/89 slot, Pastel HOLD. Chưa có đối chứng nguyên preset Polaroid 600.

## CAP173 · Pastel 30-ui4

[Report](../../../../qa/v101/capture173.md) · [Ledger](../../../../qa/v101/ledger173.json). Xung rộng xác định 300 đỉnh và phép thử vạch xác minh hai vai bất đối xứng. Solo v6 đạt thị giác trên chart và ảnh độc lập, không đổi 88 slot đã duyệt. Không xác nhận native full preset. 11 scoped tests, 73 graph × 3 fixture lịch sử, gate local 27 bước với một lần chạy nối sau khi cập nhật fixture CAP165. Đã kiểm web/offline và đường CPU giữa các đoạn WASM/WebGL2.

## CAP174 · Adjust và Color

[Đối chứng](../../../../qa/v101/capture174.md) · [Ledger](../../../../qa/v101/ledger174.json) · [Hợp đồng](../../../../qa/v101/contracts174.json). V2 cho #3 ở nhánh Gamma 1 đã đo, #8, #10 và #15. Chrome offline kiểm 21 slot qua Add, Reset và 86 lần nhập từ project trống. PNG trùng với slot cô lập. 246/246 ca graph cũ giữ RGBA. Kiểm sạch 352/352, web và HTML tái lập. CORE qua sau khi thay fixture Output Mapping bằng ramp vượt dải. #10 còn NEAR ở vùng sáng. #0, #1, #9 HOLD, #12 thiếu mapping. Không có chứng nhận mới cho nguyên preset, backend hoặc GitHub CI.

## CAP175 · Thermal và Contrast · QA_PENDING

[Đối chứng](../../../../qa/v101/capture175.md) · [Ledger](../../../../qa/v101/ledger175.json). Bản local trên 2227ac2 dùng Thermal v2 ở mode 1/3/8 và Contrast v3 cho layer mới. Đã kiểm 8 slot từ Inspector, 9 cặp PNG web/offline và 57 ca lịch sử. Giữ 89 slot texture. Color Temperature chỉ có dự báo QA, chưa thay engine. Full QA chờ batch tích hợp.

## CAP176 · QA_PENDING

[Đối chứng](../../../../qa/v101/capture176.md) · [Ledger](../../../../qa/v101/ledger176.json). Đã kiểm 10 gradient Thermal, 3 palette tùy chỉnh và Temperature v2 trên 4 dự báo độc lập. 7 slot dựng lại bằng Inspector, 54 ca graph cũ và 9 cặp PNG web/offline khớp. Giữ HOLD cho Grading và Hue Curves. Còn gate tích hợp trước nghiệm thu.

## CAP177 · QA_PENDING

[Đối chứng](../../../../qa/v101/capture177.md) · [Ledger](../../../../qa/v101/ledger177.json). Đã kiểm Strength #0 sau clamp, #4 Preserve OFF + Invert ON, #5 Keep Luma ON, năm Blend #13 và Add #4/#14. 94 test đạt, 210 ca lịch sử khớp, 10 cặp PNG web/offline khớp. #1 tăng chroma ngoài gamut còn lệch. Chờ tích hợp và điều tra tải JSON dồn.

## CAP178 · QA_PENDING

[Đối chứng](../../../../qa/v101/capture178.md) · [Ledger](../../../../qa/v101/ledger178.json). #0 v4 và #1 v2 giới hạn ở các đường OKLab đã đo. Đã kiểm Add/Reset, Inspector, Undo, Save/Open, 8 cặp PNG web/offline, 120 ca graph cũ và 89 danh tính texture. Ảnh phối hợp Global + Highlight còn NEAR. Heatwave với pivot giao nhau vẫn HOLD. Cần chạy gate tích hợp sau sửa test lịch sử v6 trước nghiệm thu chính thức.

## CAP179 · QA_PENDING

[Đối chứng](../../../../qa/v101/capture179.md) · [Ledger](../../../../qa/v101/ledger179.json). Đã kiểm pivot giao nhau, phối hợp wheel và vùng, hai model Hue Curves, Amount và Softness. Inspector giữ góc chính xác và liên kết hai đầu curve đóng. 3 ca ảnh thật solo đạt thị giác, 120 ca lịch sử khớp, 89 slot texture và 9 cặp PNG web/offline đạt kiểm tra local. CAP174 đã bổ sung thao tác nhập số và chạy lại đạt 4/4. Còn chờ QA tích hợp trước nghiệm thu chính thức.

## CAP180 · QA_PENDING

[Đối chứng](../../../../qa/v101/capture180.md) · [Ledger](../../../../qa/v101/ledger180.json). RGB Shift và Perspective v2, Transform Archived v3 giới hạn ở Bilinear đã đối chứng. Đã đo 20 chart và 5 trạng thái ảnh thật, so 96 ca project cũ, kiểm 89 slot texture và 14 cặp PNG web/offline. Test lịch sử Torn Photo khôi phục HSV cũ, giữ golden. 373 test Node qua, kiểm lại 12 test và Chrome sau chỉnh Inspector. Không suy PASS toàn preset hay các revision Archived khác. Chưa chạy release gate.

## CAP181 · QA_PENDING

[Native, local and deferred checks](../../../../qa/v101/capture181.md) · [Ledger](../../../../qa/v101/ledger181.json). Verified #66 variable pupil and #35 uniform affine on opaque chart/photo, #58 dry D, #30 scoped P21 improvement and #60 Inspector. Random Grid still visibly differs. Halftone trial remains in QA. 165 historical RGBA cases, 89 texture identities, 14 PNG pairs and 160 Inspector states passed. Full integration pending. Parent CI #87 failed its combined release step.

## CAP182 · QA_PENDING

[Scoped evidence and 1:1 comparisons](../../../../qa/v101/capture182.md). Local candidate covers Adaptive count sampling, 35 measured ink IDs, K-only Round/Line and source-driven tile signals. Actual RotateZ failed on 100.8° outside panel travel. 50.4° passed PNG, readback and Undo. 192 active fields and 112 options passed in the scoped browser run. 118 final scoped tests passed. All 150 historical comparisons and 89 texture bindings retained. Ten fresh factory deltas are listed in the report. 14 web/offline pairs matched. Cotton, grain, random variation, one Adaptive split and unmeasured modes remain open. Full release QA deferred.

## CAP183 · QA_PENDING

[Comparison sheet, scope and residuals](../../../../qa/v101/capture183.md) · [State and regression records](../../../../qa/v101/ledger183.json). Grid Split now exposes Edges in Transform Source. Verified opaque square cells at zero noise. Adaptive v8 recovers the portrait split and 28 ordered palette readbacks. Fine K-only v5 improves both Line and Cotton while retaining visible differences. Default tile noise remains unresolved. Risograph retains Nam's approval, with separate positive response tests on Grain Contrast and plate D. Inspector 192 fields, 113 options, 14 actual PNG pairs, 150 historical opens and 89 texture identities verified. Official release gate pending.

## CAP184 · QA_PENDING

[Migration evidence](../../../../qa/v101/capture184.md) · [Coverage by ID](../../../../qa/v101/ledger184.json). Opt-in GPU-first routing matched 144 Worker graphs, 145 frozen reopen checks and 89 stock slots across incremental checks. The final delta rechecked 54 affected graphs on each platform. The final artifact passed 10 real web/offline PNG pairs. Of 779 observed operator calls, 142 still used JS. Full release integration remains required before changing the default.

## CAP185 · Local default · Hosted CI pending

[Local acceptance and limitations](../../../../qa/v101/capture185.md) · [Per-effect counts, timings and hashes](../../../../qa/v101/ledger185.json). Web and Raster.html now request auto. Verified 145 CAP183 reopens, 89 texture slots, 144 Chrome Worker graphs and 16 decoded web/offline export pairs. The local release checks completed in linked batches after interruption. Updated factory checks and historical draft shader fixtures preserve the original pixel gates. No golden edits. Hosted CI is pending.

## CAP186 · Adaptive execution · Local parity verified

[Renderer evidence](../../../../qa/v101/capture186.md) · [Ledger](../../../../qa/v101/ledger186.json). CAP185 exact across 145 reopen graphs, 89 isolated texture slots and 144 Worker presets. Real web/offline exports matched the reference at 4K and 6000×4000 for point and masked mixed graphs. A forced second-slab failure recovered in WASM. The local workflow passed after correcting transparent Threshold classification. Some graph orchestration, preparation, drawing and compatibility remain in JS. Second-device and hosted validation remain open.


## Engineering Hardening · 2026-12-30

[Evidence](../../../../qa/v101/hardening.md). Baseline 28828d1 and CAP186. Crop during decode, repeated 4K/24 MP media changes, history, batch ZIP and cancellation verified. One candidate per workflow with checksum validation and separate regression, unit and release gates. Fixed-source M3 Max comparisons cover 1080p, 4K and 24 MP, unavailable WebGL2, tile failure, recovery and 144 Worker presets. Existing evidence retained. No new operator, migration, fidelity or publishing work.

Final local verification passed 29 sequential commands including Rust 11/11, Node 394/394, qa:full 32/32, web/offline editor, 145 graph and 89 texture comparisons, and 16 decoded export pairs against CAP186. [Hashes and raw measurements](../../../../qa/v101/hardening.json). Hosted duration and other physical devices remain unverified. No release or merge.

## Renderer P0/P1 · 2026-12-30

Maintenance on `158a51a`. [Measured results](../../../../qa/v101/capture187.md) and [ledger](../../../../qa/v101/ledger187.json). Rust schedules folded draws and CPU boundaries. Eligible GPU edits reuse the prefix with source and descriptor checks. Worker releases both caches on a new source. No change to schema, operator defaults, palettes or golden images.

Local checks passed for 12 Rust and 394 Node tests, 32 QA stages, 145 reopened graphs, 144 Worker presets, 89 texture slots and 16 decoded web/offline download pairs. Actual hardware evidence is limited to M3 Max Chrome. The local build is pending user review.

## CAP188 · 2026-12-31

Maintenance on the uncommitted CAP187 baseline. [Measurements and reproduction](../../../../qa/v101/capture188.md) and [evidence](../../../../qa/v101/ledger188.json). Rust flattens eligible groups and compiles independent byte transforms with horizontal mask coverage. The 24 MP Gradient example went from three GL segments and one WASM composite to one GL segment. WASM Gaussian now uses rolling horizontal rows. Empty previews avoid Worker copies and large plain RGBA PNGs decode into a bounded buffer.

Verified locally on Apple M3 Max in Chrome. All 29 commands including 32 serial release tasks passed. 396 Node and 12 Rust tests passed. The 156 benchmark frames, 145 reopened graphs, 89 stock slots, 144 Worker presets and 16 web/offline PNG pairs retained their baseline RGBA. Warm edits did not improve in every case. No new generic GPU eligibility for arbitrary masks or alpha. Hosted CI and other physical GPUs remain unverified.
