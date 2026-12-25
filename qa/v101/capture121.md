# CAP121 · Paper Scan

**Giữ v6 để nghiệm thu riêng.** Hai mode đã tái tạo đúng vị trí, màu và thang vân trên các ca giấy tĩnh. Ảnh thật gần mẫu khi soi 1:1. Ở độ méo cao còn thấy khác răng cưa trên cạnh thẳng, đặc biệt các vạch mảnh. Chưa đổi Add, Reset, factory, preset cá nhân hoặc Echo. Baseline `ab8fb4d096372b234dd3a74994e55dceefa74c23` trên main, thay đổi local, engine `ff598b396010`. [Raster offline](../../Raster.html) SHA-256 `496ee63b56f550b2f6e6d138dd3ce57770f9c150a6af2e8bd3e81aa5671619fb`.

**Duyệt tại máy QA** · [Ảnh thật 1:1](../../.private/cap121/ff598b396010/photos.png) · [Chart 1:1](../../.private/cap121/ff598b396010/comparison.png) · [White v6](../../.private/cap121/ff598b396010/light.preset.json) · [Black v6](../../.private/cap121/ff598b396010/dark.preset.json) · [Manifest và kết quả từng ca](../../.private/cap121/ff598b396010/results.json). Đọc ảnh từ trái sang phải theo thứ tự Effect.app, Raster chuẩn hoặc Echo đã duyệt, v5 và v6. V5 Black vẫn là kernel chuẩn. Các dòng giảm kích thước dùng đường direct trong ảnh. Hai file thử chỉ có công thức. Dùng Open với một file khi stack trống. Reset trả về operator chuẩn.

## Material và phép thử cơ chế

Quyền sử dụng hai file theo xác nhận của chủ dự án trong CAP121. Đã nhận đúng hai phản hồi JPEG khi Add Paper Scan qua Chrome QA 159.0.8154.113, Free, Playwright. [Biên nhận](../../.private/cap121/source.json). Không đọc mã, shader hay asset khác. JPEG nguyên bản ở `app/src/paper/`, nhúng vào worker offline, không tải từ Effect.app khi dùng Raster. Quyền sử dụng trong project không hàm ý giấy phép mở.

| Mode UI → tên Raster | Nguồn 2782×3840 | SHA-256 | Composite đã đo |
|---|---|---|---|
| 0 → White | [black-paper-texture.jpg](https://effect.app/effects/black-paper-texture.jpg) · 998.724 byte | `3734d902c7f310a159992a98c241184b0ccd8fc2b263c56c3adb879c9bec4601` | Screen |
| 1 → Black | [white-paper-texture.jpg](https://effect.app/effects/white-paper-texture.jpg) · 856.565 byte | `fe9abd49d25a656186152e9fea5eab8a504944858e61235c5711d08b3c5b0d0e` | Multiply |

- **Nguồn sai lệch** · CAP107–110 đã phân biệt xử lý vân và nguồn, CAP110 chặn từng JPEG ở preview. V5 vẫn dùng vân thủ tục. Giữ phép chuyển màu v5 và thay trực tiếp bằng ảnh gốc nội suy bilinear ở B0 cho MAE 3,274, còn tệ hơn 1,890 của v5. Sau lọc đa độ phân giải đạt 0,086. Có ảnh đúng vẫn cần bộ lọc đúng.
- **UV và lọc** · Kiểm chart 512, 256 và chân dung. Tại Scale 2, so trường G với giảm mẫu lần 2 được tương quan 0,990 White, 0,994 Black khi phóng quanh tâm. Phóng từ góc cho −0,067 và 0,054. Ảnh chữ nhật CAP107 ở vùng tối phẳng cho 0,995 khi dùng UV từng trục, còn 0,21–0,30 khi kéo một trục 0,8 hoặc 1,25 lần. V6 dùng tọa độ tâm pixel, phóng quanh 0,5, nội suy hai tầng lân cận của log2(max(2782/w, 3840/h)/zoom). Mỗi tầng giảm một nửa, giữ tọa độ chuẩn hóa khi chiều lẻ. Đây là mô hình thử nghiệm Raster, chưa xác định implementation native.
- **Biên** · 4.026 mẫu kênh/mode ở mép trên, trái, phải còn trong ROI. Clamp/repeat cho MAE White 0,135/0,416 và Black 0,120/0,260. Chọn clamp. Chưa có bằng chứng cho UV xa ngoài ảnh. Texture Scale hãng 1–3, slider Scale riêng Raster giữ 35 trong mọi phép so. [Kết quả biên](../../.private/cap121/margin.log) · [UV](../../.private/cap121/uv.log).
- **Màu** · Trên RGB mã hóa, tính riêng từng kênh giấy bằng clamp(0,5 + Contrast × (texture + Brightness − 0,5)). Sau đó Screen hoặc Multiply lên nguồn đã dịch, trộn theo Amount. Ở B0, ép cả ba kênh bằng G cho MAE 0,969 thay vì 0,086. Không lấy mẫu màu cuối artwork. Contrast 0 tiếp tục cho giấy trung tính như CAP107.
- **Distortion** · V5 nhân Amount cả vào dịch nguồn. Khi Amount 0,4 và Distortion 2/Scale 300, cạnh dọc có RMS 0,300 bên hãng, 0,158 ở v5, 0,306 ở v6. V6 dùng trường độc lập theo seed, nội suy trơn, biên độ tách khỏi Amount. Ở D1 512, cùng chỉ số lần lượt 0,153/0,161/0,156. Độ phủ native/v6 là 48,4/49,5%. Đo chênh G chia 255 trên cạnh ô caro, loại góc. Chưa biết cách sinh trường hãng. Không suy ra ảnh hưởng riêng của Amount từ một tổ hợp nhiều biến. Ở 256, RMS ngang 0,150/0,126. Phase còn khác. Đặc biệt cần xác minh Amount 0 khi distortion bật.
- **Code** · `paperStock.js` quản lý hai ảnh và lấy mẫu. `spatial.js` xử lý shared operator. `graph.js` cô lập marker 6, legacy wrapper ưu tiên như trước. `worker.js` chỉ giải mã ảnh của mode đang cần. Dùng chung preview/export và cách tính scale theo CAP120. Hash cache gồm hai JPEG. `scripts/capture/ui.js` kiểm cả hai mode và readback. Không sửa recipe.

## Đối chứng native

17 receipt cũ và 8 mới, 25 lần xuất gồm một repeat, 24 SHA PNG khác nhau. Tái dùng 6 CAP108/109, 5 CAP110, A/B/C CAP107, #12/#13/#5 Echo105. Không dùng file không rõ state. Tám PNG mới gồm năm chart và ba ảnh crop chân dung 480×640, cả base. Ảnh nghiệm thu lấy từ nguồn Echo cũ, vùng crop và setting mới giữ riêng khỏi hiệu chỉnh chart. Đây không phải ảnh chụp thứ ba hoàn toàn mới. Cả hai base cùng kích thước 512² và 480×640 khớp RGBA trong ROI. Ảnh thật CAP107 là nguồn riêng, dùng để kiểm giả thuyết UV và resize.

ROI đủ chiều ngang, chỉ đo y < 416 ở 512², 208 ở 256², 500 ở 480×640, 572 ở 576×720 và 540×720. Không sửa file có watermark. Solo Normal 100%, không mask, full crop sau import, kernel Raster seed 27. Seed/frame native UNKNOWN. SHA nguồn, graph, trạng thái UI và hash bản xuất ở results.json cùng manifest riêng. CAP107 và Echo theo state lịch sử. Echo full là phép thử thay marker trong bộ nhớ. MAE RGB trên thang 255, không phải tỷ lệ giống.

| Ca | Chuẩn hoặc v2 Echo | v5 | v6 | Đánh giá |
|---|---:|---:|---:|---|
| B0 White · Amount .77, C1, B+.09 | 13,700 | 1,890 | 0,086 | Đạt nhìn 1:1 |
| White cùng ca, Texture Scale 2 | 14,259 | 2,411 | 0,071 | Đạt, peak 1 |
| Black không méo · Scale 1 / 2 | 13,298 / 13,822 | như chuẩn | 0,095 / 0,080 | Đạt |
| Black C1,56, B−.09, Amount .77 | 8,664 | như chuẩn | 0,083 | Đạt |
| White Distortion 1 · B+.09 / B+.30 | 16,158 / 15,443 | 3,312 / 3,026 | 1,587 / 1,295 | Vân sát, cạnh khác |
| White C3 · D1 ở 512 / 256 | 15,965 / 18,333 | 1,821 / 3,089 | 1,793 / 3,043 | HOLD vị trí mép |
| White C3 · D2, Scale 300, Amount .4 | 10,345 | 2,861 | 3,503 | MAE tăng dù độ mạnh đúng hơn |
| Ảnh thử White · Scale 1,62, C1,56, D1 | 8,815 | 3,871 | 1,128 | Gần mẫu, lệch mép mũ |
| Ảnh thử Black · Scale 3, C1,25, D.5 | 6,457 | như chuẩn | 0,556 | Gần mẫu, còn khác vài chi tiết nhỏ |
| CAP107 B / C · full rồi thu nhỏ | 6,729 / 12,668 | 4,513 / 0,364 | 1,243 / 0,360 | Direct v6 0,735 / 0,390 |
| Echo #13 · full rồi thu nhỏ | 3,726 | 3,746 | 2,165 | Direct v6 1,603 |
| Echo #5 full stack rồi thu nhỏ | 7,808 | 7,754 | 6,824 | Vẫn giữ bản duyệt v2 |

Trên ảnh thử 480×640, sai số trung bình vùng 8×8 v6 White/Black là 0,265/0,131. RMS luma sau trừ trung bình vùng native/v6 là 13,679/13,679 và 14,219/14,216. Soi 1:1 thấy giảm hạt ô vuông và giữ vân ở áo, mũ, kính. Chưa xác nhận toàn dải slider, ảnh native có alpha, tỉ lệ ngoài vùng kiểm, Distortion 3/Scale 1000 hoặc quy luật resize trước/sau trên mọi nguồn. Không thay pipeline chung.

## Hồi quy và chi phí

- [31 graph](../../.private/cap121/consumers.json) × 4 fixture, 124 phép so project cũ và factory cùng RGBA với ab8fb4d. Catalog có 30 preset liên quan, 29 bật và Bronze Vessel tắt, tổng 32 slot, 25 White và 6 Black bật. Thêm Teal Original. Thử v6 riêng từng graph bật, kiểm mở lại. Echo v2 full giữ nguyên SHA lịch sử, MAE 7,80751. Giữ BridglandDamnman và ba đường Teal.
- 230/230 unit, build, offline, E2E qua. [8 PNG ramp](../../.private/cap121/browser.log) và [8 PNG chân dung](../../.private/cap121/download.log) tải từ Chrome offline, kiểm Open, Save, Reset, Undo, Add, canvas full và decoded PNG. Hash White/Black chân dung khớp bảng đo và [worker web local](../../.private/cap121/dev.log). Kiểm alpha nội bộ, crop, mask, batch. Không chạy full catalog hay CI.
- [Benchmark](../../.private/cap121/bench.json) · Mac Chrome 159 offline, 1024×768, draft 512×384. Cold một lượt. Sau đó 9 lượt, ms p50/p95 theo nearest rank, p95 là max mẫu nhỏ. Full gồm nạp lại nguồn, warm dùng cache, PNG gồm tính lại và encode. Hash draft/full legacy không đổi. PNG giải mã khớp full tương ứng. Tham số bench và SHA input/build trong JSON.

| Đường | Cold | Draft | Full | Warm | PNG |
|---|---:|---:|---:|---:|---:|
| CAP120 White | 141,9 | 31,7/36,9 | 122,3/129,0 | 0,4/0,5 | 161,1/168,7 |
| CAP121 chuẩn White | 155,5 | 30,5/33,4 | 119,4/122,8 | 0,3/0,5 | 156,4/165,0 |
| White v5 | 153,0 | 28,9/31,7 | 111,2/116,6 | 0,3/0,7 | 171,2/191,7 |
| White v6 | 233,4 | 32,9/34,6 | 126,2/131,7 | 0,3/0,5 | 193,9/206,7 |
| CAP120 Black | 148,9 | 31,5/37,4 | 124,8/125,9 | 0,3/0,5 | 156,8/175,8 |
| CAP121 chuẩn Black | 159,2 | 31,4/37,4 | 123,1/124,7 | 0,3/0,5 | 157,0/172,1 |
| Black v6 | 229,7 | 32,3/34,3 | 124,9/128,1 | 0,4/0,6 | 168,6/183,3 |

HTML tăng 8.703.205 → 11.179.468 byte. Giải mã và tạo mức lọc làm tăng cold. Hai tháp ảnh RGBA đầy đủ có thể giữ khoảng 109 MiB mỗi worker nếu dùng cả hai mode, ước tính theo số pixel, chưa đo RSS. Không giảm chất lượng để đổi tốc độ.

## Tái lập

Cần archive app/src, package.json và Raster.html của ab8fb4d ở `.private/cap121/head` và bộ reference cũ trên máy. Không cần xuất lại.

```sh
npm run build
node scripts/capture/measure121.js
node tests/consumers118.js .private/cap121/ 61
node tests/solo119-browser.js 61
node tests/solo119-browser.js 61 --photo
npm test
npm run offline
npm run e2e
```

## Thời gian và giới hạn

Khoảng 20:15–20:29 UTC ngày 25/12/2026 theo đồng hồ của máy. Ước tính phân bổ wall time theo log và checkpoint, không có telemetry hoạt động riêng. Khoảng 10 phút active gồm đọc, thí nghiệm, triển khai và kiểm ảnh, khoảng 2–3 phút wait cho tác vụ tuần tự và khoảng 1 phút rework. Có chuẩn bị phân tích trong lúc lệnh chạy nên không cộng runtime các lệnh vào wall time. Các phần có log trực tiếp gồm 4,36 s mở/Add và 5,05 s cấu hình/settle/export trong hai phiên capture thành công, 13,86 s replay sau khi đã có cache một phần, khoảng 30 s benchmark, 23,58 s unit, 23,31 s offline và 23,35 s E2E.

Rework gồm đổi viewport vì canvas đầu sai kích thước (dừng trước Export), chuẩn hóa nguồn RGB 3 kênh sang RGBA ở phép đo sơ bộ, và trả phép so Echo về đúng nhóm và thứ tự cộng mẫu của echo105. Không sửa golden. Chưa cần checkpoint 30 phút, đã lưu sau từng mốc. Không lấy thêm PNG. Bước tiếp theo có giá trị nhất là cô lập Distortion khi chỉ đổi Amount trên cùng ảnh cạnh mảnh và kiểm preview/full ở mức distortion cao, trước quyết định rollout.
