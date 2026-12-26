# CAP128 · Layer Mix 75 và giới hạn Gaussian 72

Local trên main `deea3b41ef822dc0fd5f8c10e1adcd574b55646d`. Engine `2fe4cae96053`. **Dùng v3 cho 6 slot mới trong bản local có stock.** Add Layer Mix thông thường giữ v2. Không migrate graph, không đổi Gaussian, Noise, Echo hoặc Teal. Link vào .private chỉ mở được trong worktree QA.

## Đối chứng

[Ảnh 1:1](../../.private/cap128/proof.png) có ba cột Effect.app, procedural tại HEAD, stock v3. Xem từ trên xuống theo thứ tự Tile 1,31, Overlay, Overlay → Multiply, Contour Lines, Dot Matrix, Receipt, Bvel Wave. Chú ý đường xoắn trên giấy, vùng trắng bên phải ramp, bụi ở cổ áo và nếp trên vải. [Ba lượt render, hash và state](../../.private/cap118/75-2fe4cae96053/wave.json) · [MAE, peak, tọa độ, số điểm lệch và crop](../../.private/cap128/results.json).

21 PNG mới qua UI Free ở 16 nhóm, không dùng lại PNG cũ làm chuẩn cho 75. Tái dùng 66 readback và nguồn ảnh thật CAP121. Không tải lại 21 PNG khi đổi engine. Cùng nguồn và cỡ, crop full, layer solo hoặc cặp được bật, wrapper Normal 100%, không mask, Key tắt, Matte None, Rotation 0. PNG chart 480×320 đo y < 216, ảnh thật 480×640 đo y < 500. Hai chart RGB riêng kiểm ngưỡng. Giá trị frame giữ theo từng receipt, Contour 0:00.4 trên ramp và 0:00.2 trên RGB/ảnh thật, Bvel 0:00.5 và 0:00.4. Không suy frame khi UI không hiện. Các ảnh thật cùng một nguồn độc lập. Không suy parity cho preset đầy đủ.

| Ca, RGB MAE / 255 | Procedural | Cùng file, sampler cũ | v3 | Ảnh thật cũ → v3 | Phạm vi |
|---|---:|---:|---:|---:|---|
| 9-ui3 Paper Towel Print Overlay 52% Tile | 20,677 | 8,499 | 0,00032 | 16,982 → 0,00022 | PASS |
| 9-ui2 Multiply 11% Tile | 3,469 | 1,832 | 0,00199 | 3,265 → 0,00114 | PASS |
| 9-ui3 → 9-ui2 | 24,261 | 9,844 | 0,00189 | — | PASS cặp trên chart |
| 83-ui6 Contour Lines Normal Stretch | 10,093 | 103,061 | 0,02859 | 15,471 → 0,02302 | NEAR |
| 91-ui5 Dot Matrix Screen 52% Tile | 12,001 | 9,600 | 0,00047 | 10,708 → 0,00050 | PASS |
| 13-ui6 Receipt Screen Fill | 22,616 | 10,543 | 0,08743 | 24,908 → 0,07448 | NEAR |
| 89-ui2 Bvel Wave Screen Fill 1,40 | 8,132 | 0,839 | 0,09742 | 8,284 → 0,03979 | PASS |

PASS trong bảng giới hạn ở các lớp và vùng vừa kiểm, không thấy lệch cấu trúc đáng kể, peak không quá 1 trên cả chart và ảnh thật. Không có ca nào được gọi pixel-exact. Không có FAIL rõ toàn ảnh trong sáu lớp. **FAIL** khi chỉ thay file ở Contour vì còn thiếu ngưỡng Blend If. **NEAR** ở Contour có peak 7 trên ramp, 14 trên RGB và 11 trên ảnh thật. Receipt còn một điểm chênh 90 ở (185,0) trên chart, 5 điểm chênh trên 10 trên ảnh thật, peak 31. Thử làm tròn nửa lên cải thiện Bvel nhưng xấu hơn ở giấy, giữ mip float vẫn còn điểm lệch. Chưa xác minh precision khi lọc sát trắng, không tune thêm.

- Ảnh panel đang chọn, response đúng URL và hash file xác định asset. Thử chỉ thay file khi giữ v2, sau đó cô lập geometry bằng Normal 100% với cùng JPEG giấy. Tile lấy tâm pixel, lặp từ góc trái trên, bước texel bằng max(tỉ lệ texture/canvas theo hai trục) × Zoom. Stretch và Fill lấy tâm ảnh, chia bước cho Zoom, lọc tuyến tính và nội suy hai mức mip khi thu nhỏ. Tile 1 / 1,31, Stretch và Fill cho MAE 0,016 / 0,0016 / 0,326 / 0,264, peak ≤2. Kiểm A/B/A bằng readback và preview trên các nhóm đổi zoom. Overlay và Multiply ở 1,31 có peak 1. Không áp mô hình cho scanIndex hay effect khác.
- Panel Contour có ngưỡng ảnh dưới 89,64%, Multiply có 30,63% với tay nắm mềm. Wedge khớp luminance RGB mã hóa hệ số 0,299/0,587/0,114, chuyển 228–229 ở Contour. Tại đầu trắng, độ phủ đo 0,909 ở 254,09 và 0,114 ở 254,89. Áp ramp 254–255 cả ảnh và texture khắc phục peak Dot 131 → 1, ảnh thật 115 → 1, chart Multiply 19 → 1. Đây là mô hình thực nghiệm. Độ mềm và handle khác chưa được xác minh. [Lượt trước khi sửa đầu trắng](../../.private/cap128/preGate.json).
- **UNVERIFIED** với upload texture riêng vì Free khóa input. Chỉ kiểm Raster bằng bitmap bất đối xứng 9×5 có alpha và vạch 1 px. Chưa có đối chứng xoay, mọi blend hay toàn stack gồm các lớp ngoài pilot.

## File và phiên bản

[66 slot](assets128.csv) · [Bản ghi local và URL](../../.private/cap128/inventory.json) · [Registry](../../app/src/mixStock.js). 41 preset, 63 layer bật trong 39 preset. 66/66 InternalBlend trùng sau chuẩn hóa. 63 có nguồn Fit, ba exception giữ nguyên. Radio lịch sử khớp 65/66. Đọc lại Dot Matrix cho 91-ui5 là Tile. 58 slot có 34 SHA khác nhau, trong đó 57 slot bật thuộc 36 preset. Hash file gốc và RGBA giải mã bằng @napi-rs/canvas ghi riêng trong CSV. Asset giới hạn QA local.

| SHA đầu | Cỡ | Slot bật v3 local |
|---|---|---|
| 519c6051 | 2048×2048 | 9-ui3, 9-ui2 |
| 45d1343d | 1920×1304 | 83-ui6, 89-ui2 |
| 8b6557e2 | 1920×1254 | 13-ui6, 91-ui5 |

48 HOLD_OUTCOME cần PNG cùng state, kể cả các layer dùng cùng SHA nhưng có đường cong hoặc gate khác. 2 HOLD_STATE ở Receipt Scans 12-ui10 và Scribble Frames 87-ui3. 2 HOLD_LEGACY ở Faded Copy. 8 BLOCKED_ASSET gồm Abstract Comics, 6 slot khác bị giới hạn và placeholder Vintage Poster. Xem từng ID trong CSV. Không dùng tên hay procedural ID để đồng nhất file.

[Bản local](../../.private/cap128/Raster.local.html) 18.416.705 byte, SHA-256 `60a0de9c270d59fdbad93e2bfe4a73f858ea913abb1660d99ee98fbea4a69d00`. [Bản thường](../../Raster.html) 12.281.788 byte, tăng 4.250 byte so với HEAD. Kiểm cả 34 file, bản thường không thêm ảnh. Black paper 3734d902 đã có từ trước. Bản local chứa mỗi JPEG mới một lần trong main. Project local tham chiếu stock theo SHA, cần mở với bản có registry tương ứng. Custom vẫn nhúng, file thiếu có relink. Unknown stock, thiếu file hay sai SHA đều báo lỗi. Reset trên v3 giữ Scan. Resolve trước khi commit history. QA cache dùng graph, engine, backend, size, file SHA và RGBA. Reuse 66/66 frame ở lượt sau.

## Regression và chi phí

- [Consumer](../../.private/cap128/consumers.json) trên cùng Mac và font. 41 preset cùng Echo, Teal Match, Original, BridglandDamnman × 4 fixture. 180/180 snapshot cũ khớp RGBA. 18/20 ảnh của năm preset thay đổi đúng phạm vi khi chọn bản local. Khôi phục 6 node khớp HEAD. Ngoài nhóm này không đổi. 7,02 s.
- [Chrome offline local](../../.private/cap128/offline.json) 10,45 s, 20 lượt so PNG tải thật với canvas, gồm Add, Reset, Delete, Undo/Redo, mở lại, preset, custom relink, embedded và bảy so sánh native trên chart. Tổng RSS các process Chrome chụp sau từng bước từ 1.055 đến 1.477 MiB, không phải bộ nhớ riêng của texture. [E2E bản thường](../../.private/cap128/e2e.log) 23,29 s gồm batch, crop, mask, alpha, JPEG và relink trước sửa cuối chỉ ở v3. [41 test mục tiêu](../../.private/cap128/unit.log) 6,30 s. Capture thành công cộng dồn 58,50 s theo profiler, chưa gồm khảo sát và lần thử dừng trước export. Wave cuối cold 9,59 s và warm 2,77 s.
- [GitHub #34](https://github.com/nbinkg/Image-Processing-App/actions/runs/51929629705/job/160555457267) success ở deea3b4, không phải CI cho diff local. Đã render lại hai phía của [bốn chuyển đổi preview v2](capture127.md#bốn-thay-đổi-preview-được-kiểm-riêng) trên chart. Hash sau của 7-add, 7-edit, 72-add, 72-edit lần lượt de83a901246e, 580cb9f7866b, 2c89085b9407, 7a528bde7e24. Giữ nguyên golden.

### Gaussian v2 giữ CPU

[Đo worker Chrome 159](../../.private/cap128/perf.json) trên Mac M3 Max 36 GiB trước sửa cuối riêng id75. Một lượt mỗi trạng thái, ms, không suy p95. Cold gồm tạo worker và decode. Warm preview dùng cache, warm export render lại từ nguồn đã decode. Cột encode dùng buffer full sẵn có. RSS cây Chrome lấy mẫu 100 ms.

| Cỡ, Strength / Aspect | Vòng tap | Draft cold/warm | Full cold/warm | Encode | PNG cold/warm | RSS đỉnh MiB |
|---|---:|---:|---:|---:|---:|---:|
| 512², 14/0 | 19.922.944 | 132/0,2 | 127,8/0,2 | 24,9 | 157,1/78,7 | 778 |
| 128², 50/2 | 16.924.672 | 108/0,2 | 98/0,2 | 4,5 | 96,6/50,6 | 732 |
| 1080p, 14/0 | 157.593.600 | 304,7/1,4 | 627/1 | 122,6 | 765/532,9 | 1.068 |
| 3840×2160, 14/0 | 630.374.400 | 769/0,4 | 2.323,1/3,3 | 443 | 2.799/2.158,5 | 1.691 |

12 PNG giải mã khớp full trên fixture opaque. 1080p terminate ở 1% sau 10 ms, worker mới chạy lại 624,6 ms, không nhận kết quả cũ. Chỉ kiểm hủy ở worker. **HOLD** 4K 50/2, 8.568.115.200 vòng theo trọng số hai trục, không chạy. Không thay sample hay GPU.

### Chạy lại tuần tự trong worktree có dữ liệu QA

```sh
node scripts/capture/inventory128.js
npm run qa:wave -- --scope=75
npm run build && node scripts/capture/local128.js
node tests/mix128-browser.js
node --test --test-concurrency=1 tests/{capture127,capture128,semantic104,wave118,graph,operators106,order,echo105}.test.js
mkdir -p .private/cap128/head
git archive deea3b4 app/src package.json | tar -x -C .private/cap128/head
node tests/consumers118.js .private/cap128/ 75
npm run offline
node tests/perf128.js
```
