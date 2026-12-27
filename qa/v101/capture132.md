# CAP132 · Bloom và Gradient Map

Baseline `23e4a28d2d6bff6f516708526b2caae9c35a26ea` · patch local. [CI #38](https://github.com/nbinkg/Image-Processing-App/actions/runs/52050207562) đã thành công trên baseline. Bản sửa này chưa đưa lên GitHub.

[Bảng 1:1](../../.private/cap132/compare.png) · [ảnh thật Pink](../../.private/cap132/look-Photo-Pink.png) · [Bloom solo](../../.private/cap132/look-Photo-B.png) · [Pink LED hai layer](../../.private/cap132/look-LED-BG.png) · [28 consumer](consumers132.csv) · [đồ thị, ROI, SHA, timing và sai số](../../.private/cap132/results.json).

## Kết luận theo ca

So RGB MAE tính theo mức 0–255 trên PNG đã giải mã. Trước là CAP131 trial dùng đúng texture cho Pink, hoặc factory CAP131 cho LED. Solo luôn nhận PNG native ngay trước layer. Không tính watermark. Chart 480×480 lấy y < 360, ảnh thật 480×640 lấy y < 500. Hạ giới hạn xuống 304/450 cho Texture Blur, 270/405 cho Bloom. Vùng đo Bloom có thể còn ảnh hưởng rất yếu từ đuôi khuếch tán xa của watermark trong PNG trung gian. So full từ nguồn sạch không có hạn chế này.

| Ca | Chart trước → sau | Ảnh thật trước → sau | Quan sát 100% |
|---|---:|---:|---|
| Displacement #44 v3 | 0.102 → 0.102 | 0.0661 → 0.0661 | PASS tại state Pink |
| Texture Blur #65 v3 | 0.668 → 0.1447 | 0.3586 → 0.3058 | NEAR, còn sai khác cục bộ ở biên rất sáng |
| Bloom #24 v4 | 14.1318 → 1.395 | 16.1885 → 0.6303 | PASS thị giác trên chân dung, NEAR ở rìa vùng sáng của chart |
| Gradient Map #11 v2 | 5.234 → 0.0022 | 8.2886 → 0.0048 | PASS, tối đa 1 mức |
| Layer Mix #75 v5 | 0.0699 → 0.0699 | 0.0319 → 0.0319 | PASS |
| Paper Scan #61 giữ nguyên | 0.5647 → 0.5647 | 0.4888 → 0.4888 | Chưa kết luận ngoài state này |
| **Pink Paint Brush full** | **5.8219 → 0.913** | **12.952 → 0.9616** | **NEAR**. Đã khôi phục bóng dưới cằm, sắc hồng và mái nhà. Còn chênh cục bộ ở vệt mảnh trên chart và biên kính. |
| Pink LED Bloom solo | 25.2448 → 1.0025 | — | NEAR |
| Pink LED Gradient solo | 21.4043 → 0 | — | ROI_EXACT, gồm alpha trong ROI |
| Pink LED Bloom → Gradient | 18.0565 → 0.9486 | — | NEAR, một số ranh chuyển hồng còn khác |
| Pink LED full | HOLD | — | Preview thay đổi cả bốn lần kiểm, seed/frame không khóa được. Loại PNG lỗi receipt. |
| Paper Towel Print full | — | 0.1866 → 0.1866 | PASS trên ảnh thật |

## Nguyên nhân, mapping và phạm vi

- **Bloom.** V3 ngưỡng trên luma mã hóa, một Gaussian, thiếu Bloom Factor. Thử vạch xanh 1 px, cạnh đỏ, ramp, ô RGB và bậc sáng. Phương án thu nhỏ nối tiếp làm mất đường mảnh. Lấy từng mức trực tiếp từ trường sáng giảm sai số chart vạch/cạnh từ 3.02 xuống 0.72 khi cùng sigma 2. V4 là mô hình thực nghiệm RGB tuyến tính, chọn sáng theo luma và knee, nhân Intensity trước giới hạn sáng, lấy 6 mức khuếch tán rồi mới nhân Factor và composite Screen/Add. Chưa chứng minh công thức nội bộ của hãng. Add/Reset áp threshold 204/255, intensity 1.5, knee 0.4, Boost 0.6 (Factor), Screen và Clip. Radius, Spread, BackgroundGain là tham số Raster. Soft shoulder và Lighten giữ đường cũ.
- Đối chiếu [panel cũ](../v3/stacks.csv) và readback mới. 14 slot mode 0 nhận Factor, gồm Pink 0.85 và LED 0.82. Handheld Portra chỉ có snapshot tại 0:03.5. MSX ASCII 135-ui3 tại 0:01.3 có mode 1, tone 7. PNG test nén trắng xuống khoảng 197–199. Clip sai rõ (MAE 26.0951), giữ fallback trước đây qua cờ mode chưa xác minh. Chưa promote tone 7. Mốc Intensity 0 giữ nguyên nguồn nội bộ, PNG hãng chênh tối đa 1 mức. Không suy rộng cho mọi tonemapper hoặc độ phân giải.
- **Gradient Map.** 20 slot bật trong 19 preset. 12 slot được cập nhật stop/pivot/kiểu đoạn theo panel, 5 giữ cấu hình khớp, 3 giữ vì Shift khác frame (Acid Gradient, Bvel Wave, Luma Pulse). Không đổi kernel. Pink chia đều trước đây, đúng vị trí 0/14/28/43/65/84/100% với Linear giảm xuống 1.6206, chuyển đúng Smooth còn 0.0022. LED có 10.3/60.3/97.8%, pivot tuyệt đối 33.05/79.05%, Linear.
- **Texture.** [PNG đã cấp quyền phân phối](https://cdn.effect.app/textures/40687a89-d469-450e-be51-0803972f673c.png), SHA-256 `2e4197884d001d847afd32346a4fe219ba6ed9efb5668c3e1b14ad4a16ca237b`, 1254². Registry dùng chung một file, nhận dạng theo SHA, đúng một bản trong từng build. [Thông số ba layer](capture131.md). Khi tắt riêng Highlight Boost tại Strength 0.083, #65 v2 còn MAE 0.1049. Điểm (185,25) native G 117 → 171 khi bật, v2 chỉ đạt 122. Trọng số theo từng kênh ở vùng sáng phù hợp hơn trọng số luma chung trên các biên màu. V3 giữ hình học đĩa v2. Phản ứng Boost ngoài 0 và 0.23 chưa được đo. Graph dùng PNG nhúng trong project CAP131 vẫn giữ v2. Không đổi các slot Fibres chưa xác nhận.
- **Khoá đối chứng.** [CAP131](../../.private/capture/pink131/manifest.json) gồm 17 PNG cũ, replay baseline 14.92 s. 23 lượt tải mới, 21 PNG hợp lệ. [Pink](../../.private/capture/pink132/manifest.json) 4, [LED](../../.private/capture/led132/manifest.json) 2, [Bloom](../../.private/capture/bloom132/manifest.json) 9, [patches](../../.private/capture/field132/manifest.json) 4, [cạnh](../../.private/capture/spread132/manifest.json) 1, [vạch](../../.private/capture/filter132/manifest.json) 1. Loại 1 file Factor 0 trùng Intensity 0 và 1 full LED không giữ nguyên state. Ba lượt replay chính kiểm 17, 37, 38 receipt từ cache, tổng 92 lần đọc gồm các lượt lặp. Không có số đếm hit riêng cho cache render. 18/18 dòng so baseline khớp graph, input, ROI và SHA RGBA đã lưu. Lượt cuối 14.93 s. Không dùng ảnh bị loại để kết luận.

## Hồi quy và hiệu năng

[Unit trong bản sao nguồn sạch](../../.private/cap132/unit-clean.log) 269/269 sau khi sửa fixture lịch sử, 34.95 s. Lần đầu 268/269, Gritty Risograph lấy stop mới 49.6% thay cho 50% của snapshot. Giữ nguyên golden. [Build lại](../../.private/cap132/repro2.log) 0.86 s sau khi cấp đủ scripts/measure.js và scripts/chart.js mà scripts/lock.js đọc. [Chrome tải PNG](../../.private/cap132/paired.log) chạy lại thành công sau khi lấy khóa stock từ graph tích hợp. Các test trên kiểm bản local. Không chạy lại CI trên patch.


[Hồi quy graph](../../.private/cap132/regression.json) · [QA nội bộ](../../.private/cap132/qa/core.json) · [Web](../../.private/cap132/web.json) · [Offline](../../.private/cap132/offline.json) · [Benchmark](../../.private/cap132/perf.json).

- 15 preset có Bloom, 19 có Gradient Map, 6 có cả hai, hợp 28. Trong 3 fixture nhỏ, 20 preset mới đổi RGBA. Hai mapping đã đổi ở Bubble Type và Liquid Lines không đổi ảnh trên các fixture này. Không cấp chứng nhận native cho 26 full preset thiếu ảnh cùng state.
- 71 graph gồm dependency texture, Echo, Paper Towel Print, ba look Teal. 213/213 so RGBA lưu từ CAP131 rồi mở lại giữ nguyên. Graph mới cũng giữ nguyên sau mở lại. Không sửa golden. Fixture lịch sử CAP110 phải dựng lại vị trí đều, Linear, Boost 1 và marker Bloom v3 thay vì lấy tham số factory mới.
- E2E web 22.1 s, offline 22.1 s. QA tuần tự 241.4 s và core 0.12 s. Worker 663/663, 894 control không có trường mất phản ứng hoặc bất ổn. 221 ID × 2 ảnh và khôi phục A/B/A. Đây là kiểm tra nội bộ.
- Chrome 23.5 s, Add Bloom → Intensity 0 → Reset. Lưu/mở lại project, 8/8 cặp PNG tải thật khớp giữa canvas cùng kích thước, CPU, web và offline. [Project mẫu](../../.private/cap132/Pink-CAP132.project.json) tham chiếu cùng SHA ba lần, không đóng gói lại PNG. Build chính và bản dựng từ thư mục nguồn tách riêng có cùng SHA-256 `ba5e49d50b22a56321d7542e719babc01566c202876335c95511b13391052a40`. Dùng dependency đã cài, không dùng kho đối chứng để build.

CPU Node, ảnh 480×640. Thời gian p50 / p95 (ms) sau một lần làm nóng, 11 mẫu solo và 5 mẫu full preset. p95 full preset là mẫu lớn nhất. PNG gồm tính lại và encode bằng fast-png, không bao gồm I/O trình duyệt.

| Ca | Render trước | Render sau | Render + PNG trước | Render + PNG sau |
|---|---:|---:|---:|---:|
| Bloom | 29.66 / 30.45 | 41.52 / 50.90 | 67.02 / 72.05 | 82.79 / 93.14 |
| Gradient Map | 8.28 / 8.73 | 8.31 / 11.66 | 39.82 / 47.30 | 40.11 / 46.42 |
| Pink full | 1309 / 1571 | 1133 / 1139 | 1164 / 1174 | 1178 / 1184 |

Bloom tăng chi phí. Pink sau tối ưu tra trọng số theo bảng có median full thấp hơn trong lượt đo này, nhưng median render + PNG tăng nhẹ. Không kết luận tăng tốc chung. Cache nóng Pink p50 0.07 ms cả hai. Đo ở đầu vào 240×320 cho 341 → 285 ms, không dùng làm dự báo FPS kéo slider.

Tái lập với snapshot CAP131 từ git và cache local đã lưu, không cần export mới.

```sh
mkdir -p .private/cap132/head
git archive 23e4a28 app/src package.json | tar -xf - -C .private/cap132/head
node scripts/capture/measure132.js
node tests/consumers132.js
npm run build
node tests/pink131-browser.js --integrated
```

Wave tiếp theo nên khóa seed/frame Noise và Scatter của LED trước khi đo full. Với Bloom, ưu tiên kiểm đáp ứng rìa ở kích thước lẻ, cùng một cặp tone 0/7 trên ramp và trên ảnh màu tại setting MSX. Tránh áp mode 7 chỉ theo một đường cong khớp ramp xám.
