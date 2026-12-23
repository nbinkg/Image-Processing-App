# Bàn giao cục bộ

Bắt đầu tại [trạng thái](../engineering/IMPLEMENTATION_STATUS.md) và [hướng dẫn](../../README.md). Người dùng có thể mở Raster.html độc lập hoặc chạy Vite loopback. Dùng Open để nạp project mẫu. Đối chiếu từng ID tại [bảng QA](../../qa/v2/index.html).

Engine và preset đã khóa trước holdout. Đọc [QA](../../qa/v2/README.md) trước khi thay đổi. Nếu đổi renderer, dùng version mới, giữ QA v1 và chọn ảnh holdout mới. Muốn kết luận parity, cần Nam cung cấp log và ảnh native đúng snapshot. Không cần các bằng chứng này để sử dụng app.

Không có thay đổi production, Git remote hay deployment. Không phân phối gói handoff, thư mục .private hoặc dữ liệu QA riêng. Bản đóng gói người dùng là Raster.html. Có thể khôi phục phiên bằng file project tải xuống.

## Engine · audit local 104
Baseline `cb9581f`. Chỉ kiểm local, giữ giao diện và graph đã lưu. Bằng chứng cục bộ trong `.private/r104/`. Phân biệt phép thử của Raster với đối chứng có cùng trạng thái từ hãng.
- 1 · VERIFIED 160 lượt Scatter Range, 60 cache hit, 80 dùng worker xuất riêng, 320 PNG không lệch. Đã đổi seed và thay sprite cùng khóa. Lỗi cũ chưa rõ nguyên nhân, giữ nguyên engine. Xem scatter.json.
- 2 · VERIFIED 9 ca semantic. Dither Custom chưa bung màu nay dùng cùng bảng RGB8 khi chọn OKLab (v3), Layer Mix bitmap xoay 90° dùng lượng giác chính xác (v2). Graph cũ giữ pixel. Diff 544/8192 và 258/1089, alpha 0. Xem semantic.json.
- 3 · VERIFIED glass.json, 792 PNG trên 12 Stone × 2 cỡ. Facets=2 làm vùng dịch Crystal và Kaleidoscope co còn 79 pixel trên lưới 129². BLOCKED_REFERENCE cho hình học hãng, không chỉnh hệ số.
- 4 · VERIFIED 52 ca PRISM gồm solo, prefix, full, thử tách lớp. Faded Copy MAE RGB 27,7281, SSIM Y 0,47194 ngoài watermark, APPEARANCE_ONLY. Chưa có PNG native cùng trạng thái. Giữ factory.
- 5 · VERIFIED Chrome M3 Max. Đã giữ RGBA 200 ca bổ sung, 75 cặp benchmark và 10 cặp Motion Blur 4K. Cold p50/p95 của Motion Blur 4K loạt 10 cặp giảm 5872/6123 → 3278/4029 ms. Bảng đo timings.md trong .private/r104.
- 6 · VERIFIED `73269d2` local. 156 unit, browser E2E và offline, 666 graph baseline, 663 cặp worker/PNG, 221 ID trên chart và holdout. 62 ca preset giữ nguyên RGBA, 160 lượt Scatter cuối không lệch. Chỉ Dark/Light thay đổi trong 894 field so với bằng chứng cũ. 328 option giữ nguyên. Xem [kết quả và giới hạn](../../DOTAudit/2312/Raster-104-engine.md). Không có native cùng state cho ba preset hay 12 Stone.
