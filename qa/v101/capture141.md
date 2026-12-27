# CAP141 · Renderer và Blur/Sharp #71

**Gate A PASS cho hai phép thử. Gate B PASS cho nhánh blur đã đo.** Từ `9f423a06fd0e45d88f62226b544eaf3006c0a5e6`, bật revision 2 cho #71 mới. Không thay compositor, backend, recipe hoặc UI. #0 và #60 vẫn HOLD.

[Bảng ảnh 1:1](../../.private/cap141/compare.png) · [Ledger, SHA, 29 slot và timing](ledger141.json) · [Graph, median và lát cắt](../../.private/cap141/results.json)

Mỗi cột rộng 480 px, xem ở 100%. Hai hàng đầu là nguồn / Effect.app / Raster. Hai hàng cuối là Effect.app / Raster cũ / Raster v2. Nhìn vạch dọc, mép kính, mái ngói và chữ trên áo. PNG gốc giữ nguyên trong .private. Chỉ so y < 216 trên chart 480×320 và y < 500 trên ảnh 480×640, toàn chiều rộng. Các ca dùng full crop, nền đục, frame và seed UNKNOWN.

## A · Normal 50% và lượng tử hóa trung gian

CAP119 có bốn receipt Color Matrix, đều solo opacity 100%. Không có PNG cũ đúng state. Dùng lại schema, runner và hai readback CAP140 để định hướng. Thu 4 PNG mới, 2 cho mỗi gate. Kiểm hash nguồn, readback trước/sau tải và SHA PNG/RGBA. Không xuất lại cùng ca.

| Phép thử | Median native / Raster trên từng ô | Kết luận |
|---|---|---|
| [A](../../.private/capture/gate141-A/manifest.json) · diagonal −1, còn lại 0, offset +1 mỗi kênh, Normal 50% | 128 / 128 cả ba kênh, 14/14 ô | PASS · ROI_EXACT |
| [A rồi B](../../.private/capture/gate141-AB/manifest.json) · mỗi hàng B là [2, 2, 1.5], offset −2, Normal 100% | 194 / 194 cả ba kênh, 14/14 ô | PASS · ROI_EXACT |

Mỗi ô lấy median 49×49 tại tâm, gồm xám 0/32/64/127/128/192/255, RGB/CMY và một màu hỗn hợp. Cả ramp bên dưới cũng khớp. UI hiển thị B trên A, không mask. Trộn trên RGB mã hóa cho (x + 255 − x)/2 = 127,5. Nếu trộn trong linear light, hai đầu đen/trắng sẽ xấp xỉ 188. B cho 5,5 × 128 − 510 = 194, so với 191,25 nếu giữ 127,5 hoặc 188,5 nếu nhận 127. Kết quả phù hợp B nhận 128 trong phép thử này. Không suy kiểu framebuffer hay toàn bộ pipeline.

## B · Kitsch 79-ui12, sba9c626bdf65

Chỉ bật Blur/Sharp của slot này. Native Blurriness +1 ứng với Raster Strength −1, Threshold 1, Normal 100%, không mask. Panel không có Radius. Raster giữ Radius 2 mặc định. Preview [1](../../.private/cap141/edgeA.json) → [0](../../.private/cap141/edgeB.json) → [1](../../.private/cap141/edgeBack.json) có cùng SHA. Trên ảnh thật 1 và 0 cũng trùng preview. Hai lần xuất kiểm hai state riêng.

| State | MAE RGB cũ → v2 | Sai lệch lớn nhất cũ → v2 | Kết quả |
|---|---:|---:|---|
| [Cạnh và vạch, Ringing 1](../../.private/capture/gate141-edge/manifest.json) | 9,3981 → 0 | 90 → 0 | PASS · ROI_EXACT |
| [Ảnh thật độc lập, Ringing 0](../../.private/capture/gate141-photo/manifest.json) | 3,7792 → 0,04239 | 83 → 1 | PASS thị giác 1:1 |

Đường cũ dùng cùng công thức tăng chi tiết cho hai dấu. Tại Strength −1, Threshold 1, Ringing từ 0 lên 1 biến Gaussian R thành Gaussian 2R. Đỉnh vạch sáng 1 px trên nền 64 từ 83 xuống 75, trong khi native có lát cắt 96/128/96. Cạnh 64→192 chuyển qua 96 và 160. Đầu vạch có các hàng 72/80/72, 88/112/88 và 96/128/96. Chỉ tắt Ringing vẫn để vạch quá mờ.

[Blur](../../app/src/blur.js) áp bộ lọc 3×3 tách hai trục [1,2,1]/4, cộng màu theo alpha, giữ alpha nguồn và dùng ba hàng đệm. Không thêm lượt làm mờ khi đổi Ringing. Đây là mô hình khớp các phép đo. [Khóa](../../.private/cap141/freeze.json) lúc 08:04:49.684 UTC trước khi lấy holdout. Không chỉnh sau holdout. Có 30.518/720.000 giá trị kênh RGB ảnh thật lệch 1, không nhận thấy khi soi 1:1. Không gọi ảnh thật pixel-exact.

[Registry](../../app/src/graph.js) cấp v2 cho Add, Reset chủ động và factory hiện hành. Đổi đường xử lý chỉ khi Strength âm và Threshold đúng 1. Dấu dương, zero, Threshold thấp hơn, Archived và graph cũ không tự chuyển. Radius là phần mở rộng Raster. Dưới 2 giảm mức trộn, trên 2 dùng Gaussian rộng không cộng Ringing. Chưa xác minh native ở Strength âm khác −1, ảnh alpha, kích thước khác hay toàn bộ Kitsch. Không nghiệm thu sharpen từ hai ảnh blur.

## Hồi quy và chi phí

- [Một lượt union](../../.private/cap141/regression.json) 23,646 s. 40 graph × 3 fixture. 120/120 graph cũ giữ RGBA sau mở lại. 24 preset có 29 slot bật, 20 signature, 5 nhóm lặp. Có thêm một slot tắt. Cả 30 nhận marker mới trong factory. Chỉ 79-ui12 kích hoạt nhánh mới, chỉ Kitsch đổi output trên cả ba fixture. Static Grain ui11, ui10, ui9 giữ thứ tự và output. Giữ Echo, Pink, Crumpled, Paper Towel và ba đường Teal.
- [34/34 test](../../.private/cap141/tests.log) 2,345 s. [Web](../../.private/cap141/web.json) và [offline](../../.private/cap141/offline.json) 13 cặp PNG tải thật khớp preview full và khớp nhau sau giải mã. Gồm A, A+B, graph cũ/mới của hai ảnh, Add, chỉnh âm, đổi Ringing, Undo, Reset, Save/Open. Lượt đầu test gặp mục Advanced đang đóng. Đã sửa test mở nhóm bằng click, không đổi UI. Hai lượt thành công mất khoảng 5,98 s web và 5,50 s offline tính từ tạo log đến ghi JSON.
- Capture A và A+B tổng 8,403 s, cạnh 9,373 s, ảnh thật 9,484 s. Replay sau tích hợp 0,752 s. Render CPU cùng graph solo, không encode, luân phiên cũ/mới, 3 khởi động và 15 mẫu mỗi nhánh. Trung vị cạnh 19,91 → 3,42 ms, ảnh thật 22,90 → 6,59 ms.
- [Build](../../.private/cap141/build.log) 1,438 s. Raster.html 34.126.557 byte, tăng 838 byte. SHA-256 a70d53edf06f9c84bc98e33a1c9f823db581ad540ff799f4820540a8907af028. Vite cảnh báo chunk lớn. Khóa nguồn đổi ở blur, graph và fingerprint recipe do marker. Không sửa golden ảnh.

### Chạy lại cục bộ với receipt riêng

~~~sh
mkdir -p .private/cap141/head
git archive 9f423a0 app/src package.json | tar -xf - -C .private/cap141/head
node scripts/capture/measure141.js
node tests/consumers132.js --signed141
node --test --test-concurrency=1 tests/{capture123,capture135,capture136,capture141,v4}.test.js
npm run build
node tests/mix128-browser.js --signed141
node tests/mix128-browser.js --signed141 --web
~~~
