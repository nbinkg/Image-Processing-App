---
doc_type: feature-packet
feature_id: still
title: Raster Still
status: verification
owner: Codex
created: 2026-12-21
updated: 2026-12-21
---
# Still · Editable render
## Outcome and authority
[Brief](../../../product/PRODUCT_BRIEF.md) theo yêu cầu build cục bộ. [Research](../../../research/RESEARCH.md) giới hạn mọi kết luận parity.
## Scope, states and input
[Flow](../../../design/FLOW_AND_SCREEN_SPEC.md) và [design](../../../design/DESIGN_SYSTEM.md). Không có UI cũ hoặc control tùy biến bắt buộc. Soi mask và ảnh 1:1, dùng số thay cho kéo. Hủy job cũ khi thay đổi. Mục tiêu 512² phản hồi trong 500 ms sau ngừng kéo với hai preset ưu tiên.
## Data
[Architecture](../../../engineering/ARCHITECTURE.md). Chỉ app, scripts, tests, samples, qa, docs và cấu hình local. Không sửa handoff. Không có dependency production từ xa.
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
