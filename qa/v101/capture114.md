# CAP114 · Noise v4 làm mặc định

**Quyết định** · Bật v4 cho Add, Reset chủ động và 41 instance thuộc 38 preset tiêu chuẩn (39 bật, 2 tắt). Echo giữ Noise v2 đã duyệt. Không thay công thức từng preset. Graph cũ không marker, v2, v3, v4 và wrapper lịch sử giữ cách render khi mở. Ba look Teal giữ nguyên. Baseline local `00e372bab23938e42f06f53f9cc0a44db07024de`, patch trong working tree, SHA-256 của Raster.html là `0d67d3aaa3617d1ad8111f47c36bbfe5086e6e89139d43dd2f9109765ab8d32a`.

## Mẫu và tiêu chí

Ưu tiên ảnh thật 1:1, giữ chi tiết mặt, nền tối, chất vải, phản ứng slider, độ trễ và tương thích. Các ngưỡng xám cũ ở [CAP113](capture113.md) vẫn là chẩn đoán. Không bỏ qua độ lệch nhìn thấy hoặc dùng điểm tổng hợp.

9 PNG Free mới từ Chrome QA qua Playwright. Ba ảnh chart theo Chroma 0,80 và Floor 0,24 / 0,26. Sáu ảnh cùng nguồn chân dung độc lập, gồm Base và 5 cấu hình Noise. [NASA Eileen Collins qua scikit-image](https://scikit-image.org/docs/stable/api/skimage.data.html#skimage.data.astronaut), public domain, [PNG v0.23.2](https://raw.githubusercontent.com/scikit-image/scikit-image/v0.23.2/skimage/data/astronaut.png) SHA-256 `88431cd9653ccd539741b555fb0a46b61558b301d4110412b5bc28b5e3ea6cb5`. Dữ liệu native chỉ có ở kho riêng. Runner xác minh đúng file mới, receipt, hash, lớp, controls và state trước/sau. Tên astro114 ban đầu bị bộ lọc tên file từ chối. Đã thêm đúng tên này, đối chiếu lại file với thời điểm yêu cầu và trang còn mở, giữ một lần tải Base.

Ảnh và chart 512×512, crop full, Normal 100%, solo, không mask, Speed 0. Seed và frame hãng chưa biết. Seed 27 chỉ dùng ở Raster. Loại y ≥ 416, Base ảnh thật khớp input trong ROI. Chart lấy xám y=[80,176), màu [176,304). Hai cột Raster của bảng ảnh luôn cùng setting với native. Dòng add dùng setting Add hãng, dòng normal dùng setting Add cũ của Raster.

## Quan sát và quyết định

| Ca ảnh thật | RMS Y native / cũ / v4 | RMS R−G native / v4 | Quan sát |
|---|---|---|---|
| Add 0,90, Size 1 | 4,98 / 13,47 / 5,33 | 8,16 / 8,31 | Bớt nhiễu màu gắt ở da và nền sáng. Giữ chi tiết cổ áo. |
| Amount 1,91, Size 0,5 | 14,34 / 27,50 / 13,78 | 21,86 / 21,87 | Hạt nhỏ trở lại trên vải cam và vùng đen. |
| Cùng setting, Size 3 | 14,12 / 27,33 / 13,08 | 23,73 / 22,11 | Hết lưới ô vuông rõ của bản cũ. Hạt v4 hơi nhẹ hơn mẫu. Lag ngang 0,86 so với 0,89. |
| Amount 3, Floor 0,02 | 44,04 / 41,52 / 43,70 | 36,88 / 36,71 | Hai đuôi residual p05/p95 cùng −94/+56. Tỷ lệ kênh ở 0 và 255 lần lượt xấp xỉ 17,5% và 3,4% cả hai. |

- Trộn tuyến tính thành phần mono và màu trong miền lũy thừa 2,2 dự đoán Chroma 0,46 trên PNG hãng với MAE chưa làm tròn 0,291/0,290 byte ở xám/màu. Tại 0,80 là 0,305/0,306. Hệ số tương quan hai thành phần −0,0024/+0,0030. Đã loại kênh clip. Đây là dự báo giữa các PNG native.
- Floor fit khoảng 0,2398 ở 0,24 và 0,2498 ở 0,26. Hai native 0,26 và 0,30 trùng 147.456 kênh xám và 196.608 kênh màu đã đo ở Amount 3. Giữ plateau tại 0,25 của v4. Không suy ra công thức hãng cho mọi state. Giữ kernel và thứ tự export. Chỉ bỏ tính trường mono khi trọng số bằng 0 ở Chroma 1.
- Đã đọc Add hai lần cùng state. Amount 0,90, Size 1, Floor 0,02, Chroma 0,80, Shadows 1, Mids 0,50, Highlights 0,80. Raster Reset dùng cùng mặc định. Mỗi bước 0,01 được thử local, tổng 987 vị trí trên 7 thanh, gồm các đầu mút. Các giá trị cũ vượt miền native vẫn mở được. Không có 987 export native. Các mức xám gần đen và trắng nhận một phần Mid-tone như quan sát từ E và mid0.
- Vẫn khác vị trí từng hạt. Không xác nhận pixel-exact với Effect.app hoặc từng stack hoàn chỉnh. Chưa đối chứng độ phân giải native ngoài bộ Free. So sánh preset dùng để kiểm tính tương thích, chưa chứng minh visual của từng preset.

## Hồi quy và tốc độ

- 45/45 test chọn lọc, build, E2E web và offline qua. Test browser v4 mở Size 0,68 / 1 / 3 và graph cũ Size 12. Đã kiểm lưu, Reset, Undo, Add, giới hạn slider và PNG tải thật. SHA-256 RGBA Add `e6db9265fd1cde1fbaf9899230b7ec4ccf460bd5b25f7f9352d08aa378877f3b` khớp renderer local.
- So 39 preset có Noise và ba Teal với HEAD trên 3 fixture. 126/126 graph cũ khớp RGBA. 126/126 bản áp mới khớp kết quả khi đặt marker v4 rõ ràng ở engine CAP113 rồi lưu/mở lại. 107/126 thay đổi so với look cũ. Trong nhóm đổi marker, Marathon và RGB Hatch không đổi pixel cuối trên ba fixture nhỏ. 112/112 kết quả replay CAP113 trùng hash, Echo full giữ MAE 7,8075 trên ROI cũ.
- Chrome 159 offline, một worker, 1536×2048, cùng setting Add mới. Trung vị 5 lượt v1/v4 theo ms. Draft 512×683 7,1/17,0. Full sau chỉnh 60,9/213,9. Cache hit 0,9/0,9. PNG dùng buffer 378,2/389,8. PNG tính lại 435,6/601,0. V4 tốn thêm thời gian full, vẫn giữ độ trễ draft phù hợp thử nghiệm này. Không hạ chất lượng. Không suy ra tốc độ cho 4K hoặc stack lớn.

## Chạy lại local

Dùng kho riêng với manifest cũ. Lệnh measure chỉ replay, không tải thêm.

```sh
node scripts/capture/measure114.js
node scripts/capture/measure113.js
node scripts/capture/measure111.js
node --test --test-concurrency=1 tests/{noise111,noise113,noise114,white107,echo105,graph,capture108,capture110}.test.js
npm run build
node tests/noise112-browser.js --cap114
node tests/noise112-perf.js --cap114
npm run e2e
npm run offline
```

Mở `.private/cap114/e752e23f15ccc5d6/visual.html`. Cùng thư mục có results.json và PNG Raster. Kho `.private/cap114/` có consumers.json, after-slider.json, add-export.png, perf.json và log. Manifest gốc dưới `.private/capture/noise111-{astro,fresh,components}/`. Không chạy CI, Linux, full catalog hay deploy.
