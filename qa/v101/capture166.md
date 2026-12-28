# CAP166 · Tám lớp dùng năm texture gốc

[Ledger và SHA](ledger166.json) · [89 slot](assets166.csv) · [Raster.html](../../Raster.html) · [Baseline CI #72](https://github.com/nbinkg/Image-Processing-App/actions/runs/52278422860)

Bản local trên `4c85752372e187465535a330f09edb2972a4f7cf`. Thay nguồn procedural bằng Scan trong tám slot của năm preset áp mới. Dùng lại Displacement v3 và Layer Mix v4/v6. Không đổi kernel, mặc định backend, graph đã lưu hoặc Archived.

## Đối chứng solo ở 100%

Một phiên Chrome QA. 10 chart, 8 ảnh thật, 18 PNG native mới, 0 PNG cũ đủ điều kiện dùng lại. Dùng lại hai nguồn cố định và file gốc CAP128. Bật từng slot với Normal 100%, không mask, frame 0:00.0. A/B/A trả lại state và hash preview, ba lần đọc mỗi bước. Riêng Neon Split có mask ở Levels đã tắt. Sau khi chọn cấu hình trên chart, khóa thông số trước khi mở holdout.

Mỗi link bên dưới mở ảnh ghép local theo thứ tự **Effect.app → CAP165 → cấu hình thử**. Kích thước gốc 480×320 và 480×640, so 216 và 500 hàng đầu để loại watermark. Hai cột số là MAE RGB trước → sau theo thang 255. PASS chỉ áp dụng cho đánh giá thị giác từng slot trên hai ảnh này.

| Slot và cơ chế | SHA file | Chart | Ảnh thật | Kết luận |
|---|---|---|---|---|
| Cyanotype 17-ui3 · v4 Tile 1 Overlay 0,86 | 2cab74c8 | [84,914 → 0,061](../../.private/cap166/17-ui3-chart.png) | [73,037 → 0,053](../../.private/cap166/17-ui3-photo.png) | PASS |
| Old Painting 32-ui12 · Tile 1 Multiply 0,42 | 2cab74c8 | [34,830 → 0,937](../../.private/cap166/32-ui12-chart.png) | Chưa thu | HOLD vùng sáng |
| Bronze Vessel 122-ui11 · Fill 1 Multiply 0,42 | 2cab74c8 | [37,459 → 0,860](../../.private/cap166/122-ui11-chart.png) | Chưa thu | HOLD vùng sáng |
| Thin Paper Print 14-ui3 · v3 Fill 1 XY, Blur 2,7, Amount 1,08 | aedc8ad6 | [6,138 → 0,059](../../.private/cap166/14-ui3-chart.png) | [12,037 → 0,102](../../.private/cap166/14-ui3-photo.png) | PASS |
| Thin Paper Print 14-ui2 · v6 Fill 1 Multiply 0,61 | aedc8ad6 | [4,045 → 0,018](../../.private/cap166/14-ui2-chart.png) | [3,907 → 0,012](../../.private/cap166/14-ui2-photo.png) | PASS |
| Thin Paper Print 14-ui1 · v4 Fill 1,4 Overlay 1 | deda963b | [8,015 → 0,034](../../.private/cap166/14-ui1-chart.png) | [6,849 → 0,021](../../.private/cap166/14-ui1-photo.png) | PASS |
| Folded Paper 126-ui3 · v3 Fill 1 XY, Blur 1,6, Amount 0,18 | 6221f320 | [4,427 → 0,039](../../.private/cap166/126-ui3-chart.png) | [9,421 → 0,043](../../.private/cap166/126-ui3-photo.png) | PASS |
| Folded Paper 126-ui1 · v6 Fill 1 Hard Light 1 | 6221f320 | [14,112 → 0,025](../../.private/cap166/126-ui1-chart.png) | [14,471 → 0,019](../../.private/cap166/126-ui1-photo.png) | PASS |
| Neon Split 64-ui1 · v6 Tile 0,63 Hard Light 0,32 | 6221f320 | [3,868 → 0,00055](../../.private/cap166/64-ui1-chart.png) | [4,513 → 0,00094](../../.private/cap166/64-ui1-photo.png) | PASS |
| Riso Print 15-ui8 · v4 Fill 1,2 Screen 1 | 968ba8d0 | [4,806 → 0,037](../../.private/cap166/15-ui8-chart.png) | [5,522 → 0,060](../../.private/cap166/15-ui8-photo.png) | PASS |

### Vì sao chuyển hoặc giữ lại

- **Neon Split** từng đặt nếp gấp sai vị trí nếu dùng [nguyên dấu +90°](../../.private/cap166/64-ui1-chart-control.png) khi lấy mẫu UV. Đổi góc đọc sang −90° trong mapping đưa số pixel lệch trên 5 từ 18.566 về 0 trên chart. Sai lệch lớn nhất còn 1 trên cả hai nguồn. Không đảo góc toàn cục.
- **Thin và Folded** dùng SHA chung giữa #44 và #75 trong từng preset. Hai lớp #44 có đường cong khác nhau và độ dịch khác nhau. Từng cặp dùng chung bitmap, giữ riêng tham số. V6 dùng độ rộng vai trên cho texture của 14-ui2. Raster có một độ rộng trên mỗi dải nên chưa chứng minh hai tay nắm dưới/trên độc lập trong mọi trạng thái. 14-ui2, 14-ui1 và 126-ui1 lệch tối đa 1. Còn điểm lệch cục bộ trên biên dịch 14-ui3 (đỉnh 36 trên ảnh thật) và hạt thưa Cyanotype (114 trên 240.000 pixel lệch trên 20, đỉnh 51). Không ghi pixel-exact.
- **Old Painting và Bronze Vessel** cùng có tay nắm Source High ở (100%, 50%). Đường hiện tại bỏ qua vai cao khi High = 1. Bản thử làm vùng gần trắng tối đi thấy rõ nhưng bỏ mất texture ngay tại trắng tuyệt đối. Trên 104 pixel đầu vào trắng, Raster trả 255 trong khi trung bình kênh đỏ native là 213,16 và 219,09 tương ứng. Trên các patch xám 224–253, giảm đóng góp theo smoothstep rộng 0,25 trong phép thử offline đưa sai số từ 13,96/12,77 về 0,22/0,21. Riêng trắng 255 còn 41,84/35,91. Cần kiểm riêng endpoint và ngưỡng cắt trước khi đổi semantics. Giữ cả hai factory cũ. [Old Painting](../../.private/cap166/32-ui12-screen.json) · [Bronze Vessel](../../.private/cap166/122-ui11-screen.json).
- **Pencil Drawing** giữ HOLD. Seed #58 ẩn trong đối chứng CAP165, không đủ điều kiện ghép prefix mới với full cũ. Không lấy thêm ảnh và không quy màu lệch cho một layer. Thin/Folded cũng chưa có native full cùng state. Không thêm PASS nguyên preset.

## Asset và bộ nhớ

Nam đã xác nhận quyền phân phối. Năm JPEG mới tổng 11.432.608 byte. File gốc và RGBA decode đều được đối chiếu SHA-256. Ledger lưu origin, chiều ảnh, các điểm curve/gate, hash receipt, graph thử và bảng ảnh. PNG đối chứng giữ riêng trong `.private`.

[Worker Chrome 480×320](../../.private/cap166/lazy.json) với ba lớp Thin giải mã hai bitmap, giữ 66.629.440 byte. Lần đầu 677,7 ms, năm lần cache hit 1,1–1,5 ms, ba chỉnh Mix 187,6–193,3 ms không giải mã lại. Sang hai lớp Folded chỉ thêm một lần decode, giữ 46.402.560 byte. Graph trống trả cache về 0. Đỉnh RSS cộng các tiến trình Chrome đã lấy mẫu 1.297,4 MiB, có thể đếm trùng vùng dùng chung.

Trong 89 slot đang bật, 40 đã dùng stock (#75 32/63, #44 7/14, #65 1/12). Còn 49 chờ đối chứng hoặc tài nguyên. Số này không phải số lỗi ảnh. Riso Print 15-ui6 và 15-ui5 cùng ae33117… đã kiểm file và panel, chưa thử output. 64-ui2 còn đường cong, góc −180° và alias Paper. Pastel 30-ui4 xác nhận d0328a92… đã có. Scribble 29-ui5 đã khôi phục file 4bde089e… 1.904.358 byte. Scribble Frames 87-ui4 mới có cùng SHA lịch sử. Chưa đổi #65. Cột fit/zoom của inventory mô tả factory, phần live trong ledger giữ riêng readback kể cả Tile khác với Fill cũ.

## Kiểm hồi quy và bàn giao

- CI #72 của **baseline** hoàn tất SUCCESS trước tích hợp. Patch mới chỉ chạy local. [27/27 bước](../../.private/cap166/timing.tsv) đạt, gồm 10 Rust, 332 Node, browser, offline, [qa:full](runs/ci-cap166/core.json) và release. Bước 3 ban đầu 330/332 trong 156,20 s. Sửa cách dựng 5 slot Cotton/Fibres theo `9c9d1d9` trong CAP110 và kiểm đúng hai slot dùng SourceLowSoftness ở CAP149. Kiểm lại 5/5 rồi tiếp tục từ bước 3, không đổi golden hoặc source production đã khóa.
- [Union](../../.private/cap166/regression.json) 65 graph × 3 fixture, 195/195 lượt mở lại giữ RGBA. Fresh chỉ đổi Cyanotype, Thin Paper Print, Folded Paper, Neon Split và Riso Print. [Worker](runs/ci-cap166/workers.json) 221 ID × 3 nguồn, cả 663 phép so preview/PNG khớp và 15 delta so CAP165 đúng năm tên này. 894 trường, danh sách mất phản ứng và bất ổn đều rỗng.
- [32 PNG tải thật](../../.private/cap166/downloads.json) trên Chrome 159. Mỗi bản web/offline xuất 8 solo, 5 preset và 3 graph hỗn hợp ở 480×640. 16 cặp khớp RGBA lẫn preview, 8 solo đúng hash bản đã đối chiếu ảnh thật. Add, Reset, Undo và Save/Open qua UI. Trên graph #5 → #44 → #75 → #75 → #6, ba lớp giữa chạy CPU. Hai đầu chạy JS, WASM hoặc WebGL2 cho cùng RGBA.
- [Kiểm file](../../.private/cap166/bundle.json) đếm đúng một lần cho từng SHA trong 15 stock ở từng đầu ra. Web 56.245.555 byte. HTML 58.134.289 byte, tăng 15.247.901 byte. SHA-256 HTML `0eafc0a3ac416457f611298ec4cd93212598f2b6990bdaa394632582ba72aaa4`. Vite cảnh báo chunk lớn.
- Thời gian thực từ lúc bắt đầu ghi bằng chứng đến xong chứng từ build là 61 phút 35 giây. Preflight 125 s, nghiên cứu và thu ảnh 222 s, test hẹp 101,47 s, union 41 s. Chờ CI 1.206 s trùng thời gian tổng hợp hồ sơ. Tổng các bước tích hợp thành công 1.567,26 s, chưa tính lần bước 3 lỗi. Kiểm tải thật 61,96 s. Các log bước chạy, bản ghi timing phụ và ảnh đối chiếu nằm trong `.private/cap166`. Không cần thư mục này khi build.
