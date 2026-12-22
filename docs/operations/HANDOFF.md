# Bàn giao cục bộ

Bắt đầu tại [trạng thái](../engineering/IMPLEMENTATION_STATUS.md) và [hướng dẫn](../../README.md). Người dùng có thể mở Raster.html độc lập hoặc chạy Vite loopback. Dùng Open để nạp project mẫu. Đối chiếu từng ID tại [bảng QA](../../qa/v2/index.html).

Engine và preset đã khóa trước holdout. Đọc [QA](../../qa/v2/README.md) trước khi thay đổi. Nếu đổi renderer, dùng version mới, giữ QA v1 và chọn ảnh holdout mới. Muốn kết luận parity, cần Nam cung cấp log và ảnh native đúng snapshot. Không cần các bằng chứng này để sử dụng app.

Không có thay đổi production, Git remote hay deployment. Không phân phối gói handoff, thư mục .private hoặc dữ liệu QA riêng. Bản đóng gói người dùng là Raster.html. Có thể khôi phục phiên bằng file project tải xuống.
