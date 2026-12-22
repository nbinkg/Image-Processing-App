# Runtime
Vite, JavaScript ESM, Web Worker CPU, RGBA8, fast-png và canvas. app/src làm chủ graph JSON version 1 có renderer version. Project giữ nguồn nhúng và crop chuẩn hóa, preset chứa stack, asset thủ tục và seed. Không nạp URL tùy ý. Từ chối version lạ, tải xuống tệp mới. Không dịch vụ bên ngoài. scripts và tests ở ngoài web root.

## Raster 2

Graph version 2 dùng renderer raster-2. unpack nâng v1 trong bộ nhớ, giữ giá trị tệp và điền phần mở rộng theo spec. Các uid nhận diện instance độc lập với đường dẫn hiện hành. Mỗi trạng thái undo gắn selection và tham chiếu nguồn, crop theo ảnh. JSON project lưu ảnh hiện hành và scan mà graph dùng. JSON preset chỉ lưu layers, tham chiếu scan và settings. Thư viện cá nhân lưu localStorage. Chế độ thử trên màn hình hẹp dùng cùng graph nền cho từng lựa chọn tới khi commit.

Worker dùng một graph cho preview và export. Khi kéo, bản nháp giảm cạnh dài xuống tối đa 960, co các tham số px và dùng bản sao graph. Khi kết thúc, chạy graph gốc. Export bỏ overlay và nháp. Batch dùng worker riêng theo từng tệp, lưu Blob hoàn thành rồi đóng ZIP không nén lại. Không có backend.
