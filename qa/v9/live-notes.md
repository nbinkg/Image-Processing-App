# Quan sát trực tiếp ngày 22/12/2026

Đường vào từ [Effect.app](https://effect.app/) qua Launch app, Chrome riêng, chưa đăng nhập. Không truy cập shader, nguồn ứng dụng, dữ liệu ẩn của dịch vụ hoặc API xuất. Không dùng MCP. Giao diện yêu cầu đăng nhập khi thử Export. Không có tài liệu kỹ thuật được cấp quyền mô tả thuật toán trong handoff. [Changelog](https://effect.app/changelog) mô tả việc lấy palette từ nguồn và ba đường Hue Curves, không quyết định được kernel, thứ tự kênh hay không gian màu của từng preset.

## Phạm vi phép đo

- [Ghi chép panel](live.json) có 220 khóa theo ID đã biết, 77 effect và 142 preset mở được. Pinkish Off-White không có card tương ứng. Không suy ra đã quét hết mục mới hay đã bị gỡ. Lần lượt chọn mục trên stack trống, mở nhóm, chọn từng dòng theo UI từ trên xuống. Đối chiếu PRISM. Ghi thời gian hiển thị khi thấy, còn lại UNKNOWN. Không gộp với các điểm hình học [v3](../v3/panels.json) thành một snapshot.
- Trong mỗi panel, text ghi tiêu đề, các nhãn đang thấy. Mỗi phần tử values là [kiểu, giá trị, disabled, min, max, step, checked]. Với checkbox và radio cần xem checked. Các input range thường đi đôi với ô số. Cuối mảng có thể kèm hai số kích thước trống và radio crop. [Bảng đối chiếu](panel-audit.json) tách chúng trước khi ghép theo loại, số lượng và miền giá trị. Các input nằm trong nhóm đóng chỉ là dữ liệu panel. Chưa chứng minh có hiệu lực trên ảnh. Không tính số input này thành số control của hãng.
- [Ô số](readback.json) thử thay đổi một bước rồi quay lại qua nhập số và Enter, j là chỉ số trong tập ô số đang hiện và cho nhập, không tính thao tác đổi opacity. 475 lượt, 474 đọc được thay đổi, 473 đọc lại A, 472 đạt cả hai. Color grading j2 giữ 0. Threshold j3 và Stripe j2 chưa trở lại 0 trong lần đọc. Đó là quan sát có giới hạn thời gian, chưa quy lỗi cho editor. Không có ô số đáp ứng tiêu chí trong lượt đầu ở Curves, Instant Film, Infrared Film, Classic Film, Black & White, Vintage Film và Apple II.
- [Mode](modes.json) thử các lựa chọn radio và checkbox từ trạng thái Add trên PRISM, chỉ click control cho phép. 38 panel có loại điều khiển này, 63/82 lượt đổi rồi đọc lại trạng thái ban đầu, 19 lượt quá thời gian ở nhóm đóng hoặc chưa tiếp cận được. Không tính ba lựa chọn apply mode của Curves bị khóa là đã thử.
- [10 screenshot trong gói](baseline.txt) là đối chiếu bằng mắt, không có ảnh chân dung gốc image.png. Không đưa hình hoặc texture bên thứ ba vào bản phân phối. Các ảnh PRISM đối chiếu cũ có SHA trong [manifest](../v8/prism-manifest.json). Không ghi thông số đọc hôm nay vào metadata file cũ.

## Phép thử chuyên biệt trên UI

| Ca | Điều kiện | Thấy trên preview hoặc panel | Phần chưa thể kết luận |
|---|---|---|---|
| Dither | [Ramp xám](../../samples/ramp9.png) 64×64, gamma 1, strength 2, step 1, distance 1, Adaptive 2 màu, zoom 200%, nhập lần lượt 0–22 | 0 hạt rải, 1 lưới nhỏ, 2 rải, 3 các hàng nghiêng, 4 caro mịn, 5 các dấu chéo, 6 lưới, 7–8 dọc/ngang, 9–10 hai đường chéo, 11–12 sọc xen điểm, 13–16 sóng và zigzag, 17 vùng phẳng, 18 lưới chéo, 19 ô vuông, 20 chấm lớn, 21 chấm so le, 22 tam giác | Không xác nhận ma trận ngưỡng, tâm, pha, thuật toán distance hoặc seed. Các dạng Cross grid và Staggered dots do Raster tự tạo. |
| Dither distance | [Bảng màu](../../samples/patch9.png) 128², step 1, gamma 1, strength 0, 2 màu, distance 0, 1, 2 | Phân vùng ở màu bão hòa thay đổi. Sau đổi nguồn, màu trong ô đọc được có lúc vẫn là màu ảnh trước | Cần xuất cùng palette cố định và đổi một biến. Chưa gọi số 1 là thuật toán Perceptual của hãng. |
| Gameboy Camera | PRISM → LINE → PRISM, kiểm lại với patch và ramp | Nhãn Adaptive và bốn mã #0f0f0f, #465d84, #93ca61, #f0f0f0. Preview còn màu xanh lá khi đưa ramp xám vào. Pixel step 3. | Dùng Custom trong Raster để cố định bốn màu. Cần PNG tải thật A/B/A, không ngoại suy sang mọi Adaptive. |
| Risograph | Chỉ giữ layer 2 của Riso Print, patch, bật A+B+C rồi từng bản, tắt hết, đổi A Reds và B Greens riêng từ −2 qua 0 đến 3 | A xanh, B đỏ, C đen, tắt hết là giấy. Tăng A Reds làm màu đỏ từ nhiều mực xanh sang giấy. Tăng B Greens làm màu lục từ nhiều mực đỏ sang giấy. Không cần đổi mã mực. | Xác định chiều tác động. Mô hình Hue lightness và cả thang grain là xấp xỉ. |
| Echo | 100% PRISM, tắt dần từ Paper Scan, Curves, Noise, Zoom Blur | Bước Noise có hạt, Curves không làm vùng tối tím đậm, Paper Scan dịu hơn Raster. Zoom Blur có Shape và Range. | Cần ảnh riêng mask, noise, nền scan và prefix. |
| Faded Copy | 100% PRISM, tắt từng tầng trên xuống | Ngay Layer Mix đầu, hạt sáng đã dày trước Dither. Layer Mix trên cùng có thể phủ sáng khác PNG cũ. | Không gán texture hoặc thời điểm mới cho PNG cũ. |
| Riso Print | 100% PRISM, 10 lần tắt từ đỉnh stack | Curves đáy giữ sắc tối gần trung tính. Viền xuất hiện tại Transform. Lớp 5–6 có vân lớn trên preview khác PNG cũ. | Đồ thị cũ v3, radio bị khóa của lượt mới và ảnh tải cũ chưa cùng trạng thái xác nhận. |

Không đo pixel từ các screenshot này. Cần PNG lossless nguyên cỡ, SHA input, crop, frame hoặc seed, định danh vật liệu, trạng thái từng layer và mask, hai lần lặp và prefix xuất từ cùng phiên trước khi xác nhận tương đương.

## Lượt kiểm lại sau khi mở nhóm

Mở thêm các tiêu đề con theo tên trên giao diện. [Lượt mở rộng](expanded.json) có 119/125 lượt ô số đổi và quay lại A. [Lượt cuối](detail.json) có 66/74, bao gồm ô đã thử trước đó. Không cộng thành số control khác nhau. Sau khi mở cả Hide Tiles ở Grid Split cùng Key và Matte ở Layer Mix, cả 82/82 lựa chọn checkbox hoặc radio thuộc danh sách thử ban đầu đã đọc lại B và A trên 38 panel. Bảng tra dùng lượt mới nhất theo từng ID. Không bao gồm mode bị khóa, menu thả xuống và chuỗi phụ thuộc nhiều mode.

Threshold distance khởi đầu ở 0 nhưng min nhập là 1. Stripe minimum thickness hiển thị 0,000 còn min là 0,001. Sau khi nhập rồi trả về số ban đầu, cả hai dừng ở min. Với Color grading, sáu ô góc màu vẫn hiển thị 0 khi nhập 45 ở trạng thái tint ban đầu. Cần thử lại sau khi tăng cường độ tint, kiểm panel và PNG theo từng vùng.
