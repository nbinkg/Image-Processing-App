# CAP145 · VHS #28 trên ảnh xám

**HOLD · Giữ engine tại `97fcf41`.** Raster đã lệch ngay ở Sharpening 0. Đổi cách lấy mẫu ngang giúp viền vai áo bớt răng cưa nhưng vẫn còn lệch tương phản ở sọc mịn. Mô hình chỉ chạy trong QA. Không thay revision, Color Delay, seed, nhánh màu, preset hay renderer. Gate A đã xuất PNG nên không chạy Gate B.

[Bảng 1:1](../../.private/cap145/compare.png) · [Ledger](ledger145.json) · [Profile từng pha](../../.private/cap145/results.json) · [Chart](../../.private/capture/vhs145/manifest.json) · [Ảnh thật](../../.private/capture/vhs145-photo/manifest.json)

## Đối chứng

Cô lập Messy Desktop 90-ui1 `s8c3c22f9e947`. Mở chart 480×320, dừng phát và đặt thước thời gian về 0:00.2 trước khi đo. NTSC và hai Scatter tắt. Readback A khớp CAP144 toàn panel và wrapper Normal 100%, không mask. Resolution 320, Softness 0,4, Delay 2, Color Blend 0,2, Saturation 1,35. Các hiệu ứng nhiễu, dịch màu và méo hiển thị trên panel đều 0. Seed native UNKNOWN. Chỉ đổi Sharpening 1,44 → 0 → 1,44.

[Preview chart](../../.private/capture/vhs145/aba.json) và [ảnh thật](../../.private/capture/vhs145-photo/aba.json) ổn định. Mỗi trạng thái có 5 cặp nền đen/trắng cùng hash RGBA trong toàn vùng xám, A khôi phục cả state và ảnh. Khung CSS gồm 481 cột do canvas nằm lệch pixel. Chỉ dùng để kiểm ổn định và độ đục hiển thị. PNG native và Raster đều 480×320, so trực tiếp x=0…479, y=0…215. Alpha 255 trên ca opaque. Không kiểm bảo toàn trong suốt bằng ảnh này.

| Ca | Effect.app | Raster | Thử nghiệm | Kết luận |
|---|---|---|---|---|
| B, 0 | 132 / 111 / 132 | 133 / 118 / 133 | 129 / 110 / 129 | FAIL → NEAR |
| A, 1,44 | 157 / 116 / 157 | 165 / 101 / 165 | 150 / 115 / 150 | FAIL → NEAR |
| Ảnh thật 1,44 | Mốc native | MAE 1,712 | MAE 0,984 | NEAR, xem cổ áo và mái nhà |

Hai dòng đầu là mã đỏ tại tâm ba vạch x=60/121/182, y=128. Cả cụm +240 lặp lại cùng profile. Ở B, quanh x121 native là 108–111–108, Raster 118–118–118. Ở A, độ dao động sọc 1 px là 79…177 so với 54…202 và 84…172. Trên ảnh thật, đường vai bớt bậc thang sau thử nghiệm. Trên chart, sọc mảnh vẫn dịu hơn native. Không ngoại suy sang VHS màu hay full Messy Desktop.

## Phân biệt cơ chế

Trong [tape](../../app/src/spatial.js), tọa độ được làm tròn về tâm ô tín hiệu, ba tap vẫn lấy trực tiếp trên nguồn tại khoảng cách ±0,6 px. Hai pixel đầu ra cùng ô có thể nhận cùng mẫu. Sai lệch có trước khi bật sharpen. [Một mô hình QA](../../scripts/capture/chart145.js) lấy 320 tâm bằng nội suy tuyến tính, giữ nguyên trọng số tại ±0,4 ô rồi nội suy tuyến tính về 480. Không khớp hệ số theo ảnh. MAE RGB vùng đo giảm 3,817 → 1,113 ở B và 5,995 → 1,986 ở A. Sai số đáp ứng A−B giảm 5,846 → 1,524.

**Giới hạn của giả thuyết.** Gọi C là mẫu giữa và N là trung bình hai bên. Theo bộ lọc hiện tại, B=(C+N)/2 và A=B+1,44(C−N). Suy ra C=B+(A−B)/2,88. Tại x238 và x241, y16, PNG native suy ra C=61,36 và 194,64 trên cả ba kênh. Hai số vượt miền 64…192 hơn sai số làm tròn ±0,5. Do đó chỉ nội suy lồi trên cùng cạnh xám trong miền mã RGB với các tap cố định này không giải thích đồng thời A và B. Chưa xác định riêng được hàm sharpen hay bộ lọc khác của hãng. Dừng ở một mô hình và giữ HOLD.

Khóa SHA mô hình trước ảnh thật. Cắt giữa ảnh CAP130 480×640, y=160…479, chuyển xám theo trọng số 0,2126 / 0,7152 / 0,0722, không resize. Cùng frame và state A. Ba PNG native mới, 0 PNG cũ cùng state. Tái dùng readback CAP144, cạnh và sọc CAP141, nguồn ảnh CAP130. Replay kiểm receipt, SHA và hash RGBA. Tệp native chỉ ở local.

## Kiểm tra local

12 test scoped đạt, gồm 9 instance VHS lưu/mở lại. 10 graph × 3 ảnh giữ RGBA CAP142, gồm ba Teal, Echo, Pink, Crumpled, Paper Towel, Kitsch, Static Grain và Faded Copy. 8 cặp tải PNG web/offline trùng RGBA với preview full, gồm chỉnh, Undo, mở lại, Reset, Add, ảnh xám và Faded Copy full. HTML giữ SHA `44f44b66…`. Không có patch production nên không chạy sweep.

Thời gian thực đo theo pha, không cộng thành thời gian toàn phiên. Preview 11,76 + 4,57 s, phiên xuất 5,76 + 2,78 s, replay 0,87 s, test 2,09 s, mở graph 1,94 s, build 1,66 s, Chrome offline 4,91 s và web 5,23 s.

```sh
node scripts/capture/measure145.js
node --test --test-concurrency=1 tests/capture{141,142,144,145}.test.js
node --test --test-name-pattern='VHS saturation' tests/v10.test.js
node .private/cap145/check.mjs
npm run build
node tests/mix128-browser.js --vhs145
node tests/mix128-browser.js --vhs145 --web
```

Các lệnh replay và Chrome cần cache local. Không xuất lại native. Chốt #28, không thêm lượt fit tiếp theo.
