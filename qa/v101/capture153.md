# CAP153 · Color Balance #5

**Promote v2 cho Zone All, Keep Luma tắt, Gamma từ 0,2 đến 5.** Mốc `37fa5cb` + patch local. [Ledger và SHA](ledger153.json) · [Test](../../tests/capture153.test.js). #9 giữ HOLD.

## Cơ chế và đối chứng

v1 nâng lũy thừa giá trị kênh rồi cộng offset. Cách đó làm sáng bóng và ám đỏ trên Washed Green dù đã cấp đúng setting. V2 tính gain một lần cho mỗi kênh RGB encoded, rồi dùng `clamp(round(input × (1 + balance)^(1/Gamma)), 0, 255)`. Đã [khóa dự báo](../../.private/cap153/freeze.json) trước hai lần xuất mới. Mã tone.js dùng chính bản đã khóa. Bản build cuối tái tạo đúng ba buffer dự báo.

Ba phép đo solo độc lập, ảnh đục, không crop, Normal 100%, không mask. Bảng ảnh 1:1 lần lượt là native, v1 với cùng tham số, v2. Đã so RGBA sau giải mã ngoài dải watermark. Cột lỗi ghi MAE RGB / max kênh, theo đơn vị 0–255.

| Ca và bảng ảnh | R, G, B · Gamma | ROI | v1 setting cũ | v1 đúng setting | v2 |
|---|---|---:|---:|---:|---:|
| [Heatwave 73-ui6](../../.private/cap153/heat.png) | −.54, −.79, −.72 · 2.51 | 480×216 | 42.62 / 118 | 15.86 / 34 | 0 / 0 |
| [Washed Green 72-ui5](../../.private/cap153/green.png) | −.14, −.87, −.69 · 3.06 | 480×500 | 47.58 / 123 | 27.81 / 85 | 0 / 0 |
| [Add → sửa → Reset](../../.private/cap153/add.png) | +.40, −.70, −1 · 2 | 480×216 | 50.21 / 240 | 41.59 / 127 | 0 / 0 |

- **PASS / ROI_EXACT** trên cả ba ca. Replay một chart 480×320 từ CAP152, thu hai PNG mới. Trên ảnh thật độc lập 480×640, da, mũ và vùng trời không còn chênh sáng hoặc sắc đỏ thấy được. Các pixel xám 128 và 224 trên ảnh ra 122/66/87 và 213/115/153. Chart Add có kênh B bằng 0, xám 224 ra 255/123/0. Kiểm A/bypass/A, ba preview mỗi trạng thái. Frame và seed UNKNOWN. Không suy rộng sang toàn preset, alpha native hay mọi giá trị slider.
- [Add](../../.private/capture/balance153-add/initial.json) trùng [Reset](../../.private/capture/balance153-add/reset.json) sau khi đổi Red về .10, cả panel và preview. Dùng mặc định này khi thêm/reset hiện hành. Khôi phục sáu trường tường minh ở hai slot mới. Zone All là cách biểu diễn tại Raster. Chỉ Gamma #5 mở max 5, giữ min .1. Keep Luma bật, các zone khác và Gamma dưới .2 vẫn dùng transfer cũ.
- Project không marker, Archived và wrapper lịch sử giữ v1. Migration trước v5 điền Gamma 1. Đối chiếu [bốn consumer](../../.private/cap153/regression.json) trên ba fixture gồm alpha. Graph đã lưu giữ RGBA solo và full. Chỉ hai factory #5 mới đổi output. Y2K Street và Kitsch #9 không đổi. [30 mốc và Contour](../../.private/cap153/regress.log) khớp. Không thay golden.
- [18 test scoped](../../.private/cap153/scoped.log) 1,57 s. Hồi quy 3,38 s. [12 PNG tải thật](../../.private/cap153/downloads.log) từ Chrome web và offline khớp Node và preview, bao gồm graph cũ, Add/Edit/Reset/Undo và Save/Open. Tổng thời gian các phiên kiểm tải đạt 15,21 s. Lượt đầu chọn trường Gamma trong nhóm đang đóng, đã mở nhóm rồi kiểm lại. Hai lượt xuất native mất 2,64 s và 2,08 s sau readback. Chạy lại với receipt local bằng `node .private/cap153/measure.mjs heat green add`.

## Tích hợp local

[25/25 lệnh](../../.private/cap153/timing.tsv) theo still.yml trên Mac, checkout sạch + patch, không mang theo thư mục private. Tổng 1.267,38 s, gồm 315/315 unit test (0 skip), build 2,36 s, E2E web/offline, qa:full 947,77 s và các bước cuối đến profile6. SHA-256 Raster.html hai lần build trùng `2858ac99d86df5077c045e579ec3dd2f2bd83a24be1a2091673216b4104bd32a`. [CORE](../../.private/cap153/ci-cap153/core.json) đạt 221 ID, 894 trường A/B chính có phản ứng và ổn định. factory7 giữ 220 graph lịch sử.

Đối chứng hãng nằm riêng trong ledger. Bộ sạch ghi BLOCKED_REFERENCE cho chart/poster riêng không đi kèm. Như CAP150, Receipt khác Node trên KITE và TIDAL, cả 17/17 PNG mỗi bộ khớp preview Chrome. Receipt không dùng #5. Không chạy GitHub Actions, không phát hành.
