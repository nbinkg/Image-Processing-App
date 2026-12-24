# CAP109 · Tách reference và đo Paper White Distortion

Checkout gốc `6987e03316cda503b726213be6c0fc51c243dcf5`. Chỉ thêm nhánh thử nghiệm `operatorVersion: 4` cho Paper Scan White. Giữ nguyên unmarked, v2, v3, Black, các legacy wrapper và recipe. Không đề xuất promote.

## Chạy lại offline

Từ root có dữ liệu riêng, dùng lần lượt

```sh
node scripts/capture/run.js compare white-pilot
node scripts/capture/run.js compare white-d0
node tests/white107/recheck109.js
```

Hai lệnh đầu in đường dẫn thư mục chứa `index.html` và `manifest.json`. Không mở Chrome, không gửi Export. Lệnh thứ ba dùng bộ đối chứng riêng White107 và Echo105. Trên checkout không có reference, dùng `node --test --test-concurrency=1 tests/capture108.test.js tests/white107.test.js` cho fixture tổng hợp.

- `.private/capture/white-pilot/` giữ tất cả file CAP108 nguyên trạng. Đọc schema 1 bằng cách bỏ qua phần kết quả Raster trong bộ nhớ. Input, SHA của PNG và RGBA native, graph đã khóa, panel và lần tải được kiểm lại. Không phụ thuộc default factory hiện tại.
- `.private/capture/white-d0/` chứa bản sao bốn reference và hai PNG mới. Manifest schema 2 của capture không lưu kết quả render. Mỗi `comparisons/<hash>/` lưu kết quả riêng theo hash manifest nguồn, engine, comparator và protocol. Chạy lại cùng khóa kiểm các PNG và manifest đã lưu. Không thay baseline nếu sai hash.
- Chỉ khi cần **thu một bộ mới** mới dùng `extend white-pilot ID_mới` rồi `start` và `run ID_mới` theo [hướng dẫn profile](capture108.md). Với bộ đã thu, dùng `compare`. Extension chỉ lên lịch cho hai ca bổ sung. Kiểm tên mới so với danh sách trước click, thời gian tạo/sửa, file ổn định, decode và đọc lại state. Khi tải thiếu, bị hủy, có file cũ, trùng hay nhiều file, runner dừng và không tự click lại.
- D0 bị chặn ban đầu do gần giống Base. Đã kiểm lại thời điểm tải, hash và readback ở tab đang mở, không export lại. Gắn NEAR_IDENTITY khi có đối chứng cặp và bằng chứng tải mới. D0 lệch Base đúng 1 đơn vị R trên 1 pixel trong ROI. Không ghi exact.

## Phép đo

PNG 512×512, SHA input `38fe3be19912effa0a69afa824887ea55d61cab141944a98693dbb6e3e629dd7`, full crop, ROI x=[0,512), y=[0,416). Giữ nguyên watermark. Chrome Free tự lưu B0 `f6b3cae16e69…` và D0 `13165f6b34e1…`. Readback giống từng trường trong cặp trừ Distortion 1 → 0. Cả hai có brightness 0,09, textureMode 0, opacity 0,77, texScale 1, distortion scale 500, một layer bật Normal 100%, không mask. Contrast B=1, D=3. Tên White theo mapping Raster. Không có seed, frame hoặc texture gốc được khóa.

**Độ thay đổi khi bật Distortion** tính MAE RGB giữa 1 và 0 trong cùng nguồn. Thang 0–255.

| Cặp | Nguồn | Ramp | Bậc xám | Mảng màu | Cạnh sắc |
|---|---|---:|---:|---:|---:|
| B | Native | 0,078 | 0,144 | 0,333 | 3,660 |
| B | v3 | 0,065 | 0,131 | 0,275 | 2,970 |
| B | v4 | 0,078 | 0,135 | 0,322 | 3,502 |
| D | Native | 0,006 | 0,173 | 0,399 | 4,401 |
| D | v3 | 0,004 | 0,167 | 0,352 | 3,766 |
| D | v4 | 0,009 | 0,171 | 0,414 | 4,442 |

Ở D, phần giấy gần như không đóng góp khi tắt distortion. Đo riêng kênh G, loại góc ô, 2.460 mẫu cạnh dọc và 2.444 mẫu cạnh ngang. Tỷ lệ không đổi dọc/ngang của hãng là 51,6%/49,2%, v3 là 0,9%/0,8% và v4 là 50,8%/51,9%. RMS dọc/ngang chia cho 255 × 0,77 lần lượt là 0,199/0,204, 0,111/0,113 và 0,209/0,206. 7.708 mẫu bên trong ô không đổi ở cả ba.

**Nguyên nhân đã cô lập** trong `app/src/spatial.js::paperScreen` là hai tap đối xứng của v3 kéo màu từ phía đối diện gần như liên tục ở cả hai bên cạnh. V4 lấy một mẫu bilinear theo hai trục có dấu từ trường nhiễu xác định bằng seed. Gain 1,5 dựa trên RMS một phía của trường nội suy đều. Giữ cách xử lý alpha, Screen, Contrast, Brightness và Amount. Đây là mô phỏng thống kê. Không xác nhận sampler, đơn vị ở resolution khác hoặc pha native.

**Sai số ảnh xuất so với native** tính MAE RGB trên toàn ROI ngoài watermark.

| Ca | v3 | v4 |
|---|---:|---:|
| Base | 0 | 0 |
| B1 | 2,970 | 3,267 |
| C1 | 2,733 | 2,941 |
| D1 | 1,463 | 1,821 |
| B0 | 1,890 | 1,890 |
| D0 | 0,000001565 | 0,000001565 |
| White107 B, 736×920 → 576×720 | 4,440 | 4,511 |
| White107 C, Contrast 0 | 0,304 | 0,345 |
| Echo #13 Paper, 1113×1483 → 540×720 | 3,654 | 3,744 |
| Echo #5 full, chỉ thử đổi marker trong bộ nhớ | 7,715 | 7,756 |

Tắt Distortion cho RGBA v3/v4 giống nhau. Ở B0, MAE vùng màu 1,865 và cạnh 2,094 vẫn tồn tại khi tắt distortion, nên còn sai khác ở thành phần khác. Khi bật, độ mạnh và độ phủ gần native hơn nhưng MAE từng pixel tăng, kể cả trên holdout độc lập với phép hiệu chỉnh distortion. Chưa chứng minh nguyên nhân của toàn bộ chênh lệch còn lại. Không đổi preset. Echo thực giữ v2 MAE 7,8075.

White107 E/F chỉ có tên file gợi ý Contrast 2/3, thiếu panel và layer state. Đã đo với giả thiết đó, không dùng làm bằng chứng nghiệm thu. Cần thêm cặp ảnh thật 0/1 trên cùng holdout, kèm readback, export lặp để kiểm pha và phép đo ở kích thước khác trước khi cân nhắc nâng revision.

## Hồi quy local

- 181 unit qua, gồm mô phỏng đổi renderer và hash, mất/hủy file, file cũ, nâng manifest trong bộ nhớ, ca tín hiệu thấp, pattern cạnh, alpha, cache và save/load.
- `npm run build`, `npm run e2e`, `npm run offline` và `npm run qa` qua tuần tự. Khóa QA cập nhật hash nguồn của graph.js và spatial.js. Không thay golden ảnh. 663 cặp worker/PNG qua, 221 ID qua PNG và A→B→A.
- So với checkout gốc trên 144 graph × 3 fixture nhỏ, 432/432 khớp RGBA, gồm 25 preset có Paper White. Giữ cả ba đường Teal. Đã kiểm lại 10 trạng thái Echo × 2 đường render và các hash White107 đã lưu.
- Trên Raster.html, 10 PNG tải thật cho 5 ca Paper × v3/v4 cùng Reset và Undo của B v4 đều khớp RGBA preview full và renderer. SHA-256 bản offline `8e96832f946c013aa9e8c9c0dc266f8562cfc45c1d9fef75542c44392d46f463`.
- 21 file CAP108 giữ nguyên SHA. Kết quả mới trong `.private/capture/white-d0/comparisons/`. Log và bằng chứng riêng trong `.private/cap109/`. Không đưa ảnh native vào Git.
