# CAP175 · Adjust và Color · QA_PENDING

Nền `2227ac2`, CI #81 thành công trên nền. Patch local chưa commit. [Ledger và SHA](ledger175.json) · [Khóa nguồn](lock.json) · [HTML offline](../../Raster.html). Web và HTML build cùng source. Chưa chạy full QA của batch cuối.

## Kết quả so ở 1:1

Mỗi liên kết ảnh hiển thị **Effect.app / CAP174 / CAP175** theo thứ tự trái sang phải. Ảnh nằm trong thư mục riêng trên máy QA. Nguồn opaque, Normal 100%, không mask, giữ kích thước 480×320 hoặc 480×640. Chỉ dùng y < 216 hoặc y < 500 theo receipt, giữ nguyên file gốc. Các phép đo dưới đây áp dụng cho operator solo. Chưa nghiệm thu native full stack.

| Ca | Kết quả |
|---|---|
| Thermal v2, [Type 1](../../.private/cap175/adjust175-12-photo1.png), [3](../../.private/cap175/adjust175-12-photo3.png), [8](../../.private/cap175/adjust175-12-photo8.png) | **PASS thị giác** ở ba state kiểm trên cùng ảnh thật độc lập với chart. Sai số RGB trung bình theo thứ tự 0,00002 / 0,150 / 0,108 trên 255, max 2 / 1 / 1. Màu da, vùng tối, rìa kính và chữ trên áo đồng nhất khi soi. Trước đây dùng chung bảng Heat và thiếu offset. |
| Thermal chart [Vintage Poster](../../.private/cap175/adjust175-12-vintage.png), [Thermal Camera](../../.private/cap175/adjust175-12-camera.png), [Acid Dream](../../.private/cap175/adjust175-12-acid.png), [Thermal Scan](../../.private/cap175/adjust175-12-scan.png) | Hai ca đầu ROI_EXACT, hai ca sau max 1. [Shift 0,2 và Repeat 2](../../.private/cap175/adjust175-12-repeat.png) có 8 pixel lệch tối đa 8 ở vùng đổi màu nhanh. Type 8 trung tính có 8 pixel lệch trên 2 mức, max 9. Chưa khẳng định exact ở ngưỡng lấy mẫu. |
| Contrast v3 [chart +2 Mapping 1](../../.private/cap175/adjust174-10-edgefull.png) và [ảnh +0,7 Mapping 0,48](../../.private/cap175/adjust174-10-photo.png) | **ROI_EXACT** 9/9 ca, gồm Add, −1,5, +2 và +0,7. Max 7 → 0 và 3 → 0 ở hai liên kết. Không suy ra toàn dải. |
| Color Temperature [8156 → 5000 K](../../.private/cap175/adjust175-9-prediction.png) | **NEAR cho dự báo, HOLD production**. Cột phải chỉ là mô hình QA. Gamma 1, MAE 27,253 → 0,268, max dự báo 3. Chưa xác định quy luật Kelvin liên tục để đóng băng trước ảnh thật. |
| Hue Curves và Color Grading | **HOLD** như CAP174. Không có phép thử quyết định mới. |

## Cơ chế và phạm vi

- **Thermal.** Dùng độ sáng Rec.709 trong miền mã hóa, đảo trước khi tính offset. Nội suy cubic giữa ba offset có lặp điểm đầu cuối rồi lượng tử hóa chỉ số. Repeat đi trước Shift. Ba gradient tuyến tính từng đoạn được xác định từ các điểm gãy trên ramp trung tính. Ba phép thử một thanh riêng đều ROI_EXACT. Trên cạnh mảnh, lấy đạo hàm kênh mạnh nhất với trọng số vuông góc 1:6:1 thay cho Sobel 1:2:1 giảm max từ 47 xuống 2 trên chart Edges. Độ sáng biên trộn về trắng tới 20%, Edge Range điều khiển độ nhạy. Đây là mô hình kiểm bằng ảnh. Không dùng ảnh hoặc bảng tra xuất từ hãng trong app.
- Add và Reset hiện hành dùng [Type 3](../../.private/cap175/adjust174-12-add.png), Invert, −0,50 / −0,22 / −0,05, Shift 0, Repeat 0,7, Edges bật, Range 0,50. Inspector dùng offset −0,5…0,5 và Edge Range 0,15…2 bước 0,01. Repeat 0,1…10, mở rộng tới 16 riêng Raster. Bảng Heat, Smooth, Linear và graph cũ giữ đường cũ. Type khác 1/3/8 chưa xác minh.
- Năm slot Thermal mới dùng số đọc từ panel. **Thermal Scan** dùng Highlights −0,22 của snapshot 0:01.2, đã kiểm solo. Đọc live 0:00.3 là −0,17, chưa nghiệm thu frame đó. Cyberpunk có ảnh Type 3. Không thay màu sau stack. So với CAP174 cho Thermal là so với cấu hình trước sửa, vốn thiếu các tham số này.
- **Contrast.** Với Y miền gamma có trọng số 1:2:1 và 0 < pivot < 1, đưa pivot về 0,5 bằng k = log(0,5)/log(pivot), áp đường đối xứng lũy thừa 2^Contrast rồi lũy thừa nghịch đảo. Nhánh dưới giữ công thức rút gọn cũ. Gamma 1 tại pivot 0,22 và 0,50 tách lỗi này khỏi xử lý gamma. Gain chung target/Y. Trên cặp +2 cùng nguồn, nén màu vượt 1 về phía kênh thấp nhất trước khi mã hóa khớp cả hai đầu Mapping. Bỏ nén lệch max 45, gồm 22.272 pixel lệch hơn 1. Khóa trước replay +2 Mapping 0,48 và ảnh +0,7. Y2K Ghost Glow, Y2K Street và Emboss Dirt nhận v3 khi tạo mới. Không đổi thông số ba preset. V2 và graph không marker vẫn dùng nhánh cũ.
- **Temperature.** [Dự báo](forecast175.json) dùng matrix 8156 → 6153 từ CAP174 và cầu 6153 → 5000 mới, ước lượng trên các patch không clip. SHA dự báo khóa trước đối chứng đích. Không dùng đích để fit. Không đưa matrix từng cặp vào engine, chưa chạy gate ảnh thật. 
- **19 PNG mới, 10 dùng lại.** Thermal 15 + 2, Contrast 2 + 7, Temperature 2 + 1. Mỗi capture mới có A/B/A hoàn nguyên và hash riêng. Thời gian cộng các lượt thu thành công 179,25 s, replay 1,66 s. Không tính thời gian phân tích và đọc panel vào thời gian thu.

## Scoped QA

| Kiểm tra | Kết quả | Thời gian |
|---|---|---:|
| CAP173–175 unit | 10/10. Có biên, alpha, mask, lịch sử và đổi qua lại | 1,14 s |
| Consumer | 57/57 graph cũ RGBA exact, 23/24 ca tạo mới thay đổi ở đúng 8 consumer, 11 look bảo vệ không đổi. 89/89 slot giữ nguyên node, SHA và revision, không đo lại native texture | 13,51 s |
| Chrome Inspector | 7 thanh số, 37 thao tác nhập để dựng lại 8 slot từ Add/Reset, Undo, Save/Open và PNG từng slot khớp | 11,03 s |
| Web và offline | 9 cặp PNG tải thật, MIME/size/RGBA/preview khớp. JS, WASM và WebGL2 cho cùng ảnh ở chain hỗn hợp, #10/#12 đều CPU | 31,08 s |
| Panel và probe | 893 descriptor trên 158 panel. 21/21 control phản ứng trong đúng mode | 8,16 + 1,91 s |
| Build | Raster.html 98.091.778 byte, SHA trong ledger | 12,98 s |

Tái lập trong môi trường project có Chrome và toolchain đã khóa. Hai bài so với lịch sử đọc git archive của thư mục app/src tại 2227ac2 trong .private/cap175/app/src. Replay cần các receipt gốc, không đưa chúng vào repo. Chọn thư mục kết quả riêng trước khi chạy lại.

```sh
export RASTER_RUN=cap175-$(date +%s)
npm run build
node --test --test-concurrency=1 tests/capture{173,174,175}.test.js
node qa/v101/replay175.mjs
node qa/v101/consumers175.mjs
node qa/v101/fields174.mjs --tone175
node tests/export162.js --tone175
node tests/panels5.js
node scripts/probe.js --tone175
```
