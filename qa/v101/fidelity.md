# Raster 1.01 · Bảo trì Adaptive, Star Glow, Bloom và Crystal Prism

Mốc tái hiện `59e7dabff94c1c4a206a25f37b4de62e0a1e1d78`. Bản làm việc local, không deploy. [HTML offline](../../Raster.html) · [Khóa trước sửa](runs/release101-6c76480/lock.json) · [Khóa sau sửa](lock.json) · [Các ca hồi quy](../../tests/fidelity101.test.js).

## Bằng chứng và quyết định

| Operator | Tái hiện ở mốc cũ | Hành vi mới và giới hạn |
|---|---|---|
| Adaptive Dither | 3 pixel xám đục 0/128/255, Colors 2, Scale 1, Strength 0, Gamma 1, RGB. Lặp hàng làm palette 64/255 thành 43/213. Ngưỡng tách bin là 510 đơn vị alpha. Khi có đúng 65.536 màu, chỉ cần đọc thêm một màu lặp cũng vào histogram compact. | Sắp theo key và rút gọn histogram bằng ước chung trước khi so khối lượng. Giữ nguyên bin một đơn vị, cho phép chia bin từ hai đơn vị rút gọn. Với compact tính cả tổng RGB có trọng số. 1/2/3/8 hàng đều cho 64/255. Chỉ đổi sang compact khi thêm màu phân biệt thứ 65.537. Giữ chính sách bỏ màu chỉ có alpha 1 khi có pixel đục, xét alpha mẫu thay vì tổng số lần xuất hiện. |
| Star Glow | RGB 254 đục, 8², Rays 6, SampleDensity 2, HighlightBoost 1, Colorize off. Intensity 3/4 trả 255/0. Hệ số Screen lớn làm phần sáng còn lại âm ở mẫu kế tiếp. | Giới hạn lượng sáng từng kênh của từng mẫu trước tích lũy. 3/4 trả 255/255. Kiểm Float64 trước RGBA8, ramp 0–255, impulse đỏ trên nền bán trong suốt, các cặp 1–12 rays và 2–60 mẫu. |
| Bloom Soft shoulder | Xám 250, BackgroundGain 1. Intensity 0/.01/.02/.1/1 trả 250/230/230/230/232. Nhánh 0 bỏ qua cả bước nén nền đang có ở mọi giá trị dương. | Kết quả mới 250/250/250/250/253. Nén phần ánh sáng tăng thêm trên nền đã nhân gain. Đo Screen, Add, Lighten. Đây là lựa chọn transfer của Raster, chưa có PNG native khóa thông số. Cả 15 slot factory hiện dùng Clip. |
| Crystal Prism | Ball, Scale 3, Quality 32, Clarity .2, TiltX = TiltY = 0, 4096² xám 220 đục. Chrome 159.0.8154.113 chạy xong trong 19.048 ms với 0 thông báo. Không tái hiện timeout ở lần này. | Cập nhật theo mỗi 32 hàng của từng layer, gồm draft, full và export chạy lại. Giữ timeout im lặng 30 giây và hạn tuyệt đối 180 giây. Tính trước offset khẩu độ và bỏ phép trộn alpha thừa khi ảnh hoàn toàn đục. Giữ đủ 32 mẫu, thứ tự nội suy và nhánh alpha. |

Bloom dùng nền b sau BackgroundGain và giá trị c sau composite. Với k = max(192, b), khi c ≤ k giữ nguyên c. Khi k < 255 và c > k, đầu ra bằng k + (255 − k) × (1 − exp(−(c − k)/(255 − k))). Nền đã bão hòa giữ trắng. Độ dốc tại điểm nối bằng 1. Phần dưới 192 giữ nguyên. Với gain 1, lượng sáng bằng 0 giữ nguyên ảnh.

## Tương thích

Graph 11 dùng trường `operatorVersion: 2` cho layer 23, 24, 30 mới qua Add, factory hoặc Reset. Mở file cũ giữ cách tính ban đầu kể cả khi save lại, duplicate hoặc đổi thứ tự. Muốn dùng thuật toán mới trên layer đã lưu, có thể thêm effect mới hoặc Reset có chủ đích. Reset cũng đưa control về mặc định. Với layer cũ, Undo sau Reset khôi phục cả phiên bản. Cache tính cả phiên bản của layer. Crystal giữ nguyên ngữ nghĩa pixel. Các bản Raster cũ có thể từ chối file mới chứa trường này.

## Tái lập

Dùng Node 24 và Chrome. Chạy từng lệnh tuần tự tại root. Giải nén snapshot vào thư mục trống dành riêng cho ca này. Bộ so kiểm SHA của source cũ bằng khóa đã lưu. Không đưa reference riêng vào app. Hai lệnh 4096 chỉ dành cho đo thủ công, không chạy trong npm test.

```sh
npm test
npm run build
npm run e2e
npm run offline
RASTER_RUN=local-fidelity-01 npm run qa
node tests/watch101.js
node tests/reopen101.js
node tests/crystal-progress.js
node tests/crystal-progress.js 4096
node tests/crystal-progress.js 4096 4
mkdir -p .private/fix101
git archive 59e7dab app/src | tar -xf - -C .private/fix101
node tests/compare101.js local-fidelity-01
```

Chọn RASTER_RUN mới mỗi lần chạy. Khi thiếu chart và poster riêng, chạy `node tests/compare101.js` không kèm run ID để chỉ so các fixture trong repo. Thiếu PNG trong DOTAudit sẽ để trống nativeDither. Chỉ so ngoài watermark ở ROI PRISM x=[0,107), y=[0,130). Chưa có state hãng đầy đủ.

## Kiểm chứng bản local

SHA-256 HTML `5554b8a885d5de31d67854885d376b75def17c08d5f26e17e923e652dca182fe`. Run `fix101-59e7dab`. npm test 143/143, build, e2e, offline, qa qua. Build có cảnh báo kích thước bundle. Không sửa CSS hay thiết kế editor.

- [Trên Chrome](runs/fix101-59e7dab/workers.json) có 663 cặp preview full và PNG giải mã khớp trên OFFSET, ORBITAL và ATLAS3, gồm 77 Add và 144 preset. [Chart và poster](runs/fix101-59e7dab/renders.json) có 442 lượt roundtrip PNG đúng RGBA và 221 lần A→B→A mở graph đúng. [Probe](runs/fix101-59e7dab/controls.json) đo thay đổi và repeat trên 894 field Raster, kể cả 54 field của bốn operator. Frame Drop vẫn bypass. Đây là kiểm thử nội bộ.
- [So renderer và danh sách preset phụ thuộc](runs/fix101-59e7dab/comparison.json) trên PRISM, hold101 và lab101. Mỗi ảnh có 77 Add, 144 preset và Teal Original riêng. 666/666 lượt mở graph baseline trùng RGBA. Thêm mới cũng trùng trên cả ba ảnh. Teal and Peach Match, Teal and Peach Original và BridglandDamnman có hash riêng từng ảnh. 12 Stone × 2 ảnh tổng hợp đục và bán trong suốt khớp bản cũ ở Quality 32.
- [Test mở file](../../tests/reopen101.js) dùng HTML offline, kiểm canvas và PNG tải thật của ba ca tái hiện, save bản cũ, Reset, Undo, mở bản mới, save rồi mở lại. [Kiểm watchdog](../../tests/watch101.js) qua các ca im lặng, pulse vô hạn, retry PNG, Force stop giữ file đã xong và bỏ bốn phản hồi cũ. [Test Crystal](../../tests/crystal-progress.js) kiểm thêm batch không dùng cache ở 512² và PNG đã tải.
- 8 preset dùng Star Glow có hệ số tối đa mỗi mẫu ≤ 0,077 với setting khi Add. 15 preset Bloom đều dùng Clip. 2 preset kính là Kaleidoscope và Prism streak. 17 slot Dither trong 16 preset, trong đó 4 slot Adaptive ở BVEL WAVE, Blue steel, PS1, Nokia 3310. Gameboy camera, Receipt và Faded copy dùng Custom.
- Khi Add trên 5 ảnh QA, chỉ ORBITAL có khác biệt so với hash cũ. Dither đổi 22.840/23.040 pixel, MAE RGB 1,640 trên thang 255, tối đa 7 trên một kênh. Blue Steel đổi 4.013/23.040 pixel, MAE 0,224, tối đa 54. Nhìn ở 1:1, màu nền và các chấm nhỏ thay đổi, bố cục chữ còn nguyên. Không xếp hạng đẹp hơn. Hai lần xuất Dither PRISM lịch sử cho cùng hash native. So với cả hai, MAE RGB ngoài watermark giữ 19,8471 và 2.212/13.910 pixel khớp RGBA. Các mục còn lại thiếu PNG native solo cùng setting cho ca lỗi. Không kết luận khớp hãng.

![Cột trái là baseline, cột phải là bản sửa. Dither lặp hàng, Glow trên ramp 225–255, Bloom trên ramp 180–255 và ảnh ORBITAL](runs/fix101-59e7dab/before-after.png)

## Thời gian

[Đo CPU](runs/fix101-59e7dab/benchmark.jsonl) bằng [script](../../tests/bench-fidelity101.js) chạy sau bước giải nén. Node 24.22.1, 384², cùng máy, xen kẽ thứ tự cũ/mới, bỏ một lượt khởi động, trung vị 7 lượt. Đơn vị ms. Chart ở bảng này là mẫu RGB tổng hợp đục, tách biệt chart QA.

| Trường hợp | 59e7dab | Bản sửa | RGBA cũ/mới |
|---|---:|---:|---|
| Crystal Ball 32, chart | 187,80 | 91,84 | Trùng |
| Adaptive mặc định, chart | 10,77 | 13,29 | Trùng |
| Star Glow mặc định, chart | 37,42 | 38,45 | Trùng |
| Star Glow ca 254, Intensity 4 | 15,71 | 3,03 | Khác có chủ đích |
| Star Glow trắng tuyệt đối, 12 × 60 | 961,87 | 2,91 | Trùng |

Hai ca mặc định chậm hơn trong phép đo này. Trắng tuyệt đối cho phép bỏ qua toàn bộ mẫu của pixel đã bão hòa. Không ngoại suy sang ảnh thông thường.

[Chrome offline 4096² trên HTML cuối](runs/fix101-59e7dab/crystal.log) đo từ lúc gửi graph cho worker đến khi nhận được ảnh đầy đủ, chưa tính encode. Một Ball chạy 11,041 giây, nhận 128 thông báo và im lặng tối đa 291 ms. Bốn Ball liên tiếp chạy 42,558 giây, 512 thông báo, im lặng tối đa 281 ms. Cả hai tải PNG từ ảnh full đã tính và khớp RGBA với ảnh xám đầu vào. Phần trăm tiến độ tính theo từng layer. Một lượt mỗi cấu hình trên build này, chưa phải p95. Không xác minh hiện tượng timeout Chrome bản cũ trên máy chậm. Không tăng timeout hoặc hạ Quality.
