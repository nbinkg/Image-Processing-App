# Raster · Phím tắt

Bảng lấy từ registry. Cột Ctrl là cách gán của Raster, chưa kiểm trên Windows. Cmd trên Chrome macOS được kiểm bằng Playwright. Các phím riêng Raster có dấu Raster hoặc được ghi dưới bảng.

|Ngữ cảnh|Lệnh|macOS|Ctrl (chưa kiểm Windows)|
|---|---|---|---|
|Editor|Export PNG / JPEG|⌘S|Ctrl+S|
|Editor|Save project · current image and scans only|⌘⇧S|Ctrl+Shift+S|
|Editor|Undo|⌘Z|Ctrl+Z|
|Editor|Redo|⌘⇧Z|Ctrl+Shift+Z|
|Canvas|Paste image|⌘V|Ctrl+V|
|Canvas|Hold to compare · Raster|Space|Space|
|Canvas|Zoom in|⌘+|Ctrl++|
|Canvas|Zoom out|⌘-|Ctrl+-|
|Canvas|Actual pixels|⌘0|Ctrl+0|
|Canvas|Fit to window|⇧1|Shift+1|
|Layer|Show / hide|H|H|
|Layer|Duplicate|⌘D|Ctrl+D|
|Layer|Delete|⌫|Delete|
|Layer|Move down|⌘[|Ctrl+[|
|Layer|Move up|⌘]|Ctrl+]|
|Layer|Move to bottom|⌘⇧[|Ctrl+Shift+[|
|Layer|Move to top|⌘⇧]|Ctrl+Shift+]|
|Layers|Focus / select|Tab → Enter|Tab → Enter|
|Menu|Dismiss / return focus|Esc|Esc|
|Crop|Apply crop|Enter|Enter|
|Crop|Cancel crop|Esc|Esc|
|Crop|Lock ratio|Shift + drag|Shift + drag|
|Crop|Resize from center|⌥ + drag|Alt + drag|
|Batch|Stop after current image|Esc|Esc|
|Editor|Help · Phím tắt · Raster|?|?|

Chrome macOS · Đã thử tổ hợp ⌘ với PNG/JPEG, lưu project, di chuyển trong nhóm và undo, zoom, H, Delete, Esc, Shift và Alt khi kéo crop. Paste dùng ClipboardEvent với tệp PNG mô phỏng, chưa thử clipboard hệ điều hành. isComposing và phím lặp được mô phỏng, chưa thử bộ gõ thật.

Save project ⇧⌘S, Space Compare và ? thuộc Raster. Mod+S mở Export, chọn PNG hoặc JPEG rồi xác nhận. Esc trong batch hoàn tất ảnh hiện hành và giữ ZIP. Esc trong menu trả focus cho nút ⋮ theo UID. Khi nhập chữ, IME và modal, trình soạn thảo giữ bàn phím. Chỉ dán ảnh khi clipboard có tệp ảnh. [Changelog](https://effect.app/changelog) ghi Mod+Alt+L/O cho URL và ảnh ngẫu nhiên. Offline không tải nguồn mạng.