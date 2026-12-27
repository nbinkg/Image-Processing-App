# CAP154 · Color Temperature #9

**HOLD.** Giữ engine, mapping, bounds, source lock và HTML tại `2ea617f`. Hai PNG mới, một PNG CAP152 dùng lại, không xuất Kitsch. [Ledger](ledger154.json) · [Bảng ảnh 1:1](../../.private/cap154/compare.png) · [Profile từng dải](../../.private/cap154/profiles.json).

## Đối chứng

Cùng input đục 480×320 giữa A/B, toàn khung, solo #9, Normal 100%, không mask. Đo x [0,480), y [0,216) ngoài watermark. Chrome QA 159 qua UI Free. Hai giá trị nhiệt độ đều đọc lại 8156 K. [A/B/A/B](../../.private/cap154/aba.json) chỉ đổi Gamma, mỗi trạng thái ba mẫu preview ổn định, khôi phục đúng cả hash và panel. Frame và seed UNKNOWN. Lần kiểm đầu dừng trước khi xuất vì runner chờ preview đổi khi tắt layer. Đã kiểm lại mắt trên UI và xác minh bằng PNG sau khi mở lại tab. Ảnh 1:1 lần lượt là native, Raster với đúng Kelvin/Gamma và Warmth/Tint 0, rồi dự báo đã khóa. Ở hàng Y2K cột cuối là input gốc.

| Ca | Raster hiện tại MAE / max | Mô hình khóa MAE / max | Kết luận |
|---|---:|---:|---|
| [A · Gamma 1](../../.private/capture/temperature154-a/manifest.json) | 21,411 / 36 | 0 / 0 | PASS ROI_EXACT với identity trên cả 103.680 pixel |
| [B · Gamma 2,20](../../.private/capture/temperature154-b/manifest.json) | 47,502 / 108 | 0,107 / 5 | NEAR thị giác, sai phản ứng Gamma trên màu bão hòa |
| [Y2K Street · 6153/6878 K, Gamma 2,35](../../.private/capture/tone152-street/manifest.json) | 50,102 / 94 | Chưa có mô hình | FAIL đường hiện hành, HOLD cho hai Kelvin khác nhau |

## Nguyên nhân và giới hạn

Đã xác nhận hai sai lệch của `tone.js` ở cùng tham số. Raster nâng lũy thừa trực tiếp trên input rồi cộng offset trái dấu vào đỏ và xanh dương kể cả khi hai Kelvin bằng nhau. Xám 128 ra 164/128/92 ở A và 222/186/150 ở B. Native giữ xám 128 ở cả hai. Mắt thấy rõ ám cam ở A và mất vùng tối ở B. Trên Y2K, xám 128 ra 123/127/132 native so với 191/190/190 trên Raster.

**Ước lượng.** Chỉ dùng A, 12 cặp đầu cuối 8→247 chưa clip trên bốn nền mỗi kênh, y < 60. Các bước cục bộ 112/128/144 kiểm riêng. Tất cả độ dốc đo được cho M = I. Phần y ≥ 60 gồm RGB và tổng cặp ở 64/128/192/255, màu hỗn hợp, ramp, gần xám được dành để kiểm. Không lấy tham số từ B. [Khóa](../../.private/cap154/freeze.json) lúc 17:54:59 UTC trước khi xuất B lúc 17:55:17. Với I, cả M trên RGB encoded và M giữa hai phép lũy thừa đều dự báo identity.

**Kiểm độc lập B.** Xám và gần xám giữ nguyên 26.880/26.880 pixel. Hai đường dự báo cùng bỏ sót 13.258 pixel trong ROI. Sai số tối đa ở primary 5, tổng cặp 4, mixed 1. Đỏ 64/128/192/255 tạo xanh lá 1/2/3/5. Xanh dương cùng mức tạo đỏ 1/2/3/4. Với R=37, B=161, tăng G từ 8 lên 247 kéo đỏ từ 37 xuống 36. Chưa đủ để xác định các hệ số âm. Khi soi 1:1, dự báo rất gần native. Chênh lệch có hệ thống trên các kênh gần 0 chưa được mô hình dự đoán.

Đầu ra 8-bit ở Gamma 1 có thể che hệ số rất nhỏ. Vì vậy chưa loại được power-domain, cũng chưa xác nhận nó. Trên PNG Y2K cũ, B của đỏ/xanh lá/vàng là 21/35/39. Cộng encoded cho 56, cộng trong miền 2,35 cho 39,148. Một tổng đúng gần mức làm tròn chưa xác lập ma trận hay quy luật Kelvin. Không áp I sang Y2K, không dùng B fit lại, không nghiệm thu nguyên preset. Phép thử phân biệt tiếp theo nếu mở lại là giữ cặp Kelvin cách xa nhau, đo cùng chart ở Gamma 1 rồi khóa dự báo trước Gamma 2,20.

## Tái lập

- `node scripts/capture/measure154.js` dùng receipt local và khóa đã lưu. [Mô hình](../../scripts/capture/temperature154.js) và [test](../../tests/capture154.test.js) chạy độc lập bằng `node --test tests/capture154.test.js` mà không cần dữ liệu private.
- [16 test](../../.private/cap154/scoped.log) đạt trong 1,56 s. [4 consumer #5/#9](../../.private/cap154/regress.log), graph lịch sử, Archived/legacy trên ba fixture, 30 mốc và hai ca Contour khớp CAP153 trong 4,62 s. [12 PNG tải thật](../../.private/cap154/web.log) khớp Node, preview, web và offline, gồm ba state #5. Save/Open, Reset/Undo #9 đạt. 11,34 s.
- Lượt kiểm và xuất thành công A/B mất 7,65/10,54 s, trong đó tải 1,38/1,14 s. Replay cuối 1,68 s. Không build lại, không chạy full suite và không thay golden.
