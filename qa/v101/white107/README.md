# Paper Scan White và Noise · WHITE107

Baseline `b5cee1be72b504bccf848a8d3deab905ce6019f5`, thay đổi local. [Trước](baseline.json) · [Sau](after.json) · [Độ hạt, vân, cạnh và đối chứng chéo](diagnostics.json) · [Chrome](browser.json) · [54 preset](consumers.json). [So ảnh trên máy có bộ riêng](../../../.private/white107/compare.html).

## Quyết định

|Đường xử lý|Trạng thái|Phạm vi|
|---|---|---|
|Paper White không marker, Noise không marker|STANDARD|Add, Reset và factory tiêu chuẩn giữ nguyên. Gọi tắt là v1 trong báo cáo.|
|Paper White v2 và Noise v2|APPROVED trong Echo|Giữ graph và output đã chốt. Project có marker v2 tiếp tục đọc đúng.|
|Paper White v3|CANDIDATE|Chỉ khi layer mang marker 3. Chưa bật cho factory. Có bằng chứng B và C với một bộ thông số.|
|Paper Black|UNCHANGED|Không chạy nhánh White ngay cả khi đổi Mode từ White v3.|
|Noise v2 ngoài trường hợp đã đo|BLOCKED_REFERENCE cho rollout|Đúng mức hạt tổng thể khi render ở 576×720 trong D. Chưa có sweep native các tham số. Không sửa Amount hoặc thay seed.|

Không đổi recipe, UI, cách xuất, đường Noise, marker của layer đã lưu hay version graph. Factory từ chối marker 3 của White nếu cố cấu hình qua nhánh chuẩn. Preset kiểm thử local có thể nạp thủ công như một công thức riêng. Reset chủ động trả effect về bản chuẩn.

## Phép đo

Ảnh Pasted 736×920 và A–D RGBA đục. Giữ full crop, Normal, opacity ngoài 1, không mask, từng operator độc lập. File và hash, tham số đã resolve trong baseline. Không biết seed hoặc frame phía hãng. Raster dùng seed 27. B và C có Amount 0,77, Brightness 0,09, Distortion 1, TextureScale 1, DistortionScale 500, Scale 35. C chỉ đổi Contrast. D có Amount 1,25, Size 0,5 px, Chroma 0,46, Shadows/Mids/Highlights 1/0,5/0,8, Floor 0.

Đo RGB MAE trên thang 255, x=[0,576), y=[0,572). Không đụng watermark. Với đường full, render ảnh gốc rồi mã hóa và giải mã PNG, thu về 576×720 bằng bilinear tâm pixel. Đường direct thu nguồn trước, sau đó render. Resize nguồn so A đạt MAE 0,00277. So direct cũng dùng cùng nguồn đã resize, không nạp ảnh có watermark làm đầu vào.

|Ca|v1 full|v2 full|v3 full|v1 direct|v2 direct|v3 direct|
|---|---:|---:|---:|---:|---:|---:|
|B · White 1,56|6,729|4,508|4,440|7,476|4,785|4,703|
|C · White 0|12,668|70,938|0,304|13,305|70,934|0,294|
|D · Noise|14,104|4,144|—|20,758|4,852|—|

Khi mở rộng tới y<650, v3 full B giảm từ 4,205 xuống 4,151 so với v2 và C giảm từ 68,637 xuống 0,300. Ảnh mới được dùng để đo và xây dựng mô hình, không phải kiểm chứng mù sau khi hiệu chỉnh.

## Paper Scan

**VERIFIED.** V1 đổi Contrast trên nguồn. V2 nhân Contrast vào riêng thành phần vân nên vẫn giữ mức nâng theo Brightness khi Contrast bằng 0. Trên 254.842 điểm tối ít chi tiết, ước lượng paper từ (output − A) / (0,77 × (255 − A)) cho C xấp xỉ 0,4999 / 0,4999 / 0,5000. V2 chỉ cho 0,0801 / 0,0550 / 0,0353. Mô hình Screen xám trung tính đơn giản không distortion so với C đạt MAE 0,324, 87,74% kênh trùng và 95,67% lệch không quá một mã.

**CANDIDATE.** Trong `spatial.js`, tách trường vân đã có của v2 thành `paperRelief` và giữ thứ tự phép tính. `paperScreen` ước tính màu giấy trước Brightness/Contrast từ mức nâng trên vùng tối của B. Dùng một phép biến đổi liên tục quanh trung điểm cho mọi Contrast. Cụ thể, lấy trường vân cộng tông giấy và Brightness, trừ 0,5, nhân Contrast, cộng lại 0,5 và giới hạn miền [0,1]. Sau đó Screen lên nguồn lấy mẫu và trộn bằng Amount. Không có điều kiện theo preset, ảnh hoặc giá trị Contrast riêng. Distortion dùng hai tap đối xứng trên nguồn với alpha, độc lập khỏi transfer giấy. Đây là xấp xỉ phần lan ở cạnh, không xác nhận sampler native.

- C full đạt 87,11% kênh trùng, 95,81% lệch ≤1. So với mô hình phẳng, số kênh exact giảm nhẹ nhưng MAE và sai số mép cải thiện. Trên cạnh mạnh MAE kênh G giảm từ 5,48 xuống 4,91. Viền áo và chữ vẫn đều hơn ảnh hãng.
- B có mức giấy đo ở vùng tối 0,0749 / 0,0506 / 0,0335. V3 full 0,0741 / 0,0493 / 0,0332. Vân nền tối vẫn nhẹ. RMS chênh lệch ngang trên trường giấy kênh G là 0,0221 ở native, 0,0177 ở v2 full, 0,0176 ở v3 full và 0,0247 ở v3 direct. Không xem mức giảm MAE nhỏ của B là cải thiện toàn bộ texture.
- Kiểm chéo bộ cũ ở đúng mức 1,56. Paper riêng #13 full MAE 3,726 → 3,654, direct 3,916 → 3,732. Cho #6 qua Paper rồi so #5 đạt 4,504 → 4,272. Đây là ảnh khác đã dùng ở vòng trước. Không thay Echo thật. Echo đầy đủ vẫn giữ MAE 7,8075056 và cả hai hash đã duyệt.
- Ramp, màu phẳng, alpha và cạnh kiểm local với Contrast 0, 0,01, 0,5, 1, 1,56, 2 và 3. V3 có thể kẹp phần giấy về 0 ở Contrast cao. **BLOCKED_REFERENCE** cho hình dạng đường cong giữa và ngoài hai mốc, đặc biệt mức cao. Cần thêm PNG trên cùng ramp/edge ở Contrast 0,5, 1, 2, 3, giữ các thông số B, sau đó tách Brightness âm/0/dương và Distortion 0/1 với cùng TextureScale. Chưa có texture hay trạng thái ngẫu nhiên đồng nhất.

## Noise v2

Mức hạt bằng RMS của residual Y và R−G. Y dùng trọng số 0,2126/0,7152/0,0722 trong RGB mã hóa. Dùng D−A cho native, cùng base ở kích thước đo cho Raster. Không so vị trí từng hạt.

|Đường|RMS Y|RMS R−G|
|---|---:|---:|
|D−A|4,572|3,450|
|v2 render trực tiếp 576×720|4,582|3,490|
|v2 render 736×920 thu bilinear|3,146|2,417|

**VERIFIED.** Size 0,5 trong `fineNoise` vẫn dùng pitch 1 pixel, hệ số dưới pixel điều chỉnh biên độ. Khi đổi kích thước đầu vào, mỗi tọa độ mới đi vào trường noise theo lưới pixel đích. Hai ảnh đều có cạnh dài ≤960, trong stack solo không có Star Glow, nên worker không thu proxy. Ở cùng kích thước, ảnh preview hoàn chỉnh và PNG cùng RGBA. Ảnh full thu về 576 là phép đo bổ sung bên ngoài app.

Ở seed 27, RMS Y trước resize là 4,586. Lấy mẫu nearest để kiểm soát còn 4,580, bilinear còn 3,146. Nearest chỉ dùng kiểm định. Với hai mẫu có tương quan ρ và pha t, hệ số phương sai là (1−t)² + t² + 2ρt(1−t). Lấy trung bình các pha từng trục rồi căn tích để ước tính hệ số RMS. Kết quả dự đoán 0,6847, đo được 0,6859. Hai seed 41 và 103 cũng lệch dưới 0,003 về hệ số. Tương quan ngang/dọc tăng từ xấp xỉ 0,056/0,053 lên 0,140/0,144 sau thu. Hiện tượng phù hợp với lọc bilinear. Không có bằng chứng về lỗi export làm mất hạt.

**Giới hạn.** MAE nhỏ hơn sau thu do hạt yếu hơn, không đại diện cho fidelity. Ở nền tối Y<32, native đạt 2,91/2,27 và v2 direct 2,90/2,19. Ở Y từ 96 đến dưới 128, native đạt 7,94/5,81 và v2 direct 8,23/6,24. Có sai số theo vùng sáng, đặc biệt chroma. Không tăng gain. Test phẳng kiểm Amount 0/0,5/1, Size 0,5/1/2, Chroma 0/0,7, seed, Floor và từng trọng số vùng tại xám 32, 128, 216. Cần thêm native cùng input ở 736×920 và 576×720, tách Amount, Size, Chroma và từng vùng sáng một biến mỗi lần, có lần lặp để ước lượng biến thiên. Không suy ra thứ tự resize của hãng từ D.

## Tái lập

Unit không cần dữ liệu riêng. Lệnh private cần đúng 5 file mô tả trong [fixtures.js](../../../tests/white107/fixtures.js) và bộ Echo cũ. Ảnh đầu ra chỉ ghi trong thư mục bị Git bỏ qua. Lệnh measure không dùng cờ tạo baseline khi chạy trên bản sửa. Dùng bản snapshot từ commit đã ghi để kiểm các consumer.

```sh
npm test
npm run build
npm run e2e
npm run offline
npm run qa
node tests/white107/measure.js
node tests/white107/diagnostics.js
node tests/white107/browser.js
node tests/white107/gallery.js
node tests/white107/try.js
node tests/operators/echo.js
mkdir -p .private/white107/base
git archive b5cee1b app/src | tar -xf - -C .private/white107/base
node tests/white107/consumers.js
```

## Nghiệm thu local

- 173 unit qua. Build, browser E2E, offline và QA tuần tự qua. 663 cặp worker/PNG trên 3 ảnh trùng RGBA. Kiểm chart/holdout và A→B→A cho 221 ID. Run riêng `.private/white107/white107-144627/`, không đưa ảnh thử lên Git.
- 54 preset tham chiếu có Paper White hoặc Noise ngoài Echo. Không thay đổi graph. So renderer tại b5cee1b với bản mới mở graph cũ trên 3 fixture, 162/162 khớp RGBA. Replay bổ sung 672 ca lịch sử theo bài OP106, bao gồm ba đường Teal, BridglandDamnman và 6 project mẫu, qua. Không thay golden của Echo.
- Chrome offline, 14 lần save project và tải PNG qua hai đường phân giải, gồm Reset và Undo. So RGBA sau decode với canvas full và Node tại cùng kích thước, tất cả trùng. Thử riêng [công thức v3](../../../.private/white107/White-v3-test.preset.json) qua Effects → Presets → Load trên ảnh gốc. PNG xuất lại trùng B3-full. Preset chỉ chứa 1 layer, không chứa ảnh, không nằm trong catalog. File cần bản Raster mới đọc được marker 3. Reset trở về revision chuẩn. Không dùng file có layer thử nghiệm để ghi đè bản dự án cũ.
- Mã nguồn thay đổi ở `app/src/graph.js` và `app/src/spatial.js`. SHA-256 HTML `4aaf2e12bdea14125fefc05b5339ee2fd311f03d9fcbc0b6a7dd74ebac333d06`. Lock cập nhật hai SHA engine, hash catalog giữ nguyên. Không chạy CI hoặc 4K.
