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
