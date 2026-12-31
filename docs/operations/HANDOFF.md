# Bàn giao Raster Still · CAP188

Bản local trên main `158a51a` bao gồm cả patch CAP187 chưa commit. [Báo cáo và lệnh tái lập](../../qa/v101/capture188.md) · [Ledger](../../qa/v101/ledger188.json). Build offline 98.416.711 byte và web đã qua cùng 29 bước, khóa nguồn `c7965591`. Đối chiếu CAP187 bằng manifest trước khi dùng lại số đo. Biên nhận nằm tại `.private/engine188` và `.private/stages/p188-1798683044-full`. Không có thay đổi format project hoặc backend mặc định.

Group đục tách kênh và Gradient ngang có thể giữ kết quả trên GPU. Hãy kiểm số lần upload, readback và draw riêng khi thử graph mới. Shape, Range, Gradient xoay, alpha và nhánh không hỗ trợ vẫn có ranh giới xử lý riêng. Chưa đo thiết bị thứ hai hay chuyển ảnh có effect với cùng benchmark. Không suy tốc độ mọi graph từ ca 24 MP. Chưa commit, push hoặc phát hành.

## Mốc CAP187

Bản local trên `158a51a` đã qua 29 bước kiểm. Xem [benchmark, quy trình chạy lại và giới hạn](../../qa/v101/capture187.md) và [các hash](../../qa/v101/ledger187.json). Bản offline 98.402.669 byte dùng cùng nguồn với web. Không đổi phiên bản tài liệu. Chưa push hoặc phát hành. Khi được phép đẩy lên GitHub, kiểm CI đúng SHA, xác minh artifact và thử thêm GPU khác trước khi suy rộng kết quả hiệu năng.

## Mốc Engineering Hardening trước đó

Baseline được khóa ở `28828d1`, CI #94 thành công. Bản bảo trì dùng cùng phiên bản project và giữ nguyên thuật toán xuất. Xem [kết quả và SHA](../../qa/v101/hardening.md), [kiến trúc](../engineering/ARCHITECTURE.md), [trạng thái](../engineering/IMPLEMENTATION_STATUS.md).

Lượt cuối đã qua 29 lệnh local trong 35m45s. 32 bước qa:full, 394 unit Node và 11 Rust đều qua. 145 graph, 144 preset Worker, 89 slot texture và 16 cặp PNG web/offline giữ nguyên RGBA trên tập đo CAP186. Bước tiếp theo sau khi chủ dự án cho phép đẩy patch là kiểm lần chạy GitHub đúng SHA, tải artifact clean, đối chiếu Raster.sha256 và đo thời gian thực so với #94. Chưa merge hoặc phát hành.

## Kiểm tại máy

Sau khi cài theo [README](../../README.md), dùng Chrome desktop. Kiểm nhanh cùng bản vừa build bằng các lệnh sau.

```sh
npm run build
node tests/wasm156.js
npm run e2e
npm run offline
node tests/crop10.js
node tests/watch101.js
node tests/mediaHardening.js Raster.html "$(mktemp -d)"
```

`npm test` tạo WASM trước khi chạy unit. Chỉ dùng `npm run test:prepared` khi đã xác minh cùng bản WASM. Xem đầy đủ Rust, browser, profile và release trong [still.yml](../../.github/workflows/still.yml). Với full gate tuần tự, dùng một ID mới cho nhóm release, tối đa 24 ký tự.

```sh
export RASTER_RUN="local-$(date +%s)" RASTER_PARALLEL=0
npm run qa:full
node scripts/core101.js
```

Tiếp tục các bước sau core trong workflow với cùng ID. Khi ngắt giữa qa:full, chỉ dùng `npm run qa:full -- --resume` nếu giữ nguyên nguồn, môi trường, đầu vào, artifact và ID. Các bước có biên nhận hợp lệ được dùng lại. Đổi bất kỳ đầu vào nào thì dùng ID mới. Không ghi đè golden hoặc chép kết luận cũ cho revision mới.

## Lưu trữ và phát hành

- Giữ các bằng chứng cũ đã theo dõi, fixtures, mã nguồn và lockfile. Run thô mới ở `qa/v101/runs/<id>/` và scratch trong `.private/` nằm ngoài commit. Chọn báo cáo gọn, hash và proof cần thiết vào `qa/v101/`. Không xóa run duy nhất còn cần để tái lập.
- Ba nhóm kiểm trên GitHub dùng cùng candidate. Mỗi nhóm kiểm lại hash trước và sau. Job `clean` chỉ đóng gói sau khi mọi nhóm thành công. Thư mục QA có artifact riêng. Sau khi giải nén bản phân phối, dùng `shasum -a 256 -c Raster.sha256` từ thư mục chứa file.
- Tiếp tục giữ `Raster.html` trong checkout cho tới khi chủ dự án chọn kênh phân phối khác. Khuyến nghị GitHub Releases cho các bản đã duyệt sau này với HTML và checksum, web đóng gói riêng. Không gửi dữ liệu QA riêng. Workflow không publish. Cần chấp thuận riêng trước khi merge hoặc phát hành.

## Ghi chú lịch sử

### Bàn giao cục bộ

Bắt đầu tại [trạng thái](../engineering/IMPLEMENTATION_STATUS.md) và [hướng dẫn](../../README.md). Người dùng có thể mở Raster.html độc lập hoặc chạy Vite loopback. Dùng Open để nạp project mẫu. Đối chiếu từng ID tại [bảng QA](../../qa/v2/index.html).

Engine và preset đã khóa trước holdout. Đọc [QA](../../qa/v2/README.md) trước khi thay đổi. Nếu đổi renderer, dùng version mới, giữ QA v1 và chọn ảnh holdout mới. Muốn kết luận parity, cần Nam cung cấp log và ảnh native đúng snapshot. Không cần các bằng chứng này để sử dụng app.

Không có thay đổi production, Git remote hay deployment. Không phân phối gói handoff, thư mục .private hoặc dữ liệu QA riêng. Bản đóng gói người dùng là Raster.html. Có thể khôi phục phiên bằng file project tải xuống.

## Engine · audit local 104
Baseline `cb9581f`. Chỉ kiểm local, giữ giao diện và graph đã lưu. Bằng chứng cục bộ trong `.private/r104/`. Phân biệt phép thử của Raster với đối chứng có cùng trạng thái từ hãng.
- 1 · VERIFIED 160 lượt Scatter Range, 60 cache hit, 80 dùng worker xuất riêng, 320 PNG không lệch. Đã đổi seed và thay sprite cùng khóa. Lỗi cũ chưa rõ nguyên nhân, giữ nguyên engine. Xem scatter.json.
- 2 · VERIFIED 9 ca semantic. Dither Custom chưa bung màu nay dùng cùng bảng RGB8 khi chọn OKLab (v3), Layer Mix bitmap xoay 90° dùng lượng giác chính xác (v2). Graph cũ giữ pixel. Diff 544/8192 và 258/1089, alpha 0. Xem semantic.json.
- 3 · VERIFIED glass.json, 792 PNG trên 12 Stone × 2 cỡ. Facets=2 làm vùng dịch Crystal và Kaleidoscope co còn 79 pixel trên lưới 129². BLOCKED_REFERENCE cho hình học hãng, không chỉnh hệ số.
- 4 · VERIFIED 52 ca PRISM gồm solo, prefix, full, thử tách lớp. Faded Copy MAE RGB 27,7281, SSIM Y 0,47194 ngoài watermark, APPEARANCE_ONLY. Chưa có PNG native cùng trạng thái. Giữ factory.
- 5 · VERIFIED Chrome M3 Max. Đã giữ RGBA 200 ca bổ sung, 75 cặp benchmark và 10 cặp Motion Blur 4K. Cold p50/p95 của Motion Blur 4K loạt 10 cặp giảm 5872/6123 → 3278/4029 ms. Bảng đo timings.md trong .private/r104.
- 6 · VERIFIED `73269d2` local. 156 unit, browser E2E và offline, 666 graph baseline, 663 cặp worker/PNG, 221 ID trên chart và holdout. 62 ca preset giữ nguyên RGBA, 160 lượt Scatter cuối không lệch. Chỉ Dark/Light thay đổi trong 894 field so với bằng chứng cũ. 328 option giữ nguyên. Xem [kết quả và giới hạn](../../DOTAudit/2312/Raster-104-engine.md). Không có native cùng state cho ba preset hay 12 Stone.
