# CAP116 · Dither v4 và profiler QA

**Quyết định** — Dùng Oblique 256 (P3) và Clustered print (P21) khi giải mã setting đã quan sát cho preset mới. Giữ hai mode lịch sử cho project và preset đã lưu. Giữ Adaptive, Random, alpha đích và registry v4. Chưa thể xếp toàn bộ Dither vào nhóm đạt. Các kết luận dưới đây áp dụng cho Dither solo.

Mốc đối chiếu `52ca8829ddfb77ad4c4e148dcc140d3e04b21108`. Bản local chưa commit. SHA-256 của Raster.html là `448cb36df2c35a64d29c5f8f880880be09a201a26e252d2a2b0c2368721d07ba`.

## Xem ở 100%

[60 bảng ảnh native và Raster](../../.private/cap116/proof/index.html) · [Graph, SHA, ROI, thời gian và sai số từng ca](../../.private/cap116/proof/metrics.json) · [Regression](../../.private/cap116/consumers.json) · [Benchmark](../../.private/cap116/perf.json). Các link này chỉ hoạt động trên máy có kho QA. Xem PNG ở 1:1, chuyển nền đen/trắng để kiểm alpha. Native, bản ghép chứa native, ảnh người dùng và profile trình duyệt chỉ ở `.private`.

Bên trái CAP115, bên phải CAP116. Trên là P3, dưới là P21. Mỗi hàng gồm xám 128 và thang xám 96–159. Ảnh dưới do hai mode của Raster render trên chart tự tạo, không chứa pixel từ hãng.

![So sánh vân xiên và cụm mực ở độ phân giải gốc](dither116.png)

| Ca solo | RGB MAE /255 trước → sau | Kết luận và ảnh cục bộ |
|---|---:|---|
| [P3 chart](../../.private/cap116/proof/dither115-patterns-p3.png) | 6,258 → 0,054 | Lệch 45 pixel. Strength 1 khớp ROI trên chart riêng. |
| [P3 thang xám](../../.private/cap116/proof/dither116-bands-oblique.png) | 99,801 → 0,819 | Hết trôi pha tích lũy, còn 684 pixel, tập trung quanh ngưỡng. |
| [P3 Portrait7](../../.private/cap116/proof/dither116-photo-oblique.png) · [ảnh thật](../../.private/cap116/proof/dither116-hold-oblique.png) | 8,854 → 0 · 4,144 → 0,0008 | ROI_EXACT trên minh họa, ảnh thật lệch 1/329.472 pixel. Đạt thị giác ở hai ca này. |
| [P21 chart](../../.private/cap116/proof/dither115-screen-p21.png) · [thang xám](../../.private/cap116/proof/dither116-bands-dots.png) | 4,643 → 1,906 · 12,422 → 2,778 | Cụm mực đúng pha hơn, một số điểm đóng/mở lệch trên ramp. Strength 1 còn MAE 1,432. |
| [P21 Portrait7](../../.private/cap116/proof/dither116-photo-dots.png) · [ảnh thật](../../.private/cap116/proof/dither116-hold-dots.png) | 1,463 → 0,075 · 1,189 → 0,413 | Còn 8 và 534 pixel. Thấy rõ cải thiện ở hàng chấm sát nền, còn khác quanh nét áo. |
| [P21 Crystals, astronaut](../../.private/cap116/proof/dither115-field-dots.png) | 6,495 → 3,023 | Còn lệch màu tại rìa cụm và các vùng hạt tối. Chưa xác nhận parity nhiều màu. |
| [Gameboy trên ảnh thật](../../.private/cap116/proof/dither115-photo-game.png) | 0,025 → 0,025 | Giữ 4 màu và pitch. Hai ca chart ROI_EXACT, astronaut còn 64 pixel. |
| [Adaptive 4 trên Portrait7](../../.private/cap116/proof/dither116-photo-adaptive4.png) · [ảnh thật](../../.private/cap116/proof/dither116-hold-small.png) | 41,559 và 31,252, giữ v4 | Mảng màu thay đổi rõ. Dùng đúng swatch panel để chẩn đoán còn 7,699 và 11,512. |
| [317×257 có alpha](../../.private/cap116/proof/dither116-odd-screen.png) | 5,924 trên đen, 6,484 trên trắng | Còn khác alpha, đặc biệt ở nét mảnh. |

## Nguồn, phạm vi và cơ chế

- Playwright trên Chrome QA Free 159.0.8154.113. 26 PNG CAP115 tái xác nhận, 34 mới gồm 16 pattern còn thiếu, 3 ca lẻ/alpha, 4 cô lập, 4 Portrait7, 3 chart đa bậc và 4 ảnh thật. Full crop, 1 layer Normal 100% bật, không mask, trừ base không layer. Seed/frame native chưa khóa, Raster Seed 27 cho phép thử Random. Kiểm input SHA, readback trước/sau, biên nhận mới, PNG SHA, kích thước, RGBA giải mã. Đo toàn chiều rộng và bỏ 96 dòng cuối, riêng ảnh thật 576×720 bỏ 148 dòng. Không dùng screenshot làm chuẩn.
- 60 file gồm 58 ca so được, một base và một P2 chưa có đối ứng. Trong 58 ca có 14 ROI_EXACT, 9 giảm MAE, 21 giữ nguyên dù còn lệch, 14 mode mới xấp xỉ. 43 ca có phiên bản trước, trong đó 34 giữ nguyên RGBA và 9 cải thiện MAE. Không xác minh full stack native. P4 là mode mới khớp ROI. Chỉ dùng ROI_EXACT khi từng byte RGBA trong vùng đo trùng.
- P3 cũ tích lũy sai pha theo chiều ngang. Dò 127 tần số mỗi trục trên nền phẳng cho đỉnh ở 119 và 43 chu kỳ/256 px, bản cũ 120 và 43. Mode mới dùng pha nguyên theo tọa độ ô, 256 bậc. P21 dùng ô 8×8 chia thành bốn cụm 4×4 luân phiên tăng và thu, xếp theo bán kính và góc. Xám 128 cho 51,5625% trắng và tương quan lag 1 hai trục khớp mẫu. Chưa suy ra toàn bộ thứ tự chuyển bậc. Không dùng ảnh thật để fit hai mô hình.
- [P0](../../.private/cap116/proof/dither116-bands-random.png) ở xám 128 cho tỷ lệ trắng 51,07% native và 50,90% Raster. Tương quan lag 1 ngang/dọc lần lượt +0,0043/−0,0024 và +0,0023/−0,0008. Pha hạt khác. Giữ mô hình hiện tại. [P2](../../.private/cap116/proof/dither116-sweep-p2.png) có cấu trúc không khớp hai thử nghiệm nhiễu xen kẽ và pha tuyến tính đơn. Chưa map. Cần vùng phẳng nhiều mức và lặp cùng state để tách tính tuần hoàn khỏi ngẫu nhiên.
- 23/23 index đã có PNG. 22 có mapping. Ngoài các mode đã có, P4 là Bayer 2. P7–16 là các dải và đan chéo, P18–20 và P22 là các lưới chấm. 14 mode xấp xỉ mới lệch MAE 0,254–1,159 trên chart đơn sắc. Chưa chứng minh trên ảnh màu hoặc Strength khác. Tên mô tả của Raster, không phải tên hãng. P1/5/6 giữ Bayer 16/4/8. P17 còn 160 pixel lệch trên chart.
- **Adaptive** sai ngay tại trích màu. Hai cách thay ưu tiên chia cụm bằng phương sai không trọng số và độ rộng thuần đều đẩy chart 4 màu từ 12,47 lên 27,35. Với 18 màu, astronaut từ 15,56 lên 17,77/15,78 và holdout từ 18,43 lên 18,90/26,56. Dừng hai hướng. Giữ nguyên resolver. Cố định swatch trên holdout 18 màu hạ MAE còn 12,24. Phần dư gồm yếu tố pha và chọn màu chưa cô lập. Cần patch tỷ lệ màu có kiểm soát, readback sau đổi nguồn và Strength 0 với cùng swatch.
- **Sampling** trên ô 4 px. 64 hàng đục đầu tiên kể cả cột 316 trùng khi Strength 0, lệch 192 pixel khi Strength 2. Ở cả hai ca, giữ alpha đích lệch 3.408/51.037 pixel. Lấy trung bình alpha 2×2 giữa ô và kẹp biên dự báo đúng alpha toàn ROI. Base không lệch alpha, RGB ẩn khiến MAE thô 11,42 nhưng composited chỉ 0,034. PNG đục không kiểm được quy tắc này. Chưa đổi v4 vì sẽ lấp hoặc làm mất nét trong suốt. Cần xác minh thêm pitch 2/8, màu bán trong suốt và viền cuối theo chiều dọc bị watermark che.
- **Mapping** được thay tại shared resolver. 7 slot thuộc 6 preset mới đổi Pattern, gồm Scribble, Blue Steel, Grunge Dither, Faded Copy, Vintage Poster và Bvel Wave (1 P3 tắt, 1 P21 bật). Không sửa recipe hay thêm bù màu. 10 preset Dither khác giữ nguyên. Chưa có reference đồng trạng thái cho texture của Faded Copy.

## Profiler và chi phí

`profile.js` đọc control theo thứ tự và instance, input, thuộc tính widget, màu, giá trị Add và thay đổi schema. Chỉ dò tự động trường số có thể đọc lại. Widget đặc thù và các mode chưa chọn cần adapter hoặc phép thử riêng. CLI preview độc lập, export vẫn qua adapter có xác nhận state. Pilot Dither với 7 tổ hợp phủ hết cặp của lưới 24 tổ hợp, 4 lần thấy thay đổi Palette so với Add, 10,666 giây. Add là Adaptive 18, P0, distance 2, Strength 2, Gamma 1,6, pixelStep 2. [Phiếu preview](../../.private/capture/profiles/1798164691873-dither.json). CDP chỉ ghi metadata. Phiên sweep ghi 29 request có tên asset lúc Add gồm ảnh thẻ. Không có tên tài nguyên mới qua bộ lọc lúc chỉnh. Chưa loại trừ dữ liệu đã nạp trước.

Chờ readback và hai ảnh canvas ổn định qua frame, đây là tín hiệu sàng lọc. Nghe download và thay đổi thư mục, xác thực timestamp, tệp, hash, kích thước và state. Không nhận file cũ làm lượt tải mới. Lượt chạy lại 60 ca không tải thêm. Thử thêm P0 qua panel thật và manifest mới, tái dùng đúng SHA cũ, thư mục download không đổi. Sau khi thay chờ cố định của upload/Add bằng kiểm trạng thái ở đường profiler, lượt này mất 1.798/374/359 ms cho mở/Add/chỉnh và tái dùng. Đây là một lượt, chưa kết luận mức tăng tốc.

| Khâu trong 6 phiên capture | Tổng |
|---|---:|
| Mở/upload, Add và đọc default | 13,073 s + 7,337 s |
| Chỉnh và xác minh 34 state | 9,314 s, gồm 7,134 s đợi ổn định |
| Download | 5,735 s |
| Từ bắt đầu chỉnh đến ghi nhận, bao gồm hai dòng trên | 16,958 s |
| Replay 60 file và tạo bảng ảnh | 6,229 s, gồm 0,845 s xác minh, 2,037 s render và 1,611 s xử lý PNG/đo trên 110 biến thể |

M3 Max, Chrome offline, một worker, ảnh thật 1536×2048, Monochrome 2 màu, pitch 1, Strength 2. Cold một lượt, các cột khác trung vị 5 lượt sau làm nóng, đơn vị ms. Draft 512×683. Đo round trip, không tính ghi đĩa.

| Pattern | Cold | Draft | Full sau chỉnh | Cache | Encode từ full | Render lại + PNG |
|---|---:|---:|---:|---:|---:|---:|
| Oblique cũ | 337,5 | 11,9 | 86,3 | 0,9 | 109,3 | 201,6 |
| Oblique 256 | 283,8 | 12,8 | 56,0 | 0,9 | 107,3 | 165,9 |
| Staggered dots cũ | 298,0 | 8,1 | 64,2 | 1,0 | 107,1 | 180,5 |
| Clustered print | 279,8 | 13,1 | 54,9 | 0,9 | 106,0 | 162,4 |

Việc chọn sampler một lần mỗi layer và tính sẵn ô lặp giảm full P3/P21 từ 128,9/128,4 ms ở bản thử đầu. So với mode cũ, draft mới chậm hơn 0,9/5,0 ms trong lượt này. RGBA 4 benchmark và các biến thể trong bảng ảnh giữ nguyên qua tối ưu. Full, PNG lấy cache và PNG tính lại trùng sau giải mã.

## Kiểm lại

54 test chọn lọc qua, 18 PNG Chrome offline trùng canvas đã ổn định. 16 preset Dither cộng Echo và ba Teal, 3 fixture 32×24, 37×31 alpha và 48×35. Mở graph cũ trùng CAP115 cả 60 lần. Graph mới lưu/mở khớp cả 60 lần. Chỉ 18 lượt fresh của 6 preset trên đổi hình. Lock được kiểm khi hoàn nguyên duy nhất các option Pattern và mapping slot trong bộ nhớ trước khi ghi hash mới. Không thay golden ảnh. Không chạy CI hoặc render toàn catalog.

```sh
npm run build
node --test --test-concurrency=1 tests/{capture108,capture116,v9,semantic104,capture110,noise114,dither115}.test.js
node --test --test-concurrency=1 --test-name-pattern='Dither|Adaptive|[Pp]alette|[Ss]watch|[Gg]amma threshold|dispatch honors|factory cannot|Gameboy|[Rr]eceipt' tests/{v6,v8,v10,v101,fidelity101,operators106}.test.js
node tests/dither115-browser.js
mkdir -p .private/cap116/head
git archive 52ca882 app/src package.json | tar -x -C .private/cap116/head
node tests/dither116-replay.js
# Cần kho QA cục bộ, không mở Chrome hãng
node scripts/capture/measure116.js --example
node tests/noise112-perf.js --dither116
# Chỉ khi có profile Chrome QA đang mở. Lệnh đầu chỉ preview.
node scripts/capture/profile.js Dither '{"color count":[4,18],"pattern type":[0,3,21],"dither strength":[1,2],"pixelStep":[1,3]}'
# Cần 8 series CAP115. Chỉ export ca còn thiếu.
node scripts/capture/study116.js sweep odd isolate photo bands hold
```
