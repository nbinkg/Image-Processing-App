# Raster Still · Trạng thái đã kiểm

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
