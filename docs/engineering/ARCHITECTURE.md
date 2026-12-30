# Raster Still · Kiến trúc hiện hành

## Nguồn của từng phiên bản

- `package.json` và lockfile dùng 1.0.1. Nhãn phát hành trước đây là Raster 1.01. CAP186 đánh dấu mốc kiểm thử renderer.
- [graph.js](../../app/src/graph.js) lưu graph 11, renderer `raster-11`. Revision từng operator được lưu độc lập. Mở project đi qua kiểm tra và migration của định dạng tương ứng. Không thay tham số lịch sử bằng mặc định mới. Các tệp chưa hỗ trợ bị từ chối.
- Project gồm ảnh hiện hành, crop chuẩn hóa, layer, mask và scan cần thiết. Preset chứa công thức và tham chiếu. Stock dùng SHA. Thư viện cá nhân nằm trong localStorage. History giữ tối đa 50 bước lùi trong phiên, dùng chung tham chiếu nguồn đã mã hóa.

## Đường đi của một frame

1. Vite đóng gói ES modules. [main.js](../../app/src/main.js) quản lý tương tác, tài liệu và vòng đời Worker. [io.js](../../app/src/io.js) giới hạn PNG/JPEG 64 MiB, tối đa 24 triệu pixel và 16.384 px mỗi cạnh. Tệp có profile cần trình duyệt xử lý có thể đi qua ImageBitmap và canvas sRGB.
2. [media.js](../../app/src/media.js) tuần tự hóa giải mã nguồn, gộp yêu cầu Crop và preview cùng ảnh, kiểm lại ảnh hiện hành sau khi chờ. Cache editor giữ một nguồn RGBA và thumbnail có cạnh dài tối đa 384 px khi tạo thành công. Nếu không tạo được thumbnail, khay có thể phải dùng ảnh gốc. Khi nhập nhiều tệp có thêm ảnh đầu tiên chờ chọn. Các giới hạn này không giới hạn tổng dung lượng file mã hóa, Undo, canvas, ảnh kết quả hay bộ nhớ trình duyệt.
3. Worker preview mới nhận bản sao RGBA qua transferable buffer. Main giữ bản gốc cho Before và Crop. Các edit tiếp theo dùng lại nguồn trong Worker. Khi thay nguồn, token và quyền sở hữu Worker ngăn phản hồi cũ ghi lên preview mới. New project giải phóng cache ảnh, Worker và canvas. Đóng Crop giải phóng canvas riêng.
4. [render.js](../../app/src/render.js) và [pilot.js](../../app/src/pilot.js) điều phối graph, group, cache và lựa chọn backend. Auto gộp các pass WebGL2 đủ điều kiện. Chính sách bộ nhớ có xét giới hạn thiết bị và graph. Các phép toán phù hợp dùng Rust/WASM khi GPU thiếu tài nguyên. Canvas, JS và các đường tương thích vẫn cần thiết. Xem [CAP186](../../qa/v101/capture186.md) về phạm vi và giới hạn thực đo.
5. [worker.js](../../app/src/worker.js) tách cache draft/full. Draft có thể giảm kích thước khi kéo. Preview đã ổn định và export dùng kích thước crop thật. Xuất có thể dùng kết quả full hợp lệ hoặc xử lý lại từ file. Batch dùng nguồn đã mã hóa, worker và ZIP riêng. Ảnh tải xong được giữ đến khi đóng cửa sổ xuất. Không giảm chất lượng để tiết kiệm RAM.

## Phân phối

[offline.js](../../scripts/offline.js) lấy cùng web build, nhúng Worker, WASM, ảnh và stock, kiểm hash và số lần nhúng. Mở riêng `Raster.html` không cần server. [Workflow](../../.github/workflows/still.yml) dựng một lần, lưu danh sách SHA-256, xác minh trước và sau mỗi nhóm kiểm. [Handoff](../operations/HANDOFF.md) ghi cách chạy và phạm vi nghiệm thu. Script QA và bằng chứng riêng nằm ngoài web root.
