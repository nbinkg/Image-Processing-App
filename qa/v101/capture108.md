# CAP108 · Thu PNG đối chứng Paper Scan White

Đã chạy trên macOS với Google Chrome 159.0.8154.113, tài khoản Free, checkout `8fffb947`. Chạy từ root với dependencies hiện tại của Raster. Runner sử dụng Playwright để thao tác UI Chrome QA riêng. Đăng nhập trực tiếp trong Chrome thường. Không lưu thông tin đăng nhập vào manifest.

> Từ [CAP109](capture109.md), dùng `compare white-pilot` để đối chiếu với engine hiện tại. Báo cáo CAP108 dưới đây giữ nguyên baseline.

## Xem hoặc kiểm lại pilot

Mở `.private/capture/white-pilot/index.html` hoặc chạy lệnh dưới đây để kiểm lại offline.

```sh
node scripts/capture/run.js check white-pilot
node --test tests/capture108.test.js
```

`check` kiểm SHA input và plan, readback, lần yêu cầu export, SHA PNG và RGBA, render lại graph trong thư mục comparisons riêng theo engine, kiểm file local cùng khóa và tính lại điểm bằng `scripts/measure.js`. Nếu thiếu ca, lệnh trả mã 2. Giữ nguyên file khi graph, input hay ảnh đã lưu không khớp. Ảnh và profile chỉ nằm trong `.private/capture/`, không có trong checkout sạch.

## Thu bộ mới

1. Nếu chưa đăng nhập hoặc phiên hết hạn, chạy `node scripts/capture/run.js login`. Đăng nhập trong cửa sổ QA, sau đó thoát riêng phiên Chrome đó bằng ⌘Q. Không đăng nhập qua cửa sổ do runner đang điều khiển.
2. Với profile đã cấu hình, dùng `node scripts/capture/run.js start`. Lần đầu chỉ khi được phép tự lưu, dùng `node scripts/capture/run.js start --allow-autosave` khi Chrome QA đã đóng. Lệnh chỉ trỏ download của profile QA về `.private/capture/downloads`. Runner dừng nếu Chrome đang yêu cầu hỏi vị trí lưu.
3. Chờ Chrome mở, chạy hai lệnh dưới đây với cùng ID mới. Không tải file khác hoặc chỉnh tab trong lúc chạy. Kết thúc thì thoát Chrome QA.

```sh
node scripts/capture/run.js run white-repeat-01
node scripts/capture/run.js check white-repeat-01
```

Có thể dùng `prepare ID` để dựng trước dữ liệu Raster offline hoặc `base ID` để chỉ lấy Base. `run ID` bỏ qua ca đã hoàn tất. Chạy một tiến trình tại một thời điểm. Nếu tiến trình bị ngắt, chỉ dọn `runner.lock` sau khi kiểm tra PID đã thoát. Giữ file gốc trong downloads, bản đặt tên theo case và SHA trong thư mục ID.

Runner ghi checkpoint trước click. Một ca chỉ hoàn thành khi có đúng một PNG mới, tên phù hợp, dung lượng và thời gian sửa ổn định, giải mã hợp lệ, đúng cỡ và trạng thái panel. Chỉ đóng lời mời “Export full size” đã nhận diện, không xác nhận hộp thoại hệ thống. Nếu gặp Save, quyền tải, giới hạn Free hoặc hết 23 giây không có file, kiểm tra tab, downloads và manifest. Timeout không xác định được chính xác nguyên nhân. Khi có lần Export chưa giải quyết, `BLOCKED_RECONCILE` ngăn click lặp. Đối soát thủ công trước khi quyết định thu lại với ID khác.

Phần dùng lại gồm phiên Chrome, khóa chạy, theo dõi download, lưu và đối chiếu. `paper.js` định nghĩa chart, plan và graph. `ui.js` xác nhận panel tiếng Anh, layer và readback. Pilot này chỉ hỗ trợ chart 512 và panel Paper scan đã đo. Với operator khác cần adapter và kiểm tra riêng. Tên file, selector, ngôn ngữ hay bố cục trang thay đổi có thể làm runner dừng.

## Bằng chứng local

Input tự tạo `raster-chart-512.png`, SHA-256 `38fe3be19912effa0a69afa824887ea55d61cab141944a98693dbb6e3e629dd7`, opaque, crop toàn ảnh. Bốn file Free thực nhận 512×512. Vùng khác trên Base ở [154,468,358,481) với ngưỡng chênh đỏ >1. Giữ watermark, loại 96 hàng dưới cho cả bốn ca. MAE RGB trên 212.992 pixel y < 416, đơn vị 0–255.

| Ca | Contrast | Brightness | v1 lịch sử | v2 Echo | v3 thử nghiệm | v3 vùng cạnh |
|---|---:|---:|---:|---:|---:|---:|
| A Base | — | — | 0 so với input | — | — | 0 |
| B | 1 | 0,09 | 16,158 | 17,398 | 2,970 | 5,671 |
| C | 1 | 0,30 | 15,443 | 25,344 | 2,733 | 4,877 |
| D | 3 | 0,09 | 15,965 | 7,727 | 1,463 | 4,741 |

A đạt ROI_EXACT. B–D là APPEARANCE_ONLY. UI đọc được 1 layer bật, không mask, Normal 100%, textureMode 0, opacity 0,77, texScale 1, distortion 1 và “distorion scale” 500. Mode số 0 trùng field 2 của Echo `s44774d1ca4ec` trong fields.csv. White là tên bên Raster. UI chưa xác nhận tên mode, seed, frame và danh tính texture. Vùng cạnh y 304–415 còn lệch nhiều hơn ramp, đặc biệt ở D (ramp 0,007). Chưa tách riêng distortion vì cả ba ca đều ở 1.

Trong pilot đã kiểm lại A do watermark nhạt và xử lý hộp nâng cấp ở B trên tab đang chờ. Không click Export lại. C và D chạy nối tiếp tự động. Cả bốn PNG tự lưu, không phải bấm Save. Chưa thử lại một lượt hoàn toàn tự động từ A đến D sau khi cập nhật runner. Đã kiểm resume offline, 14 ảnh trong báo cáo và 178 unit local. Giữ nguyên engine và mọi revision đang dùng.
