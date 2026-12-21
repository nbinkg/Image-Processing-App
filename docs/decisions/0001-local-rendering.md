# Render cục bộ

Chọn Worker CPU và RGBA8 để preview, JSON và export dùng chung graph. So với shader GPU, hướng này đơn giản hóa kiểm so sánh byte trên cùng máy và không cần WebGL. Đổi lại, graph 4K nhiều blur có độ trễ và tiêu thụ RAM cao. Worker bị chấm dứt khi hủy xuất. Chính sách dữ liệu nằm ở [kiến trúc](../engineering/ARCHITECTURE.md). Kiểm qua [benchmark](../../qa/bench.json). Xem lại nếu cần tương tác 4K thời gian thực.
