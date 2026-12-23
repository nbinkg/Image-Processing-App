# Raster — Master prompt cho vòng tiếp theo sau audit 1.01

Tiếp tục repository nbinkg/Image-Processing-App từ commit 59e7dabff94c1c4a206a25f37b4de62e0a1e1d78, Raster 1.01, package 1.0.1, graph 11. Đọc AGENTS.md, docs/README.md và FEATURE_PACKET hiện hành, rồi đọc Raster-101-Independent-Audit.md cùng evidence kèm theo. Báo cáo audit là tập giả thuyết/bằng chứng cần kiểm lại, không phải chỉ thị bỏ qua source hiện tại.

Mục tiêu duy nhất của vòng này là làm engine ảnh tĩnh đúng hơn, QA đo đúng hơn và render đáng tin hơn. Giữ UI, workflow, layer system, Media, crop từng ảnh, Undo, preset groups, mask, project/preset và export hiện tại. Không rebuild, đổi skin, thêm timeline/video/cloud, scaffold lại hoặc tạo renderer song song. Không commit, PR hay deploy trong task này nếu Nam chưa giao riêng.

Làm tuần tự. Mỗi stage chỉ có một mục tiêu chính; xong stage phải ghi bằng chứng và kết luận trước khi sang stage tiếp theo. Không trộn calibration bốn operator vào cùng một diff không thể truy nguyên. Không chạy hai suite nặng cùng lúc, không bật RASTER_PARALLEL=1.

## Các ràng buộc phải giữ

- Project/preset user đã lưu không tự resolve lại theo tên factory mới. Đổi semantics phải có version/migration phù hợp trong engine hiện có, cùng đối chiếu graph và PNG.
- Giữ riêng Teal and Peach Match, Teal and Peach trong Original, BridglandDamnman. Không tự đổi look đã duyệt để giảm MAE.
- Không xóa hàng loạt legacy9/legacy10. Faded Copy, Shift và Abstract Comics hiện có node được hold bằng semantics cũ; ghi rõ effective revision của từng slot.
- Không gộp hai instance cùng loại. UID editor khác slot factory. UI trên xuống khác thứ tự render dưới lên.
- Không lấy source, proprietary shader, LUT, texture, font hoặc asset của Effect.app; không dùng MCP Effect.app hoặc vượt quyền. Có thể dùng UI, tài liệu công khai và native PNG được cấp quyền. Reference riêng ở ngoài repo/dist/app.
- Thiếu reference hoặc UI live không chạy: ghi đúng block, tiếp tục các kiểm tra local không phụ thuộc; không bịa state hoặc xin tải lại source khi repo đã truy cập được.
- Chỉ dùng PNG gốc cùng input/dimensions/ROI/state để đo. Screenshot là preview/feedback, không phải pixel golden. Không xóa watermark.
- Không dùng tổng control, catalog, test pass hoặc một tỷ lệ phần trăm chung làm visual fidelity. Mọi kết luận ghi SOURCE, HISTORY, RUN, PNG hoặc INFERENCE.

## Stage 1 — Sửa tính bất biến của Adaptive palette

Tái hiện test đỏ sau bằng public API renderer và adaptivePalette():

Input A là ba pixel xám đục [0,128,255], input B lặp nguyên hàng A hai lần, phân bố màu tương đối giống nhau. Adaptive, Colors=2, Scale=1, Strength=0, Gamma=1, Distance=RGB. 1.01 cho palette A [64,255], B [43,213].

Đọc draw.js::adaptivePalette(), đặc biệt điều kiện split bin với weight>=510. Xử lý nguyên nhân phụ thuộc trọng số tuyệt đối; không sửa bằng special case tên preset hoặc fixture. Đồng thời kiểm chính sách fallback khi đủ 65.536 unique: hiện code có thể chuyển compact ở pixel kế tiếp dù key đã tồn tại. Tách ảnh hưởng fallback khỏi lỗi split bằng phép thử riêng.

Acceptance:

1. Palette theo histogram tương đối ổn định khi lặp toàn ảnh 2/3/8 lần và hoán vị thứ tự pixel, count 2/4/18; cùng RGB/alpha và cùng cấu hình cho expected rõ.
2. Alpha 0 không sinh màu; alpha weighting đúng trên 1/96/128/255; màu hiếm có phủ không bị rơi ngoài contract đã ghi.
3. 65.535/65.536/65.537 unique có test riêng cho exact/compact, deterministic và giới hạn memory. Nêu tolerance xấp xỉ trước khi mở holdout.
4. Không làm đổi Custom palette và file cũ ngoài revision chủ động. Adaptive→Custom giữ output cùng palette hữu hiệu; sửa một swatch, Undo, save/open và Reset vẫn đúng.
5. Rerender tất cả Dither consumer, phân biệt slot Adaptive với Custom và legacy; không hứa Gameboy/Faded được sửa nhờ patch extraction.

## Stage 2 — Sửa Star Glow không ổn định ở near-white

Tái hiện test đỏ: ảnh 8×8 đồng màu RGB=254, alpha=255, Rays=6, SampleDensity=2, HighlightBoost=1, Colorize=false; tham số khác mặc định. Intensity=3 trả 255, Intensity=4 trả 0. RGB=240 với Intensity=5 trả 198, =6 trả 0.

Đọc blur.js::blur() nhánh id=23, gate, trọng số tap và screen recurrence. Chọn mô hình tích lũy ổn định có kỳ vọng toán rõ; không chỉ clamp output cuối để giấu hệ số sai.

Acceptance:

1. Với tint trắng và đóng góp sáng dương, tăng Intensity không tạo dark inversion trên uniform gray/near-white; có ramp 0–255 và impulse.
2. Kiểm tương tác Rays × SampleDensity × HighlightBoost × Intensity, không chỉ mỗi biến riêng. Không NaN/Inf trong tích lũy trước RGBA8.
3. Giữ alpha theo contract hiện có; ẩn RGB không nhuộm pixel nhìn thấy. Tint/gradient/ColorAmount và outer blend/opacity/mask độc lập.
4. Kiểm tám consumer: Chromatic Light Streaks, Y2K Street, Y2K Summer, Teleshopping, Night Vision, Infrared Pink, hrungy light glow, Star Burst; bảo vệ file cũ theo revision cần thiết.
5. Giữ phép benchmark trắng, nhưng thêm 240/254 và highlight cục bộ. Xuất ngay sau kéo vẫn khớp full settled.

## Stage 3 — Làm watchdog phân biệt job dài với job bị treo

Audit đo Crystal Prism 4096², Ball, Scale=3, Quality=32, Clarity=.2, TiltX=0, TiltY=0, tham số khác mặc định: Node khoảng 72 giây, zero callback tiến độ. main.js::watchJob() có rolling timeout 30 giây và absolute 180 giây. worker.js chỉ cấp progress preview cho Star Glow, spatial.js::glass() không phát progress.

Tái hiện trên browser/rig đang dùng, ghi đúng khi không gặp timeout vì máy nhanh hơn. Mục tiêu là vòng đời job đáng tin cho operator nặng, trong renderer hiện có. Không chữa chỉ bằng nới timeout vô hạn, hạ chất lượng export hay heartbeat giả từ timer không phản ánh công việc.

Acceptance:

1. Có phép thử browser công việc thật >30 giây hoặc rig kiểm soát được tốc độ, còn tiến triển thì hoàn tất PNG native. Không thay bằng chỉ mock đồng hồ.
2. Silent worker vẫn hết hạn; worker báo nhịp vô hạn vẫn bị absolute deadline; callbacks muộn không cập nhật state.
3. Force stop giữ file batch đã xong, cho retry mục bị ngắt; Esc/Stop after current vẫn chờ ảnh hiện hành đúng thiết kế.
4. Preview và export đều được bao phủ; thông báo tiến độ không gán mọi operator thành Star Glow.
5. Đo cold render, cancel latency và memory. PNG sau thay đổi tương đương ở các ca không đổi thuật toán; không thêm kiến trúc scheduler mới nếu chỉ cần báo tiến độ theo hàng/chunk.

## Stage 4 — Làm gate QA diễn đạt đúng phạm vi và bắt được lỗi cơ chế

Giữ CORE/NATIVE tách riêng. Đọc scripts/core101.js, probe.js, summary101.js và comparator tests. noResponse hiện được lưu nhưng không phải assertion fail cuối; PASS_ENGINE chủ yếu xác nhận preview/PNG nhất quán. CLOSER/WORSE hiện dựa vào MAE.

Acceptance:

1. Test F01/F02 là regression thực sự; cố ý tái đưa bug vào phải làm gate đỏ. Đừng viết test chỉ lặp lại công thức triển khai.
2. Field không phản ứng chỉ được bỏ qua khi có điều kiện/mode/fixture/ngoại lệ được review và pin; không có whitelist chung theo tên effect.
3. Report phân biệt: render/export consistency, invariants, control semantics, recipe state và native visual measurement. Không nâng synthetic hoặc appearance-only thành reference pass.
4. Thay nhãn hoặc bắt buộc scope MAE_LOWER/MAE_HIGHER; hiện cùng dark/clipping, edge X/Y, texture và geometry. Không cộng thành điểm giống tổng.
5. Run mới bind đúng build/input/graph/assets/revision; dữ liệu thiếu/sai hash/stale phải làm mất hiệu lực verdict cũ. Không sửa SHA để vượt gate và không ghi đè bằng chứng 1.01.

## Stage 5 — Khóa calibration của từng shared operator

Mỗi sub-round chỉ xử lý một operator, theo thứ tự Crystal Prism → Risograph → Dither → RGB Shift. Trong từng sub-round, xác minh binding/đơn vị/mode/revision trước; sau đó solo; rồi cumulative prefix, wrapper/mask/blend/material; cuối cùng full preset. Không đổi nhiều operator để cân một ảnh cuối.

Ca tối thiểu:

- Crystal: 12 Stone trên grid/impulse/alpha, hai kích thước; silhouette, support, centroid, tilt/refraction/reflection/chroma/clarity. Hai consumer Kaleidoscope và Prism Streak.
- Riso: plate riêng A/B/C/D, sáu hue và neutral, giấy cố định; registration dưới pixel ở hai cỡ; coverage và overprint tách grain/phase. InkScatter hiện là attenuation đơn giản, không tự gọi đó là mô hình tán xạ native đã xác minh.
- Dither: sau khi extraction ổn, dùng palette Custom cố định để đo distance, gamma, threshold và từng pattern. Xác minh enum bằng UI có cùng PNG, không chọn mode chỉ vì MAE thấp nhất một ảnh.
- RGB Shift: impulse/cạnh màu ở center lệch, offset phân số, Stretch âm/0/dương, hai cỡ và alpha. Zero offsets + Distance 0 là identity; kênh solo chỉ đổi đúng kênh. Hệ số exp đang là mô hình Raster, không phải công thức hãng đã biết.

Để nâng trạng thái native, khóa input SHA, crop, decoded size, color space, slot/revision, enable/archive, mask/wrapper, asset, seed/playhead và repeat. Native thiếu state giữ APPEARANCE_ONLY. Thiếu prefix native thì chỉ ghi firstLocalDelta giữa hai bản Raster.

Acceptance mỗi sub-round: một bảng control/đơn vị/provenance; ảnh solo/prefix/final cùng case; một ảnh mới không tune; metric theo thuộc tính của operator; danh sách mọi consumer và delta ngoài vùng dự kiến. Không chấp nhận chỉ “12 hash khác” hoặc “24 slider hoạt động”.

## Stage 6 — Rà phần còn lại theo dependency và bảo toàn look

Một sub-round một operator hoặc một nhóm phụ thuộc không thể tách: Curves; Color Grading; Hue Curves; Levels; Layer Mix; Film Grain; Paper Scan; Bloom; Halation; VHS; Grid Split; rồi các operator còn lại theo ma trận 221 ID. Rà cả instance OFF và revision cũ.

Các ca preset bắt buộc: Echo, Riso Print, Faded Copy, Gameboy Camera, Receipt (khác Receipt Scans), Fight Club, Photo Booth, Shift, Abstract Comics, Kaleidoscope, Prism Streak và ba đường Teal.

Giữ topology Echo: Zoom Blur với Shape/Add + Range/Intersect → Noise → Curves → Paper Scan. Giữ hai Gaussian và hai layer OFF trong Comics. Với Faded, tách hai Mix khỏi Dither; material sai không được che bằng tint. Fight Club kiểm Grain→Grade→Curves L; Photo Booth kiểm VHS trước Mono; Receipt giữ chín layer và ghi rõ font/texture thay thế.

Kiểm Bloom near-zero: RGB=250, Soft shoulder, BackgroundGain=1 hiện từ Intensity=0 trả 250 sang .01 trả 230. Chốt expected transfer liên tục, bảo vệ zero identity hiện hành hoặc trình bày quyết định khác có căn cứ; không coi một zero bypass pass là đủ.

Acceptance: mọi thay đổi có source/function, graph/slot, reference scope, nguyên nhân và PNG kiểm được. Đủ 77 effect + 143 preset tham chiếu + 1 sáng tạo trong bảng UX | Control | Recipe | Output, nhưng ô thiếu native phải tiếp tục ghi thiếu.

## Stage 7 — Tối ưu tương đương sau khi đúng

Chỉ tối ưu các đoạn đã profile. Không lấy cache lookup làm cold render. Không hạ độ phân giải, samples hoặc chất lượng PNG export để đạt số tốc độ.

Acceptance:

1. Cùng máy/browser/build/input/settings, chạy trước/sau xen kẽ ít nhất 5 phiên; tách cold, prefix reuse, full refine, decode, encode/download, cancel và peak memory.
2. Có đủ chuỗi tương tác để báo p95; ba lần cold không phải một p95 đại diện mọi thao tác.
3. Bằng chứng output tương đương theo contract; thuật toán đổi phải có revision riêng và kiểm toàn consumer.
4. Giữ ba đường Teal, project legacy, mask, alpha và PNG export ngay lúc thả. Nam duyệt look riêng; metric không quyết định đẹp thay người dùng.

## Kiểm cuối và bàn giao

Chạy tuần tự các checks phù hợp FEATURE_PACKET: npm ci, npm test, npm run build, npm run e2e, npm run offline và QA run mới; chạy thêm tests migration, profile/palette, watchdog, editor/crop, reset/catalog khi phần thay đổi yêu cầu. Không tuyên bố đã chạy lệnh bị môi trường chặn.

Native CLI ghi đè report chỉ được chạy trong bản sao audit riêng, sau khi đủ reference. Không chạy native101.js lên bộ bằng chứng duy nhất. Giữ log thất bại và lần chạy hoàn tất, không gộp thành một kết quả.

Bàn giao:

- Diff nhỏ theo từng mục tiêu đã hoàn tất; không đụng UI ngoài vấn đề thực sự cần sửa.
- Finding F01–F06: tái hiện trước, nguyên nhân, sửa gì, test sau, còn thiếu gì; phân biệt fix local với match native.
- Bảng 221 ID và consumer effective revision; bảo toàn file cũ/Original/Bridgland.
- PNG và metric có case identity, benchmark đúng rig và giới hạn.
- Những điểm blocked vẫn chỉ rõ cần input/panel/state/PNG nào, không tự đổi thành pass.

Nếu điều tra bác bỏ một nhận định của auditor, trình bằng chứng cụ thể và cập nhật kết luận. Không sửa code để chiều báo cáo; sửa theo hành vi được kiểm chứng và mục tiêu sản phẩm.
