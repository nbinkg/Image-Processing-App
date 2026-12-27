# CAP150 · Khôi phục kiểm thử lịch sử

HEAD `e0d1f46c8024b0f6afe13ce26dd89ad207c8d493` + patch test local. Không sửa app, catalog, golden hay workflow. Không thu ảnh Effect.app.

[Run #55](https://github.com/nbinkg/Image-Processing-App/actions/runs/52091435531/job/161070943012) và [#56](https://github.com/nbinkg/Image-Processing-App/actions/runs/52107426075/job/161122354578) dừng ở npm test. Cả hai sai hash graph Receipt và đòi 11 slot v4 khi có 13 rồi 14. Tái hiện riêng trên HEAD trước sửa. Sau hai sửa đầu, 6/6 test trong hai file đạt. Chrome offline sau đó tái hiện lỗi Bloom ở reopen101.

## Đối chứng

- `9c9d1d1` không resolve trong lịch sử local. Dùng đúng baseline [CAP110](capture110.md) và [CAP111](capture111.md) `9c9d1d9`. Chạy catalog từ git archive trên cùng máy, so từng node, thứ tự và tham số. Cả 25 graph White sau phục dựng khớp JSON gốc. Receipt thừa duy nhất marker #71 v2 ở layer index 6. Marathon thừa #14 v2. Các graph còn lại có thêm #4 v2 hoặc mặc định màu phụ #11 mới khi chỉ lưu Stops. Chỉ khôi phục trong test. Vẫn kiểm golden font máy trên Mac, glyph cố định và Save/Open như trước.

| SHA-256 graph | Trước | Sau, trùng bản gốc |
| --- | --- | --- |
| Receipt | `2eded2c0744622efdc2df8e5cb37f3aad5d56eeaff9ee116bdb7ab38b44b90a4` | `8f2d7a48e050b1faa70d359b4fe2a23796d614b645a31d35a084075b8e9e1af1` |
| Marathon | `04ea3e75091e42a58d5dc6a127805305409b5373020d7996c02032e9fa8df4ca` | `f0c783b2a589e9153a9844be1101103f7c301148234b9735f48284ecc88cd0da` |

- Receipt RGBA trên hai fixture gốc giữ `8141ac73… / 21716812…` theo font Mac và `762a6762… / af454db7…` theo glyph cố định.
- [Danh mục stock kiểm độc lập](../../tests/capture128.test.js) dựa trên CAP129, 132, 134, 135, 142, 149. Trong 66 slot #75 có 14 v4 gồm cả Faded Copy và Contour, 1 v5 Pink trực tiếp trong recipe, 2 v6 Stretch của Receipt và Receipt Scans. Kiểm ID, revision, SHA đủ 64 ký tự, 8 file phân biệt, dedup key, graph lồng ẩn, Reset, Save/Open, thiếu file và sai SHA theo MIME.
- [Reopen](../../tests/reopen101.js) dùng ảnh 8×8 RGB 250 đục. Xóa marker trên layer mới giữ Threshold/Knee/Boost 204/.4/.6 thay vì 160/0/1. Với Gain 1.5, Intensity 4, tổ hợp lai này ra 108. Chạy graph gốc từ `73269d2` trên renderer khi đó và hiện tại cho cùng SHA RGBA ở cả bốn trường hợp. Unmarked ra 0 (`2c893cd4…`), Soft shoulder .01 ra 230 (`a2d21f84…`). V3 ra 255 và 250. Kiểm riêng v3 và fresh v4, Undo về ảnh cũ, tải PNG và so RGBA. Dither cũ cũng phục hồi đúng Pattern Bayer ở Strength 0. Cả 7 ca offline đạt.

## Checkout sạch và khóa nguồn

Clone local từ HEAD, chỉ sao các patch kiểm thử, không có thư mục riêng từ máy làm việc. macOS, Node 24.22.1, Chrome 159.0.8154.113. Chạy tuần tự các lệnh trong [still.yml](../../.github/workflows/still.yml), không publish artifact.

- npm ci, 311/311 test (97,36 s, 0 skip), build (2,57 s). HTML `9fa65a64a3c922dbbc89853fe67d6fe23f76fe1f7627b28c4c72e5826506c326` khớp bản tracked. 17 bước đầu đạt, có cả reopen101 trên HTML sạch.
- 6 cặp PNG tải thật web/offline bằng nhau từng byte sau giải mã. Bypass 960×1200 (`ab77879e…`), edited, back, reopened, batch-preserved và relink 720×1200 (`8f7f7893…`).
- Lượt đầu qa:full dừng ngay ở tests/workers.js:17. Checkout `6ae4db7` tái tạo đúng khóa cũ. So với HEAD, CAP146 đổi marker #14, CAP148 đổi #4 và CAP149 đổi Contour 83-ui3. Dùng scripts/lock.js --freeze trên checkout sạch sau khi lưu bản cũ. Chỉ thay SHA của tone, spatial, graph, mixStock, recipes và frozenAt. Không thay checks, controls, comparator, RGBA kỳ vọng hay dung sai. Chạy lại qa:full từ đầu với ID mới `ci-cap150b`.
- 663/663 phép so worker preview với PNG đạt trên offset, orbital và atlas3. Qua 220 lượt tải project, 220 lượt tải PNG, 1 mục motion bị khóa. 76 ca Add/Reset. active6 ghi 60 dòng control và 24 dòng option NODE_DIFFERENCE giữa Node và Chrome ở ASCII, Scatter, Text và Blob. Đây là các khác biệt cần phân biệt với so sánh preview Chrome và PNG. 4 dòng preview-only và 7 dòng chỉ dành cho migration.
- scripts/audit.js và scripts/chart.js đã chạy và báo BLOCKED_REFERENCE theo chính sách checkout sạch do thiếu chart, poster và manifest riêng. Không dùng kết quả này làm chứng nhận native.

## Gate phát sinh và kết quả cuối

Lần chạy kế tiếp tới `scripts/factory7.js:129` mới dừng. `visible(undefined)` xảy ra vì trace có cả tham số đã được validate theo revision mà không có widget. Script kiểm danh sách tường minh và giá trị trước khi ghi `ENGINE_ONLY`, vẫn từ chối trường lạ. Đã kiểm 7 trường hợp trong 220 ID của factory. Faded và Contour có UnderShoulder, Contour có SourceLowSoftness, Pink và Crumpled có MapBlur, Pink có TextureInfluence, MSX ASCII có ToneIndex. Không thêm control hoặc thay tham số render.

Chạy lại trọn nhóm release sau sửa với `RASTER_RUN=ci-cap150c` và `RASTER_PARALLEL=0`. Cả 25 lệnh của workflow đã có kết quả exit 0 trên Mac. Các lệnh 1–17 chạy một lần. Lệnh 18 chạy lại từ đầu sau từng lỗi downstream. Nhóm cuối đạt trên cùng ID. Đối chiếu đủ 218 hash trong build.json và manifest nguồn với working tree. Không kích hoạt GitHub Actions hoặc tải artifact lên GitHub.

| Nhóm | Thời gian lệnh thành công |
| --- | ---: |
| Cài, unit, build, Chrome version | 101,10 s |
| 13 lệnh browser từ e2e đến state6 | 129,25 s |
| qa:full, 32 tiến trình con tuần tự | 949,25 s |
| CORE và 7 bước sau đến profile6 | 107,48 s |
| Tổng các lệnh thành công | 1.287,08 s |

Hai lần qa:full dừng trước đó lần lượt mất 0,51 s và 812,75 s. CORE ghi nhận 221 ID, 894 phép thử A/B chính, 0 không phản ứng và 0 bất ổn trong nhóm này.

**Theo dõi riêng** · So hai báo cáo controls.json của lượt b và c, tại #30 Distance → Luma, `options.Luma.repeatDelta` đổi từ 0 thành 41.520 byte. A/B chính của Distance thử OKLab và Perceptual. Giá trị tùy chọn lồng này nằm ngoài assertion của CORE. Các hash PNG active6 và options6 của Chrome không đổi giữa hai lượt. Chưa xác định nguyên nhân, giữ cả hai kết quả, không đổi kernel hoặc loại phép đo.

Bằng chứng cục bộ trong `.private/cap150/` gồm timing.tsv, các log trước/sau, history.log, diffafter.log, bloom.log, checklock.log, controls-b.json, png.log, web/, offline/ và 55 mục release trong ci-cap150c/ với core.json, build.json, controls.json và trace.json. Không cần các file này để chạy workflow từ checkout sạch.
