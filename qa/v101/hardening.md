# Raster · Engineering Hardening

Baseline `28828d1fb9a8689849beb91fc4933e80b4162385` · [CAP186](capture186.md) · [CI #94](https://github.com/nbinkg/Image-Processing-App/actions/runs/52736098444). Kiểm cục bộ theo từng phase. Chưa phát hành.

[Số liệu và hash](hardening.json) · [Kiến trúc](../../docs/engineering/ARCHITECTURE.md) · [Chạy lại](../../docs/operations/HANDOFF.md)

## 1. Vòng đời ảnh

- Tái hiện trên HTML gốc. Bấm chọn ảnh khác và Crop trong cùng lượt sự kiện gây `Cannot read properties of undefined (reading 'width')`. Crop đọc cache khi preview chưa kịp giải mã. Cache dùng khóa yếu nhưng khay và lịch sử giữ nguồn sống. Từng thẻ trong khay tải nguyên ảnh. Canvas Crop vẫn rộng 6000 px sau đóng.
- [media.js](../../app/src/media.js) nối tiếp lượt giải mã và gộp yêu cầu cùng nguồn. Crop chỉ mở nếu nguồn còn hiện hành. Chỉ giữ một frame nguồn cho editor, ảnh nhỏ trong khay tách khỏi project và ảnh xuất. Giải phóng canvas khi đóng Crop và khi hết nguồn. Đóng hộp xuất cũng nhả các điều khiển giữ danh sách tệp cũ. Giữ 50 bước Undo.
- Bản thử giới hạn cache nhưng giải mã lại trong Worker làm trung vị chuyển 24 MP tăng từ 495 lên 782 ms. Bản chốt chuyển quyền sở hữu một bản sao RGBA khi đổi nguồn Worker, còn Crop giữ bản gốc. Không gửi lại nguồn ở mỗi lần chỉnh cùng Worker. Đường file cho batch và export độc lập vẫn hoạt động.
- [Bài thử](../../tests/mediaHardening.js) nhập 2 ảnh 3840×2160 và 2 ảnh 6000×4000, Crop từ 6000 xuống 3000, Undo/Redo/Undo, hai vòng chuyển và 5 lần chọn nhanh. Kiểm ZIP 2 ảnh sau giải mã và New Project. Baseline cần bấm Crop lần hai, bản chốt mở đúng ngay lần đầu. PNG trong ZIP trùng RGBA đầu vào.

| Chỉ số | CAP186 | Bản chốt |
|---|---:|---:|
| Bề rộng 4 thumbnail | 3840 / 6000 / 3840 / 6000 | 384 / 384 / 384 / 384 |
| Backing storage sau vòng 2, MiB | 442,37 | 283,46 |
| Sau chuỗi chọn nhanh, MiB | 382,46 | 163,63 |
| Sau New Project, MiB | 131,67 | 100,04 |
| Đỉnh tổng RSS Chrome, MiB | 3101 | 3095 |
| Chọn đến full 4K / 24 MP, trung vị ms | 246 / 495 | 252 / 501 |

Backing storage là `Runtime.getHeapUsage` của trang sau GC, gồm cả các buffer khác. Tổng RSS cộng tiến trình Chrome mỗi 200 ms có thể đếm trùng trang nhớ và bỏ sót đỉnh ngắn. Không kết luận giảm đỉnh RSS. Vẫn phụ thuộc số lượng ảnh mã hóa, graph Undo và bộ nhớ của thiết bị.

## 2. CI và đóng gói

Workflow #94 do người dùng ghi nhận 58m55s. API báo job từ 11:01:02 đến 11:59:59 UTC. Sáu lệnh flows4/5, boundaries, panels5, interactions6 và state6 đã nằm trong 32 bước của qa:full. Chúng tốn thêm 8 + 14 + 12 + 20 + 14 + 27 = 95 giây khi chạy lần hai ở #94. Giữ đầy đủ các bài đó trong qa:full.

[Workflow](../../.github/workflows/still.yml) giữ push và pull request. Build tạo WASM một lần, rồi ba runner độc lập cùng nhận bản đã khóa. Nhóm regression trả kết quả trình duyệt sớm. Nhóm unit chạy cùng lệnh Node cũ, profile6 độc lập và thử vòng đời ảnh. Nhóm release chạy tuần tự full, core và kiểm bổ sung. Job clean phụ thuộc tất cả các nhóm. Tên artifact `raster-offline-qa` chứa HTML, dist và checksum. Bằng chứng nằm riêng trong `raster-qa`.

Đã đối chiếu 27 lệnh cũ, kiểm cú pháp YAML và checksum 372 mục gồm 3 file sinh cho WASM. Thử bỏ một dòng khỏi manifest phải bị từ chối. 369 file phân phối kiểm lại bằng SHA-256. Thời gian tiết kiệm ròng và truyền artifact qua GitHub còn chờ push. Kết quả local tuần tự không đại diện cho thời gian CI.

## 3. Hiệu năng và tương thích

Chrome 159.0.8154.113 trên Apple M3 Max, ANGLE Metal. Cùng RGB Gain → Threshold Overlay → Duotone, cùng nguồn, tham số, kích thước và crop. Mỗi ô ghi CAP186 → bản chốt, đơn vị ms. Cold là lần render đầu sau khởi tạo, warm là trung vị 5 lượt render sau đó. Mở và xuất đo một lượt mỗi đích từ lúc chọn project đến full, từ bấm tải đến download. Chỉ dùng để nhận diện chênh lệch lớn.

| Kích thước | Cold | Warm | Mở web | Mở offline | PNG web | PNG offline |
|---|---|---|---|---|---|---|
| 1920×1080 | 34,4 → 24,8 | 12,3 → 13,3 | 246 → 214 | 231 → 197 | 195 → 193 | 181 → 178 |
| 3840×2160 | 58,6 → 60,9 | 43,7 → 43,8 | 497 → 348 | 447 → 331 | 425 → 414 | 415 → 409 |
| 6000×4000 | 139,0 → 142,8 | 121,3 → 123,2 | 1084 → 716 | 1083 → 670 | 1219 → 1097 | 1093 → 1086 |

- [Harness](../../tests/large186.js) với `--lifecycle`, `CAP185_APP` trỏ bản chụp app CAP186 đã có generated và `CAP186_RUN` trỏ thư mục mới. 36 cặp edit luân phiên Red đầu stack và Gamma cuối stack trùng hash. 1080p và 4K có cache hit ở lượt lặp, không tính là GPU chạy lại. 24 MP không hit trong chuỗi này, trung vị edit đầu 108,1 → 103,5 ms và cuối 90,4 → 91,2 ms.
- Mỗi full render đo ở đầu chuỗi có 1 upload và 1 readback, tổng chuyển 16.588.800 / 66.355.200 / 192.000.000 byte. Đỉnh RSS Chrome đo riêng theo kích thước ở bản chốt khoảng 1001 / 1400 / 1964 MiB. Không chỉnh kernel, giới hạn GPU hay chất lượng. Trên 12 lần tải ở hai bản, từng cặp project, RGBA preview, PNG đã giải mã và file PNG đều khớp.
- [Kiểm lỗi](../../tests/chrome186.js) chặn cấp WebGL2 có chủ đích và ép lỗi ở tile thứ hai. WASM khớp reference, WebGL2 phục hồi. Đây là mô phỏng lỗi phần mềm trên cùng máy. Chưa kiểm Windows, Safari, điện thoại, GPU thứ hai hoặc máy ít RAM thật.
- [Worker](../../tests/chrome184.js) giữ nguyên 144 hash và tuyến chạy. Ba chuỗi Auto 1080p có trung vị 11,5 → 11,3, 256,1 → 224,8 và 142,6 → 134,4 ms, so với lần đo CAP186 lưu trước đó. Không suy tốc độ chung của catalog.

## 4. Repository

HEAD gốc có 593.859.858 byte file theo dõi, trong đó QA chiếm 415.085.789 byte. Riêng 715 file trong 35 thư mục run của v101 chiếm 211.744.906 byte. Git báo 2,13 GiB loose và 67,25 MiB pack tại máy này. Giữ lịch sử và bằng chứng. Các lần chạy thô mới được bỏ qua khi thêm vào Git, HTML sinh không còn hiện diff văn bản khổng lồ. Chưa làm giảm kích thước lịch sử đã lưu. Khuyến nghị tách bản tải sang GitHub Releases khi có chấp thuận.

Giữ package 1.0.1, graph 11 và renderer raster-11. 3 dependency npm trực tiếp lúc chạy, 5 dev. npm ls thành công, npm audit báo 0 cảnh báo đã biết ở lần kiểm này. Không cập nhật dependency. HTML 98.385.178 → 98.386.658 byte. WASM giữ nguyên hash. Các thay đổi không có mục tiêu đánh giá lại fidelity bên ngoài.

## Kiểm cuối · PASS local

Từ 20:25:25 đến 21:01:09 ngày 30/12/2026, giờ máy. 29 lệnh tuần tự, không retry. 33m27s cho các lệnh của workflow local, 35m45s gồm đối chứng bổ sung với CAP186. Không tính upload/download qua GitHub. `qa:full` chạy đúng một lần, 32/32 biên nhận trong 23m08s.

| Phạm vi | Bằng chứng |
|---|---|
| Rust / Node | 11/11 và 394/394, không bỏ qua |
| Browser | Web, offline, bàn phím, Edit, Reset, Undo/Redo, Save/Open, relink, mask, cắt ảnh, batch/ZIP nhiều phần, timeout và retry đều qua |
| Control và danh mục | 905 trường, 0 mất phản ứng, 0 bất ổn. Worker so preview và PNG trên 221 ID × 3 ảnh. 220 project và 220 PNG tải thật, 1 ID chỉ dành cho motion bị vô hiệu đúng thiết kế |
| Đối chứng CAP186 | 145 graph mở lại, 144 preset trên Worker và 89 slot texture khớp digest đã khóa. 16 cặp PNG web/offline khớp RGBA cả hai bản, thêm 6 cặp trước/sau ở ba cỡ lớn |
| Build | Bản dựng từ npm ci và Rust đã khóa khớp 372 hash bản dùng để đo. Không đổi golden, operator, recipe hoặc version lưu. lock.json thay hash Worker cùng ngày khóa |

SHA-256 HTML gốc `826aaa875ec4c342f24165ff9126045ba8c0ccd93b0c8dd08a310bf8c8a147ed`. Bản chốt `1e93084916232e65093c9aa29452abf1a9926882209e2b8953b921cc661fca07`. Các báo cáo được suite tạo tại vị trí fixture lịch sử đã được lưu riêng trong `.private/harden/reports/` và giữ nguyên bản gốc trong Git. Bằng chứng chạy riêng trong `.private/harden/` và `qa/v101/runs/hard-1798636651-full/`. Không có kết luận về mọi ảnh, mọi nền tảng hoặc thời gian CI tương lai.
