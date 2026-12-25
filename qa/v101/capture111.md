# CAP111 · Font, material và Noise

## Receipt và Marathon

VERIFIED trên hai checkout từ git archive 9c9d1d9 và 65f70d7, cùng @napi-rs/canvas 1.2.1, cùng inputs của tests/operators/contract.js, render sau pack/unpack. Linux ARM64 Debian kernel 6.12.117, Node 24.22.1, 1 CPU, DejaVu 2.37. Cả 25 graph White × 2 khớp giữa hai commit trong Linux. Kết quả tương tự trên Mac. So chéo hệ điều hành có 2 ngoại lệ. Dưới đây là tiền tố SHA-256 RGBA trên fixture 37×31 có alpha.

| Graph | Prefix | macOS | Linux |
|---|---|---|---|
| Receipt | 1 Motion Blur | 244d99ff9d19 | 244d99ff9d19 |
| Receipt | 2 Text | 657900db48e6 | 85042fb46112 |
| Receipt | 9 full | 217168126dca | a01be67f97ee |
| Receipt | full bỏ Text | c811d53752b9 | c811d53752b9 |
| Marathon | 11 trước ASCII | 5814871d5df2 | 5814871d5df2 |
| Marathon | 12 ASCII | 98ecaac52f95 | dd3563a46b22 |

Trong cùng Linux tắt tự nạp font và đăng ký alias monospace riêng từng process, Receipt full chuyển từ a01be67f97ee với DejaVuSansMono sang 93270ded7d53 với DejaVuSerif ở cả hai commit. Sai giả định golden dùng chung font. Không thấy regression CAP110 trên bộ này. Chưa đảm bảo các máy có font hoặc trình raster chữ khác cho cùng RGBA.

Test giữ golden gốc trên Mac và các graph độc lập font. Hai graph phụ thuộc glyph kiểm thêm hash recipe, kết quả render thật trước/sau lưu trên chính host và kết quả cả stack với fillText kiểm soát từ 9c9d1d9 trên cả hai host. Fixture hình chữ nhật chỉ kiểm tác động qua compositing và downstream, không kiểm thẩm mỹ glyph. Không thay font của app.

## Backlog material dependency · Paper Scan

**BLOCKED_ASSET**. Giữ v3/v4/v5 là candidate. [CAP110](capture110.md) chỉ xác định phụ thuộc preview vào JPEG. Không đảo nhãn White/Black từ filename, không điều chỉnh transfer hoặc distortion. Giữ marker Echo v2 và project đã lưu.

Khi có quyền dùng material, tách bộ nạp khỏi phép xử lý trong đường asset hiện có. Khóa ID và version, nguồn và giấy phép, SHA-256, kích thước giải mã, không gian màu, alpha, quy ước UV, repeat/edge, filter và scale. Resolver xác nhận fingerprint trước khi đưa bitmap bất biến vào operator. Cache key chứa identity và sampling. Không có quyền hoặc thiếu file thì báo thiếu và yêu cầu relink. Không suy mode từ tên, không tự thay texture của project cũ. Đo cùng asset trên flat/ramp/edge ở hai cỡ, tách field, transfer, composite và displacement trước khi xét revision mới. Đây là backlog, chưa thêm loader.

## Noise · nguồn và state

- **VERIFIED · Network**. Playwright kết nối Chrome QA 159.0.8154.113 qua CDP, metadata từ trước navigation, không đọc body. Hai lượt cache tắt/bình thường ghi 25 phản hồi ảnh lúc mở, 2 lúc upload và 21 khi scroll. Hai JPEG noise.jpg và noise-orig.jpg là ảnh DOM, lần lượt 26.570 và 44.164 byte truyền lượt lạnh, 0 byte lượt ấm. Hover, Add và 5 lần đổi Amount/Size/Chroma không sinh request mới.
- **PREVIEW_ONLY**. Ba tab độc lập, chặn cả hai JPEG trong tab giữa, xác minh cả hai request bị chặn. SHA-256 RGBA preview 384² giống nhau giữa ba tab ở cả bốn trạng thái Base, Amount 1,25, 0 và 1,25. Tiền tố lần lượt c70f5d3d, 55a7ec4e, c70f5d3d và 55a7ec4e. Phép này dùng default Add cho các field khác.
- **HYPOTHESIS**. Hai JPEG không cần cho preview đã thử. Trường hạt sinh theo tọa độ là lựa chọn triển khai độc lập hợp lý. Chưa loại trừ asset nạp sẵn, đóng gói hoặc đường export khác. Không xác nhận công thức hãng.
- **SOURCE**. Native Add đọc được Amount 0,90, Size 1, Floor 0,02, Chroma 0,80, Shadow 1, Mid-tone 0,50, Highlight 0,80, Speed 0. Size từ 0,5–3 bước 0,01, khác miền Raster 0,5–12 bước 0,5. Không đổi Add hoặc UI.
- **VERIFIED · PNG Free**. 9 lượt mới hoàn tất, gồm 6 Noise 512², Base + 2 Noise 256². Base 512 dùng lại CAP108. Cùng chart, crop full, một layer Noise bật, Normal 100%, không mask, Speed 0. E lấy setting Echo với Amount 1,25, Size 0,5, Floor 0, Chroma 0,46, Shadow 1, Mid-tone 0,5, Highlight 0,8. Đối chiếu cả number và range, lưu hash trước/sau xuất, xác nhận file mới, SHA và decode. Seed 27 chỉ của Raster, seed/frame hãng UNKNOWN. Loại toàn dải dưới từ y=416 hoặc 208. Base khớp RGBA nguồn trong ROI.

## Số đo độc lập trên residual so với Base

Các ô là RMS độ sáng Rec.709 / RMS R−G / tương quan ngang lag 1 chưa trừ trung bình. Đơn vị kênh 0–255, lag không đơn vị. Gray gồm 16 ô ở y=80–175 trên 512, thu tọa độ theo tỷ lệ ở 256. 512 dùng lập mô hình, 256 kiểm lại. Đây là thống kê của texture, không so vị trí pixel ngẫu nhiên.

| Cỡ và thay đổi duy nhất so với E | Native | Echo v2 | Candidate v3 |
|---|---|---|---|
| 512 E | 6,47 / 4,76 / 0,04 | 6,70 / 5,05 / 0,06 | 6,47 / 4,79 / 0,05 |
| Amount 0,63 | 2,55 / 1,90 / 0,04 | 3,38 / 2,57 / 0,06 | 2,55 / 1,92 / 0,05 |
| Size 1 | 4,15 / 4,85 / 0,57 | 13,39 / 10,08 / 0,06 | 4,48 / 4,81 / 0,50 |
| Size 2 | 4,81 / 5,16 / 0,78 | 13,36 / 10,13 / 0,52 | 4,38 / 4,85 / 0,79 |
| Chroma 0 | 11,07 / 0 / 0,04 | 7,10 / 0 / 0,06 | 11,00 / 0 / 0,05 |
| Mid-tone 0 | 3,15 / 2,33 / 0,04 | 4,81 / 3,64 / 0,06 | 2,71 / 2,02 / 0,05 |
| 256 E | 6,50 / 4,83 / 0,05 | 6,68 / 5,07 / 0,04 | 6,45 / 4,81 / 0,03 |
| 256 Size 2 | 4,93 / 5,07 / 0,78 | 13,73 / 9,99 / 0,55 | 4,28 / 5,00 / 0,77 |

**Nguyên nhân local đã xác minh** trong app/src/tone.js, fineNoise. Size 0,5 và 1 dùng cùng pitch 1 nhưng nhân khác biên độ. Trên 1 lấy nguyên ô bằng floor. Native tăng tương quan ở cả hai trục và không tăng gấp đôi RMS. Amount v2 tuyến tính, tỷ lệ đo được 0,394 khi nhân Amount với 0,504. Trọng số bậc hai vẫn cho shadow/highlight đóng góp ở xám giữa khi Mid-tone 0. Native không còn hạt ở các bậc 102,119,136,153. Chroma 0 cho R−G bằng 0 trên xám, nhưng trên patch màu R−G đạt 6,15 so với v2 0,21 và v3 6,98.

**Candidate**. Marker 3 opt-in cho Noise trong graph.js. correlatedNoise lọc trường ngẫu nhiên tách hai chiều, chuẩn hóa năng lượng kernel, giữ bộ đệm vòng theo số hàng. Tách field chung khỏi field từng kênh, đáp ứng theo headroom từng kênh, trọng số vùng sáng có khoảng giữa độc lập. Các hệ số là xấp xỉ thống kê. Số mũ Amount 1,36 ước từ đúng 2 mức. Không có nhánh theo preset, ảnh hoặc seed native.

| Ảnh thật, RMS Y / R−G ngoài watermark | Native | v2 trực tiếp | v3 trực tiếp | v2 full rồi thu | v3 full rồi thu |
|---|---|---|---|---|---|
| Echo #11 − #12, 1113×1483 → 540×720 | 6,64 / 5,14 | 6,79 / 5,33 | 6,54 / 5,25 | 4,65 / 3,68 | 4,46 / 3,60 |
| Holdout D − A, 736×920 → 576×720 | 4,57 / 3,45 | 4,58 / 3,49 | 4,36 / 3,37 | 3,15 / 2,42 | 2,97 / 2,32 |

Hai ảnh cũ được kiểm riêng, không có readback mới. ROI y < 572. Thu bilinear theo tâm pixel trước hoặc sau operator. Cả hai bản mất năng lượng cao tần khi thu sau. Hãng xử lý Noise ở độ phân giải nào vẫn chưa xác minh. **Không promote**. V3 tốt hơn trên chart về Size và các biến thể đã thử, còn hụt ở Size 2, Mid-tone 0 và holdout. Không đổi Echo hay thứ tự resize. Cần thêm PNG solo cùng nguồn xuất ở nhiều cỡ, Amount trung gian và cao, Size phân số, Chroma 1, Floor, Shadow/Highlight riêng. Chưa xác minh hiệu năng ảnh lớn của v3.

## Hồi quy và cách chạy lại

- Unit Linux ARM64 và macOS đều 188/188. Linux chạy Node 24 trực tiếp trong VM local. Chưa chạy GitHub Actions Ubuntu x64. Không sửa qa/v101/operators/baseline.json. Trong lock.json chỉ thay SHA nguồn graph/tone và timestamp.
- 39 preset có 42 instance Noise và 3 look Teal, pack từ 65f70d7 rồi mở bằng bản sửa. So từng byte trên 32×24, 37×31 alpha và 48×35, đạt 126/126. Cả 24 kết quả Noise v1/v2 của 8 ca chart và 2 ảnh thật ở hai chiều resize giữ nguyên. Echo #5 trên đường full rồi thu giữ SHA RGBA 54abdc3b… và MAE RGB 7,8075056 so với PNG native ngoài watermark.
- Build, E2E web, offline và 10 PNG tải thật từ Chrome offline qua, gồm v2/v3, Size 2, Reset và Undo. Mỗi lần kiểm graph lưu, preview, PNG giải mã và buffer engine. Build SHA-256 2ebac6331cc609a47998dfd8b75573cebd00a96bd8718b8dd5f35c1c76e96692.
- Test nhỏ không cần PNG riêng dùng sai số tuyệt đối RMS Y < 0,8, RMS R−G < 0,5 và lag ngang < 0,1 trên ROI đã nêu. Đây là giới hạn hồi quy cho candidate trên chart. Không dùng làm điểm fidelity.

~~~sh
node --test --test-concurrency=1 tests/{capture108,capture110,noise111,white107,echo105}.test.js
# Các lệnh sau cần bộ private. Không truy cập Effect.app.
node scripts/capture/study111.js 512 check
node scripts/capture/study111.js 256 check
node scripts/capture/measure111.js
node tests/white107/browser.js --noise111
~~~

Manifest gốc trong .private/capture/noise111-{512,256}/ và Base tại white-d0/. So sánh và log local trong .private/cap111/, xem 8d0c18a19f0ffe59/35f61fe09b53f8fe/results.json, browser.json, consumers.json, linux-before.log, linux-font.log, linux-final.log, mac-font.log và các tệp Network. Script đo yêu cầu thêm .private/echo105/after.json và bộ ảnh Echo105, White107.

Khi cần quan sát lại trên profile QA Free đã được cấp phép, dùng lần lượt node scripts/capture/network.js --noise và node scripts/capture/dependency.js --noise. Lệnh study111.js với run thay check chỉ xuất ca còn thiếu chưa có attempt. Không tự retry trường hợp tải không rõ trạng thái.

**QA local chuẩn**. RASTER_PARALLEL=0 npm run qa qua. 663/663 so preview với PNG tại ba fixture, 894 cặp control có phản ứng và lặp ổn định. 221 graph qua encode/decode trên hai ảnh và phục hồi A/B/A. Các dòng inspect trong qa.log có default hoặc preset không đổi pixel ở một số fixture, gồm Curves, Frame drop và Strobe. Các dòng này không tính là bằng chứng fidelity. Báo cáo thông thường có 0 PNG hãng cùng state, tách riêng phép đo CAP111. Lưu run tại .private/cap111/cap111-local/.
