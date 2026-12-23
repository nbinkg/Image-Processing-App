# Raster 1.01 — Báo cáo tiếp quản và audit độc lập

Ngày: 23/12/2026 · Auditor: ChatGPT · Phạm vi: đọc, đo, thực nghiệm; không sửa repository, commit, PR hoặc deploy.

**Mốc audit và main khi kiểm tra đều là 59e7dabff94c1c4a206a25f37b4de62e0a1e1d78.** Tên commit là “update v1.0”; package thực tế 1.0.1, graph 11, renderer raster-11.

**Kết luận:** Nên tiếp tục trên kiến trúc hiện tại. Editor và cơ chế lưu/render đã có nền tốt; độ đúng của operator và độ đại diện của QA chưa đủ để ký duyệt chất lượng ảnh. Tôi tìm được hai lỗi toán/xử lý mới ở Adaptive Dither và Star Glow dù bộ unit test hiện hành pass, cùng rủi ro watchdog hủy Crystal Prism đang chạy hợp lệ. Chưa có căn cứ công nhận toàn bộ 77 effect hoặc 143 preset đạt fidelity với Effect.app.

## 0. Phương pháp, quyền truy cập và giới hạn

Tôi đọc toàn bộ Raster-101-ChatGPT-GitHub.md trước khi nghiên cứu repository. Sau đó đọc 00-PRIVATE-QA.md, PRISM-pairs.json, manifest, nghiên cứu ban đầu và hồ sơ feedback riêng. Các prompt cũ được xem như tài liệu lịch sử.

Git clone trực tiếp không được cấp credential trong môi trường này. Tôi dùng kết nối GitHub được người dùng cấp quyền: đọc metadata repo riêng, branch main, danh sách 11 commit, tree và nội dung file ở ref cố định. Không yêu cầu tải lại source. Bản source tạm dùng để chạy audit được lấy qua connector; 220 file hiện tại đã đối chiếu chính xác với Git blob SHA trong tree. Đây là xác minh tính đúng bản sao, không phải nghiên cứu mật mã. Các source engine được chạy không bị thay thuật toán.

### Các loại bằng chứng trong báo cáo

| Nhãn | Nghĩa |
|---|---|
| SOURCE | Tôi trực tiếp đọc source hoặc dữ liệu hiện tại tại commit cố định |
| HISTORY | Tôi đọc báo cáo/log/bằng chứng do vòng trước tạo; không gọi đó là test mới |
| RUN | Tôi tự chạy code/test trong lượt này |
| PNG | Tôi tự giải mã và đo PNG gốc được cấp quyền |
| VISUAL | Tôi trực tiếp xem ảnh; không dùng screenshot làm pixel golden |
| INFERENCE | Suy luận từ source và phép đo, kèm giới hạn |

### Thực sự đã tự kiểm tra

- RUN: npm ci từ cache; npm test hoàn chỉnh: **137/137 pass**. Những lần đầu thiếu fixture của bản sao audit đã được bổ sung; không phân loại lỗi thiếu file tạm thành lỗi dự án. Hai comparator test được chạy riêng và pass.
- RUN: **221 ID × 3 ảnh tổng hợp mới**, gồm ảnh đục, alpha biến thiên, nét tần số cao và khổ bất đối xứng. Kiểm render lặp, pack/unpack, render có/không cache và PNG encode/decode: không có sai khác nội bộ ở các ca đã thử.
- RUN + SOURCE: đối chiếu graph được factory hiện tại tạo với ledger: **221/221 bằng nhau về cấu trúc**.
- SOURCE: 16/16 file engine trong lock có SHA-256 khớp; 14/17 input của binding release cũ có bản local để kiểm và đều khớp. Ba mục chưa materialize là Raster.html, hold101.png và lab101.png. Không suy drift chỉ vì binding còn ghi SHA nền 6c76480.
- RUN + PNG: render lại 9 ca PRISM phía Raster: **9/9 khớp RGBA với PNG 1.01 được cung cấp**, gồm Echo và Gameboy Camera không có native.
- PNG: kiểm hash các cặp trong PRISM-pairs; không có hash sai. Đo lại 7 ID native trên đúng ROI 107×130; hai native của mỗi ID trùng RGBA.
- RUN: chạy renderer v0.1 thật từ fcd4d68 để so BridglandDamnman; chi tiết tại mục 8.
- RUN: phép thử bổ sung tìm ra lỗi Adaptive Dither, Star Glow, điểm gián đoạn Bloom và ca Crystal Prism 16 MP không báo tiến độ.
- VISUAL: xem sheet native và các screenshot feedback 0.8. Không coi biểu hiện 0.8 là bằng chứng lỗi còn nguyên trong 1.01.

### Những gì chưa tự chạy được

- Không chạy xong E2E Chrome của repo: script yêu cầu channel chrome tại /opt/google/chrome/chrome, trong môi trường chỉ có Chromium. Không sửa launcher để báo nhầm đã chạy đúng rig.
- Không tự xác nhận build standalone 8,66 MB, offline catalog download, UI watchdog hoặc 4K Chrome trên Mac của Nam. Những kết quả đó trong báo cáo được gắn HISTORY.
- Trình duyệt kết nối timeout. Trình duyệt cloud mở được Effect.app, HTTP 200, nhưng editor báo “REAL-TIME EFFECTS ARE NOT AVAILABLE” do thiếu WebGL 2. Không render hoặc xuất native mới, không vượt đăng nhập, không dùng MCP của Effect.app, không đọc shader/bundle/LUT/texture của hãng.
- Không có toàn văn mọi cuộc trao đổi trước đây. Việc gán quyết định cho Nam/Codex/auditor dựa trên bàn giao, tài liệu lịch sử và source; không phải ký ức về những cuộc hội thoại tôi chưa thấy.

Các kết quả mới là kết quả Node trên môi trường audit, không phải benchmark Mac M3 Max và không phải chứng nhận hành vi mọi browser.

## 1. Toàn bộ dự án từ đầu tới hiện tại

### 1.1 Sản phẩm Nam thực sự muốn

Raster là công cụ xử lý artwork ảnh tĩnh, offline, có layer chỉnh sửa được, dành cho công việc thiết kế. Người dùng thử look, mở group để chỉnh từng effect, mask, opacity và blend; đổi ảnh vẫn giữ công thức; quay lại ảnh trước vẫn giữ crop riêng; lưu project để sửa tiếp và xuất ảnh dùng được.

Effect.app là chuẩn tham chiếu về hành vi và chất lượng, không phải lý do để sao chép giao diện hay tài nguyên. Mục tiêu có hai trục độc lập:

1. Đúng hơn với reference ở cấu hình có đủ bằng chứng.
2. Giữ được look Raster đẹp, đặc biệt Teal đời đầu, dù look ấy không giống reference nhất theo một metric.

Nam đã chấp nhận UI, chức năng, workflow và layer system hiện tại. Không có finding trong audit này đòi rebuild/redesign.

### 1.2 Ai đã làm gì

| Chủ thể | Vai trò có căn cứ trong hồ sơ | Không nên suy diễn |
|---|---|---|
| Nam | Đặt phạm vi ảnh tĩnh/offline; trải nghiệm trực tiếp; cung cấp feedback và reference; yêu cầu bảo toàn UI/workflow/layer và look cũ | Cảm giác ảnh xấu hơn không tự xác định operator gây lỗi |
| Codex | Xây app, engine, schema, recipe, migration, cache, export, tests và QA; triển khai các vòng sửa | Báo cáo QA do phía triển khai tạo chưa phải kiểm định độc lập |
| Auditor trước | Tìm lỗi HSV/alpha/media/save/recipe; phân biệt bốn trục QA; phản biện MAE, state, preset và vấn đề nhìn ảnh | Finding lịch sử không tự còn đúng ở HEAD |
| Auditor hiện tại | Tái lập source/PNG, kiểm logic và thử bất biến bổ sung; tìm lỗi mới; giữ ledger cho các vòng sau | Không tự duyệt thẩm mỹ thay Nam |

### 1.3 Lịch sử phiên bản

Tôi xác minh danh sách SHA qua GitHub và lấy recipes.js tại cả 10 mốc trước; renderer v0.1 được chạy trực tiếp. Phần mô tả thay đổi rộng dựa thêm README từng vòng và FEATURE_PACKET, không phải rerun mọi phiên bản.

| Bản | Commit | Điều đã thay đổi và lý do đáng giữ |
|---|---|---|
| 0.1 | fcd4d68 | Engine ảnh tĩnh tự viết; kiểm bốn primitive; recipe còn nhiều suy đoán. Teal bốn tầng là nguồn look gốc |
| 0.2 | e36fae0 | Editor Media/Layers/Inspector, group/mask/crop/preset. Audit lộ lỗi HSV trung tính, alpha, ngân sách save/open, media history và nhiều topology |
| 0.3 | 6dad42a | Đọc panel hãng rộng hơn, thêm Dry Brush; phím tắt, selection, migration và bốn trục UX/Control/Recipe/Output rõ hơn |
| 0.4 | 13cbc1e | Khóa case bằng input/graph/ROI/seed; thêm phép đo màu, mask, blend, in và holdout TIDAL |
| 0.5 | 7966d31 | Kiểm miền control, field binding, Inspector và transaction; nhận ra field có delta chưa chứng minh ý nghĩa đúng |
| 0.6 | 05a2c4b | Từ thao tác tới PNG, alpha mask, transaction, cache prefix, batch và draft. Nhiều look vẫn chưa khớp hãng |
| 0.7 | 31a17e4 | Recipe chuyển sang contract/slot; rà Add, Riso, film, material và prefix. Nam phản hồi một số look kém đời đầu và chậm hơn |
| 0.8 | b0f54e2 | Tách Original/Match, Curves identity, PRISM/native nhỏ, cache và so lịch sử. Original là chuyển công thức cũ, không phải renderer v0.1 đầy đủ |
| 0.9 | 6c0832f | Sửa các instance Curves/palette/mực/giấy; Echo bớt ám tím, Gameboy trở lại bốn màu. Faded gần màu hơn nhưng mất mật độ biên |
| 1.0 | 6c76480 | Map thêm setting từng instance; sửa neutral blend, Dither Custom, Riso, VHS, Paper Scan, Delete, Star Glow và bảo vệ graph cũ |
| 1.01 | 59e7dab | Kính hữu hạn, Riso registration phân số, Adaptive/OKLab, RGB Shift, sampling Layer Mix, mapping/UID, watchdog/Force stop và BridglandDamnman |

Số catalog phát triển theo hồ sơ: 141 Explore + footer ban đầu; thêm Dry Brush thành 142 Explore + footer = 143 preset tham chiếu. Hiện thêm 1 preset Raster riêng. Vì vậy có **77 effect + 143 preset tham chiếu + 1 sáng tạo = 221 ID**; 220 ID có đối tượng hãng. Frame Drop là bypass tĩnh; 76 effect được phép Add trong editor.

142 recipe trong profile Original là lựa chọn tương thích khác, không phải thêm 142 đối tượng hãng.

### 1.4 Quyết định sản phẩm và lựa chọn kỹ thuật

| Quyết định | Nguồn thẩm quyền hoặc cách hiểu |
|---|---|
| Ảnh tĩnh, offline, chỉnh được từng layer, đổi nguồn giữ công thức | Yêu cầu sản phẩm của Nam |
| Bảo toàn UI/workflow, không rebuild, giữ Teal cũ | Yêu cầu Nam được nhắc lại rõ trong lượt hiện tại |
| Không lấy shader/LUT/texture hãng, không vượt quyền | Ràng buộc Nam |
| JS ESM/Vite, CPU Worker, RGBA8, fast-png, JSON graph, localStorage | Lựa chọn kỹ thuật của Codex |
| Natural cubic trong encoded RGB, thứ tự Master→RGB, C/L theo component blend | Mô hình Raster; chỉ một phần có dữ liệu tham chiếu |
| Oklab grade, ngưỡng vùng EV, signed conversion, RGB stretch 0.1×exp(x) | Lựa chọn/xấp xỉ kỹ thuật, không phải công thức hãng được xác minh |
| 38 material thủ tục và profile film tự tạo | Phương án thay thế hợp lệ về tài nguyên; không chứng minh giống chất liệu gốc |
| legacy9/legacy10, Reset chủ động đổi semantics | Cơ chế bảo toàn do Codex chọn; cần duy trì kiểm migration |
| Hold Faded/Shift/Comics thay vì áp candidate chưa đủ căn cứ | Quyết định kỹ thuật có lý do, không phải parity đã hoàn thành |

## 2. Kiến trúc và chất lượng engine

### 2.1 Bằng chứng truy cập source cụ thể

Các link dưới cố định tại commit audit:

- [README.md](https://github.com/nbinkg/Image-Processing-App/blob/59e7dabff94c1c4a206a25f37b4de62e0a1e1d78/README.md): hướng dẫn BridglandDamnman, ba đường Teal và Force stop.
- [qa/v101/README.md](https://github.com/nbinkg/Image-Processing-App/blob/59e7dabff94c1c4a206a25f37b4de62e0a1e1d78/qa/v101/README.md): phân biệt CORE/NATIVE, 213 ID thiếu PNG PRISM và zero preset khóa đủ state.
- [recipes.js — resolveFactory()](https://github.com/nbinkg/Image-Processing-App/blob/59e7dabff94c1c4a206a25f37b4de62e0a1e1d78/app/src/recipes.js#L6): kiểm slot/operator, tạo instance theo order, chỉ dùng candidate khi action=candidate; catalog thêm preset 144 riêng.
- [graph.js — unpack()](https://github.com/nbinkg/Image-Processing-App/blob/59e7dabff94c1c4a206a25f37b4de62e0a1e1d78/app/src/graph.js#L272): migrate version 1–10 sang 11, gắn cờ legacy theo operator, không resolve factory bằng tên preset.
- [render.js — render()/compose()/run()](https://github.com/nbinkg/Image-Processing-App/blob/59e7dabff94c1c4a206a25f37b4de62e0a1e1d78/app/src/render.js): thực thi thứ tự dưới lên, xử lý group, mask và outer compositing; Curves ApplyMode tách outer blend.
- [spatial.js — glass()/print()/channelAt()](https://github.com/nbinkg/Image-Processing-App/blob/59e7dabff94c1c4a206a25f37b4de62e0a1e1d78/app/src/spatial.js): kính mỏng độc lập, Riso plate và sampling phân số.
- [draw.js — adaptivePalette()/bitmap()](https://github.com/nbinkg/Image-Processing-App/blob/59e7dabff94c1c4a206a25f37b4de62e0a1e1d78/app/src/draw.js): histogram alpha-weighted, median cuts, fallback compact và khoảng cách OKLab.

### 2.2 Phần thiết kế tốt

Engine có các operator dùng chung; không phải một shader riêng theo tên preset. Factory, params của instance, wrapper, source và migration tương đối tách bạch. UID dùng cho editor, slot dùng cho recipe; hai effect cùng loại vẫn độc lập. Đây là nền đúng để sửa một operator rồi kiểm toàn bộ consumer.

Một renderer là chuẩn cho full preview và export. GPU chỉ hỗ trợ draft Grid Split/DOF; không tự coi bản draft là output lossless. PrefixCache có khóa source/crop/graph/asset, giới hạn bộ nhớ và kiểm nhiều tình huống invalidation. PNG thẳng tránh vòng premultiply không cần thiết ở dữ liệu 8-bit không gắn profile.

Validation có giới hạn layer, depth, mask, ảnh, ngân sách project và từ chối version không hỗ trợ. Export tách overlay/debug khỏi ảnh chính. Những cơ chế này có giá trị thực; không nên tháo bỏ để “làm lại engine”.

### 2.3 Nợ kỹ thuật ảnh hưởng chất lượng

- RGBA8 giữa các operator có clipping và lượng tử hóa lặp. Đây là lựa chọn của Raster, không phải bằng chứng pipeline của hãng. Không đề nghị đổi toàn bộ sang float khi chưa đo; riêng tích lũy ánh sáng phải có đại lượng được kiểm.
- Một số mô hình chỉ thể hiện được họ hiệu ứng, chưa xác lập transfer/sampling của reference: kính mỏng, Riso separation/overprint, grain stock, paper, wheel→tint, motion still.
- Cờ legacy gộp nhiều semantics. Chỉ kiểm tên effect hoặc param không đủ biết kernel nào thực sự chạy.
- main.js lớn khoảng 123 kB, trộn điều phối state/UI/worker/export. Hiện chưa có bằng chứng phải refactor toàn khối. Nếu sửa watchdog, giữ phạm vi vòng đời job và có test stale token.
- Nguồn material thủ tục được mô tả bằng role/seed/scale, không phải scan gốc. Hash material chứng minh lựa chọn lặp lại, không chứng minh bề mặt giống hãng.

## 3. QA hiện tại đang đo đúng đến đâu?

### 3.1 Bốn câu hỏi phải tách

| UX | Control | Recipe | Output |
|---|---|---|---|
| Người dùng chọn, chỉnh, lưu, hủy và tải được? | Giá trị tới đúng field, có đúng đơn vị, mode, tác động và vùng giữ? | Đúng instance, thứ tự, revision, enabled, mask, blend, opacity, asset? | Ảnh thực tế có đúng transfer, hình học, màu, hạt, alpha và chất liệu? |
| HISTORY: catalog offline và luồng editor đã rộng; RUN mới chưa có E2E Chrome | RUN: unit pass và source field vận chuyển được; lỗi bất biến Dither/Star vẫn tồn tại | RUN: 221 graph khớp ledger; native state của preset vẫn thiếu | PNG: chỉ 7 ID PRISM, hầu hết appearance-only; không thể ký duyệt toàn catalog |

Đây là lý do “test xanh nhưng ảnh sai” hoàn toàn có thể xảy ra mà không có lỗi nén PNG.

### 3.2 QA có những điểm làm đúng

Manifest khóa input, kích thước, ROI, hash, seed/frame và repeat. Comparator phân biệt synthetic/native, alpha và state chưa biết. Scripts làm mất hiệu lực verdict cũ khi reference không hợp lệ. CORE/NATIVE đã tách; README không khẳng định parity toàn catalog. Source hiện tại khớp ledger và PNG cung cấp nên chưa thấy bằng chứng báo cáo dùng nhầm một engine khác.

Các nhận xét “chưa đủ bằng chứng”, “MAE không phải fidelity” đã có trong hồ sơ cũ. Không công bằng nếu gọi toàn bộ hệ QA là giả hoặc nói auditor trước hoàn toàn bỏ qua chúng.

### 3.3 Những lỗ hổng còn quan trọng

**Oracle chung.** Worker preview, Node expected và PNG đều có thể đi qua cùng kernel sai. So chúng chỉ kiểm nhất quán. Star Glow trả đen ở cả preview và PNG vẫn có thể pass. Adaptive palette đổi sai nhưng lặp ổn định vẫn pass A/A.

**Phản ứng không đồng nghĩa đúng.** Test 12 hash kính khác nhau chỉ chứng minh các lựa chọn cho hình khác. Registration .001 khác .002 không chứng minh độ dịch đúng. Một stock có SD khác stock khác không chứng minh đúng phổ grain. Tests/v101.test.js có kiểm cơ chế hữu ích nhưng vẫn thiếu bất biến của phân bố màu và tính ổn định của screen accumulation.

**PASS tổng có phạm vi hẹp.** scripts/core101.js gán PASS_ENGINE cho trường hợp Worker/PNG delta=0; noResponse chỉ được đưa vào report, assertion cuối chỉ kiểm unstable.length=0. Đây là lỗ hổng gate từ SOURCE, chưa phải tôi sửa report để chạy một mutation. Cần fail hoặc phân loại ngoại lệ có lý do, không gom thành một cờ engine hoàn thiện.

**Verdict một chiều.** scripts/summary101.js đặt CLOSER/WORSE từ MAE trung bình. Các metric phụ đã được lưu và README có cảnh báo, nhưng label vẫn dễ bị trích mất ngữ cảnh. Nên đổi thành MAE_LOWER/MAE_HIGHER hoặc hiện nhiều trục ngang hàng trong báo cáo nội bộ.

**PRISM quá nhỏ để đại diện production.** 107×151 hữu ích cho hồi quy, palette, vùng tông và tái lập; không đủ đánh giá grain/halftone/registration/biên kính ở 1080p/4K. Khi pitch xuống dưới một pixel, aliasing/phase có thể chi phối số đo. Không ngoại suy sự khớp ở ảnh này thành độ đúng ở kích thước khác.

**A/A chưa bao phủ tái khởi tạo state.** Hai file native mỗi ID trùng RGBA xác nhận ổn định của lần thu đó, chưa chứng minh fresh apply → đổi tham số/nguồn → quay lại, hoặc cùng trạng thái sau reload.

**Holdout đã được nhìn thấy.** TIDAL, KITE, PRISM, portrait7 và hold101 đã xuất hiện nhiều vòng. Chúng còn giá trị regression; không còn là đánh giá mù cho mọi quyết định tiếp theo.

### 3.4 Đo PNG gốc lại trong lượt này

ROI x=[0,107), y=[0,130), 13.910 pixel. Giữ nguyên file và watermark; không đo sheet. MAE trên RGB 0–255; biên X đếm cặp ngang lệch luma >45.

| ID | MAE RGB 1.0 → 1.01 | Biên X native / 1.0 / 1.01 | Nhận định đúng phạm vi |
|---|---:|---:|---|
| Curves Add | 0 → 0 | 257 / 257 / 257 | ROI_EXACT ở identity; không chứng minh edited Curves |
| Dither Add | 22,1678 → 19,8471 | 1.034 / 444 / 380 | Màu trung bình gần hơn, thiếu mật độ biên hơn |
| Teal Match | 3,4420 → 3,4446 | 107 / 111 / 110 | Sai số tăng 0,0026 rất nhỏ; chưa đủ để kết luận người dùng thấy xấu hơn |
| Faded Copy | 27,7281 → 27,7281 | 4.288 / 1.016 / 1.016 | Chưa cải thiện; thiếu texture/chi tiết rõ trong ca này |
| Riso Print | 28,7267 → 25,7162 | 277 / 855 / 751 | Tốt hơn ở các đại lượng này, vẫn dư hạt/mực tối |
| Shift | 77,8867 → 77,8867 | 1.059 / 1.313 / 1.313 | Không cải thiện trên cặp ngoại hình hiện có |
| Abstract Comics | 87,1789 → 87,1789 | 1.462 / 1.280 / 1.280 | Không cải thiện; hình học/nét trong ô vẫn khác |

Tôi cũng đo biên Y để tránh chỉ kiểm cấu trúc ngang: Dither native/1.0/1.01 là 2.016/1.394/1.346; Faded là 4.601/2.000/2.000. Đây không phải kết luận mới về toàn bộ ảnh thật, nhưng củng cố việc MAE không thể thay cho mật độ chi tiết.

Riso Print: số pixel luma<64 là native 1.826, 1.0 4.091, 1.01 2.988. Đã giảm bệt tối, chưa về đúng reference.

## 4. Những vấn đề có thể đã bị bỏ sót

### F01 — P1 — Adaptive Dither không bất biến khi nhân số lượng cùng một phân bố màu

**Bằng chứng RUN, độ tin cậy cao.** Input một hàng gồm ba pixel xám đục 0/128/255. Chọn Adaptive, Colors=2, Scale=1, Strength=0, Gamma=1, Distance=RGB. Palette là 64/255. Lặp nguyên hàng thành hai hàng, tỷ lệ màu không đổi: palette thành 43/213; cùng pixel nguồn cho màu đầu ra khác.

**Nguồn:** [draw.js:30–101 — adaptivePalette()](https://github.com/nbinkg/Image-Processing-App/blob/59e7dabff94c1c4a206a25f37b4de62e0a1e1d78/app/src/draw.js#L30), đặc biệt điều kiện trọng số >=510 tại dòng 93. Một pixel đục có weight=255; khi nhân đôi, bin qua ngưỡng được tách phân số, làm đổi quy tắc median cut. Trọng số tuyệt đối điều khiển thuật toán trong khi nó phải phản ánh tỷ lệ phân bố.

Đây không phải vấn đề chọn OKLab hay hãng dùng distance nào: sai lệch xuất hiện ngay trong bước extraction, trước bitmap distance.

**Ảnh hưởng:** Add Adaptive và mọi slot thật sự chọn Adaptive; có thể thay palette khi tăng kích thước/nhân artwork hoặc preview và full có cùng phân bố nhưng số mẫu khác. Không gán lỗi này cho Gameboy/Faded hiện đang dùng Custom.

**Nghiệm thu:** cùng histogram tương đối cho palette giống nhau khi lặp 2/3/8 lần và đổi thứ tự pixel; không rơi màu hiếm có alpha; kiểm cả count 2/4/18. Custom, palette migration và file đã lưu giữ look bằng version rõ ràng.

### F02 — P1 — Star Glow có thể đảo highlight thành đen ở thông số hợp lệ

**Bằng chứng RUN, độ tin cậy cao.** Ảnh 8×8 đồng màu RGB=254, alpha=255. Rays=6, SampleDensity=2, HighlightBoost=1, Colorize=false; các giá trị khác mặc định. Intensity=3 cho 255, Intensity=4 cho 0. Với RGB=240, Intensity=5 cho 198, Intensity=6 cho 0. RGB=255 vẫn trả trắng.

**Nguồn:** [blur.js:328–387](https://github.com/nbinkg/Image-Processing-App/blob/59e7dabff94c1c4a206a25f37b4de62e0a1e1d78/app/src/blur.js#L328). Hệ số mỗi tap có thể vượt miền Screen ổn định; giá trị tích lũy vượt 255 làm (1-r/255) âm ở tap sau, rồi lan truyền trước clamp cuối.

**Vì sao QA cũ lọt:** test so bản cũ có thể bảo toàn chính phép tính sai. Benchmark trắng tuyệt đối có (1-255/255)=0 nên không lộ tình huống gần trắng. Không nên bỏ benchmark ấy; cần thêm mức 240/254.

**Ảnh hưởng:** operator Add và tám preset consumer khi cấu hình/đầu vào kích hoạt; không khẳng định cả tám preset mặc định hiện đều đen.

**Nghiệm thu:** fixture xám 0–255, highlight impulse, saturation và alpha; với Screen/tint trắng, tăng positive intensity không tạo dark inversion. Kiểm toàn miền density/rays/boost theo cặp đại diện, buffer float không NaN/Inf trước RGBA8; giữ semantics file cũ bằng migration có test.

### F03 — P1 về độ tin cậy vận hành — Crystal Prism có ca hợp lệ vượt watchdog im lặng

**RUN:** ảnh 4096×4096 đục, Crystal Prism Ball, Scale=3, Quality=32, Clarity=.2, TiltX=0, TiltY=0; các giá trị khác mặc định. Render Node mất **71.987 ms**, callback tiến độ **0**, peak RSS tiến trình khoảng **250.236 KiB**. Đây là một lượt trên môi trường audit, không phải p95 hoặc benchmark Mac.

**SOURCE:** [main.js — watchJob():404](https://github.com/nbinkg/Image-Processing-App/blob/59e7dabff94c1c4a206a25f37b4de62e0a1e1d78/app/src/main.js#L404) đặt rolling timeout 30 giây, absolute timeout 180 giây. [worker.js:155](https://github.com/nbinkg/Image-Processing-App/blob/59e7dabff94c1c4a206a25f37b4de62e0a1e1d78/app/src/worker.js#L155) cấp progress khi export; preview chỉ cấp cho glow. [spatial.js — glass():1451](https://github.com/nbinkg/Image-Processing-App/blob/59e7dabff94c1c4a206a25f37b4de62e0a1e1d78/app/src/spatial.js#L1451) không nhận/gửi progress.

**INFERENCE, độ tin cậy cao về đường code, chưa có E2E Chrome:** trên rig mất >30 giây cho công việc này, app có thể hủy một job vẫn tính đúng, trước absolute deadline. Tôi chưa tuyên bố Chrome M3 Max của Nam đã timeout.

**Nghiệm thu:** E2E browser với một job tính thật vượt 30 giây vẫn hoàn tất nếu còn tiến triển; silent worker vẫn timeout; heartbeat vô hạn vẫn bị absolute deadline; Force stop và stale token giữ đúng. Bổ sung tiến độ ở các kernel dài, không chỉ tăng timeout hoặc giảm chất lượng export.

### F04 — P2 — Bloom Soft shoulder gián đoạn tại Intensity=0

**RUN, độ tin cậy cao về hiện tượng.** Ảnh đồng màu 250. Tonemapper=Soft shoulder, BackgroundGain=1. Intensity=0 cho 250; .01 cho 230; .02 và .1 vẫn 230; 1 cho 232.

**Nguồn:** early return [blur.js:145](https://github.com/nbinkg/Image-Processing-App/blob/59e7dabff94c1c4a206a25f37b4de62e0a1e1d78/app/src/blur.js#L145) so với shoulder ở composite khi intensity khác zero.

Hiện tượng có thật; việc reference mong muốn tone mapping độc lập hay phụ thuộc glow còn thiếu native. Tôi coi đây là bất nhất điều khiển cần chốt contract, không tự kết luận hãng xử lý sai.

**Đề xuất:** bảo toàn identity ở zero đã được dự án cam kết, làm ngữ nghĩa shoulder liên tục khi rời zero. Nghiệm thu ramp và sweep gần zero; quyết định thay đổi phải có expected transfer công khai, không tune theo preset cuối.

### F05 — P2 — PASS_ENGINE và CLOSER có thể bị hiểu rộng hơn phép thử

**SOURCE + PNG + RUN.** core101.js chỉ xác nhận Worker/PNG và tính lặp ở các assertion chính; summary101.js phân loại gần/xa theo MAE. Hai finding F01/F02 là phản ví dụ cụ thể cho việc đọc pass hiện tại như “operator đúng”.

Không có bằng chứng người viết cố tình khai sai. README đã nói rõ nhiều giới hạn. Vấn đề là gate và label chưa bắt buộc người dùng báo cáo mang theo phạm vi.

**Nghiệm thu:** mutation kiểm comparator/gate phải fail khi cố ý đưa vào dark inversion, palette phụ thuộc số lần lặp hoặc expected control không phản ứng. Report tách render/export consistency, invariants, native state và native measurement; không có label tổng “visual passed” từ ba phần còn lại.

### F06 — P2 — Ngưỡng fallback palette còn thiếu phép kiểm chuyển miền

**SOURCE + RUN.** adaptivePalette() chuyển histogram exact sang compact khi bins.size>=65.536 trước khi xét key đã tồn tại. Trên fixture 65.536 màu xác định rồi lặp lại toàn bộ, palette 4 màu đổi và 53.844/65.536 pixel nửa trên đổi output. Trường hợp này có thể chịu cả lỗi F01; chưa quy toàn bộ delta cho riêng fallback.

**Nguồn:** draw.js:39–40 và 93. Cần tách hai nguyên nhân bằng test extraction riêng sau khi sửa F01.

**Nghiệm thu:** thống nhất quy tắc lựa chọn histogram, ngưỡng theo unique key thực, ổn định theo thứ tự và số lần lặp. Đo error/latency tại 65.535/65.536/65.537 unique; đặt tolerance trước khi xem holdout. Không hứa exact/compact trùng trong mọi trường hợp nếu lựa chọn là phép xấp xỉ.

### P0

Chưa phát hiện P0 trong phạm vi đã chạy: chưa có bằng chứng mất project hiện hành, xuất nhầm dữ liệu riêng hoặc hỏng toàn app. Điều này không thay cho E2E trên rig đích.

## 5. Bảng UX | Control | Recipe | Output theo các ca ưu tiên

Các dòng dưới là kết quả tiếp quản; CSV kèm báo cáo có đủ 221 ID. “Chưa native” không có nghĩa fail engine.

| Ca | UX | Control | Recipe | Output |
|---|---|---|---|---|
| Echo | Giữ group/mask editor | Noise 1.25, Chroma .46; cần kiểm đơn vị và clipping | Zoom Blur + Shape/Add, Range/Intersect → Noise → Curves → Paper Scan | Không có PNG native cùng input. Screenshot 0.8 ám tím/cháy là feedback cũ; không đủ kết luận 1.01 |
| Riso Print | Giữ 10 instance và bốn Mix | Registration phân số đã có; ink/grain còn mô phỏng | Curves L → Riso → Mix → Transform → Mix → Mix → Hue Curves → Displacement → Mix → Curves N | PNG cải thiện màu/tối nhưng dư hạt và sọc giấy |
| Faded Copy | Giữ bốn layer chỉnh riêng | Dither Custom 18 màu; hai material khác nhau | Blur → Mix → Dither → Mix; nhiều node legacy | PNG còn thiếu chấm; cải thiện Adaptive mới không tự sửa Dither Custom ở đây |
| Gameboy Camera | Palette editable giữ nguyên | Custom bốn màu, step 3, Cross grid/Perceptual là lựa chọn Raster | Curves → Dither | Không có PNG native; fix giữ màu không đủ chứng minh đúng pattern/phân bố |
| Receipt | Đừng nhập nhằng Receipt Scans | Motion Blur 17.46/-95°, Dither trắng/đen step 1 | Chín layer; hai texture thay thế, text monospace | Chưa có native; font/Canvas khác Node từng được ghi nhận |
| Fight Club | Giữ group ba tầng | Grain Agfa HDC100 tự mô phỏng; Grade Oklab | Grain → Grade → Curves L | Cần prefix trên da, neutral và shadow; không sửa bằng green cuối |
| Photo Booth | Không cần thêm khung ảnh thẻ | VHS saturation=0, Mono tint #ffcc94 | Blur Multiply → VHS → Mono → Curves L → Scan | Khi VHS đã vô sắc, fixture downstream không đo được contribution riêng từng kênh |
| Shift | Giữ group bốn tầng | Noise outer opacity .095 là lựa chọn giữ; không nhầm Amount 1.25 | Noise → Curves → Halftone → Grid; đang hold semantics | PNG không đổi, UV/phase/pitch chưa khóa native |
| Abstract Comics | Hai Gaussian, hai layer OFF giữ riêng | Blur thứ hai outer .42 Multiply khác blur nội bộ | Tám layer, Mix/Bevel OFF; đang hold | PNG không đổi, không đủ căn cứ quy sọc dư cho Paper một mình |
| Kaleidoscope | Giữ một Crystal Prism | Stone Kaleidoscope đã được map | Một instance, cần test geometry thực | Có SOURCE/HISTORY preview, chưa native PNG |
| Prism Streak | Giữ một Crystal Prism | Stone Strips đã được map | Một instance, đừng tune theo tên | Chưa native PNG; cần lưới và impulse |
| Teal and Peach Match | Giữ profile riêng | Năm tầng theo factory hiện tại | Hai Curves và grain/scan mới | MAE nhích rất nhỏ; không suy ra thẩm mỹ |
| Teal and Peach Original | Giữ profile v1 recipes | Layer parameters legacy | Công thức cũ chuyển qua engine hiện tại | Một số recipe Original khác v0.1; không hứa toàn thư viện exact |
| BridglandDamnman | Preset 144 riêng, editable | Radius 3 outer .18; Grain .19/chroma .20/RelativeScale off; Scan .22 | Curves RGB → Gaussian → Grain → Paper | Tự so renderer v0.1: exact trên hai fixture đục; alpha chỉ khác RGB ẩn ở hai fixture khác |

## 6. Rà shared operators và acceptance criteria

Số consumer bên dưới tính theo summary hiện tại, bao gồm preset sáng tạo nếu có; có thể có slot tắt. Đây là phạm vi hồi quy, không phải điểm fidelity.

| Operator | Phạm vi và nhận định | Phép kiểm tiếp theo có tiêu chí rõ |
|---|---|---|
| Crystal Prism | Hai preset; 12 Stone có hình khác nhưng mô hình kính mỏng chưa đối chiếu transfer native; có F03 | Khóa state 12 Stone trên grid/impulse/alpha ở hai cỡ. So silhouette, outside support, centroid, độ tán sắc và tilt; giữ pixel ngoài hỗ trợ. Job lớn không bị rolling timeout khi vẫn tính |
| Risograph | 12 slot/12 preset; 24 mixer, đăng ký dưới pixel và grain-zero đã có test | Paper cố định; từng plate riêng với sáu hue và neutral ramp, rồi A+B. Đo registration theo pixel ở hai cỡ, coverage trước overprint, màu vùng flat, PSD grain. Seed không ảnh hưởng khi Grain=0 |
| Dither | 17 slot/16 preset, 16 slot bật; F01/F06 | Sửa extraction trước. Fixed Custom palette để tách distance/threshold/pattern, fingerprint các mode thật sự thấy. Palette invariant theo nhân phân bố; cell có anchor alpha phải giữ đúng vùng |
| RGB Shift | 10 instance/9 preset | Zero offset + Distance 0 giữ RGB/alpha dù Stretch âm/dương; red-only không đổi blue/green. Impulse off-center ở hai cỡ đo vị trí phân số; exp stretch là mô hình cần native xác nhận |
| Curves | 112 slot/72 preset kể cả creative, 103 slot bật | Identity exact chưa đủ. Ramp 256 mức, knot không đều, endpoints không ở 0/100, Master/RGB tách rồi phối. ApplyMode C/L độc lập outer blend; so native edited PNG trước chọn interpolation |
| Color Grading | 26 slot/26 preset, 25 bật | Neutral identity, Strength 0/.5/1; từng zone EV/tint/saturation trên ramp linear-exposure và màu da. Chốt wheel/zone transform bằng state native, không suy từ hex bằng nhau |
| Hue Curves | 9 slot/8 preset | Flat neutral; hue wrap, gần xám, màu bão hòa, HSV/OKLab độc lập. Khóa từng đường và mode, so trước/sau Amount |
| Levels | 26 slot/18 preset | Xác nhận signed UI mapping và luma-only bằng ramp mỗi kênh; black/white reversal, gamma, output endpoints. Từng phép đổi phải có đơn vị và provenance |
| Layer Mix | 66 slot/41 preset; 63 bật | Base/Scan bằng nhau chỉ chứng minh chung một sampler. Dùng impulse cạnh, checker và ảnh alpha ở zoom/rotate phân số; Fit/Tile/outside, key, matte, blend-if và outer opacity độc lập |
| Film Grain | 22 slot/22 preset | Stock tự tạo chưa phải emulsion chuẩn. So mean/variance, spatial spectrum, chroma correlation và response theo zone, ở hai cỡ và trên da thật có quyền |
| Paper Scan | 32 slot/30 preset | Distortion 0 độc lập frequency đã được kiểm; mode 1 còn approximate | Flat patch tách relief khỏi warp/contrast; đo hướng/chu kỳ vân, amplitude displacement và tonal slope. Không chỉnh scan để bù Curves |
| Bloom | 15 slot/15 preset | Tonemapper mới chỉ Clip/Soft shoulder; F04 | Near-zero sweep và ramp shoulder, impulse halo radius, threshold/knee. Không đánh đồng tám transfer native nếu chưa có capture |
| Halation | 7 slot/7 preset | Source trắng nhuộm halo là mô hình Raster | Isolate background gain, threshold/knee, diffusion, spread/compensation, màu lõi/quầng; không suy đúng từ output sáng hơn |
| Star Glow | 8 slot/8 preset; F02 | Glow stability trên near-white và impulse; test density/boost/intensity tương tác, giữ full export, legacy và stale callbacks |
| VHS | 9 slot/9 preset | Signal grid/luma/chroma và static frame tự mô phỏng | Tách color delay/fringing/vertical shift/noise; cùng phase/seed, độ phân giải hai cỡ. Histogram vô sắc không chứng minh đúng sampling |
| Grid Split | 6 slot/6 preset | Mapped fast path, adaptive merge và guides đã có; Shift vẫn cần state | Compare fastGrid/core trên cấu hình đủ điều kiện, partial tiles, alpha, border và fractional stroke; landmark nội ô, guide đứng yên khi UV đổi |

Các effect còn lại đã nằm trong graph/dispatch/catalog run mới và CSV 221 ID; không có PNG native mới để ký duyệt output từng effect. Các gap như Halftone, Threshold, DOF, Texture Blur, Displacement, Paper Cutout, Pixel Sort, film và Canvas/font tiếp tục giữ đúng Need trong ledger, không đổi thành pass chỉ vì chạy xong.

## 7. Regression và nguy cơ regression

1. **Sửa shared kernel có thể đổi nhiều preset, nhưng không phải mọi consumer đều đi nhánh mới.** Faded, Shift, Comics giữ legacy; báo cáo phải ghi effective semantics. Đừng xóa cờ toàn cục để “cho fix lan tới”.
2. **Giữ 1.0/0.9 không đồng nghĩa giữ mọi file 0.1–0.7.** Lịch sử đã ghi migration cũ có đổi hình. Bằng chứng 660 graph 1.0 khớp và 220 graph 0.9 khớp là HISTORY trên fixture cụ thể, không bảo đảm project người dùng bất kỳ.
3. **Original là recipe profile; Bridgland là một phục dựng cụ thể.** Không dùng thành công của một Teal để chứng nhận 142 Original.
4. **Màu trung bình tốt lên trong khi texture xấu đi.** Dither mới và Faded lịch sử là ví dụ đã đo. Cần gate theo các thuộc tính cần giữ, không một điểm tổng.
5. **Tối ưu bằng đổi số mẫu/độ phân giải export sẽ thay sản phẩm.** Chỉ tối ưu tương đương trước; thay thuật toán phải có revision.
6. **Cache hit cực nhanh không đo thời gian chỉnh sửa tổng thể.** Có thể chỉ là lấy buffer đã lưu; phải tách prefix reuse, source decode, render, encode và download.
7. **Watchdog chống treo có thể biến job chậm thành lỗi.** Heartbeat giả không chứng minh render dài thật vẫn sống; F03 bổ sung ca thiếu.
8. **Node/Chrome/OS có khác biệt Canvas/font.** Theo HISTORY, ASCII/Scatter/Text/Blob Tracker có sai khác. Không áp ngưỡng Node exact để che hoặc kết tội output browser.
9. **Quản lý màu còn giới hạn.** io.js có đường browser cho profile, PNG untagged 8-bit đi thẳng; kiểm sRGB/P3 trước đây không chứng minh mọi ICC/16-bit/HDR. PNG xuất RGBA8 không phải bảo toàn master màu rộng.
10. **Fixture đã quen dễ bị tune quá mức.** Thay đổi sau khi nhìn holdout khiến nó trở thành regression fixture. Phải ghi lại và tạo fixture mới để đánh giá độc lập tiếp.

## 8. Những gì cần giữ nguyên và mức đã sửa

| Hạng mục | Tình trạng có thể nói | Cần bảo toàn |
|---|---|---|
| HSV neutral, alpha nonlocal, Soft Light, crop/media/save budget | Tests hiện hành liên quan pass trong lượt RUN; source khác các lỗi v0.2 đã mô tả | Không mở lại lỗi cũ chỉ từ tài liệu lịch sử |
| Resolver/slot/instance/order | SOURCE và 221 graph hiện tại khớp ledger; cấu trúc roundtrip mới pass | UID riêng, slot riêng, UI đảo render; không flatten group |
| Native PRISM | Tôi tự đo lại đúng số liệu chính; Raster render lại khớp file cung cấp | File gốc/watermark/ROI/hash giữ nguyên |
| 1.0→1.01, 0.9→1.01 migration và UI flows | Có HISTORY chi tiết; tôi chưa rerun đầy đủ baseline hai engine/UI | Giữ fixture cũ, graph cũ và đối chiếu renderer tương ứng |
| Crystal/Riso/RGB/Dither semantic fixes | SOURCE + tests cho thấy đã triển khai các cơ chế cụ thể | Không gọi “đã sửa xong effect”; còn transfer native và F01–F03 |
| Echo/Gameboy/Receipt/Fight Club/Photo Booth | Nhiều recipe/control đã được sửa so với vòng cũ | Không tự vá theo tên preset, không gộp Receipt/Receipt Scans |
| Teal Match / Original / Bridgland | Ba đường độc lập có lý do sản phẩm | Không tự update graph user thành factory mới |

Tự kiểm BridglandDamnman với renderer v0.1:

- PRISM: RGBA exact, hash 1385614661ad8edcb20abf6909337316f351df6af705d2b4a8c146f965ab3799.
- portrait7: RGBA exact, hash ce4679a1bc1a183d2fe0f79e29246420eeea5030891f4a76369382b63f0af0e0.
- line8: 6.956 byte khác, tất cả dưới alpha 0; không pixel nhìn thấy khác.
- alpha.png: 2.318.813 byte khác, tất cả dưới alpha 0; không pixel nhìn thấy khác.

Không gọi hai ca cuối là PIXEL_EXACT. Chúng cũng không phải bằng chứng look bị hỏng khi ghép nền.

## 9. Reference và phép thử còn thiếu

**Thiếu quan trọng nhất:** state-matched native, không phải thêm một bảng tên control.

| Gói capture | Dữ liệu cần lấy bằng UI/quyền hợp lệ | Điều kiện nghiệm thu |
|---|---|---|
| State chuẩn chung | Input SHA, pixel dimensions, crop, color space, seed/phase/playhead, revision, toàn instance/mask/wrapper/material và repeat | Hai bản A/A, một vòng A→B→A hoặc fresh apply; không trộn phiên/panel khác frame |
| Crystal | 12 Stone, grid/impulse/alpha, 512 và 1024 hoặc lớn hơn; từng optical control | Đo geometry và hỗ trợ, không chỉ hash khác nhau |
| Riso | White paper + patch tự tạo; solo A/B/C/D, sáu hue, neutral ramp, registration/grain | Plate trước overprint được khóa; stock/màu mực có provenance |
| Dither | Fixed Custom palette, gamma=1/strength=0 rồi từng biến; mode distance và pattern đọc đúng nhãn/enum | Extraction được loại khỏi bài distance; fingerprint pattern phân biệt được ở cùng input |
| RGB Shift | Impulse/cạnh màu, center lệch, offset phân số, Stretch âm/0/dương | Đọc vị trí kênh và không gian tọa độ, không chỉ delta |
| Color operators | Edited Curves Master/RGB/C/L; grade zones, Hue Curves, Levels signed | Ramp và patch từng kênh, các phép tổ hợp theo thứ tự |
| Material/Layer Mix | Bitmap tự sở hữu dùng cùng ở hai app, fit/zoom/rotation/key/blend | Tách sampler/compositing khỏi khác biệt scan không có quyền |
| 11 preset được nêu | PNG cuối và prefix ở tầng nghi; cụ thể Echo, Riso, Faded, Gameboy, Receipt, Fight Club, Photo Booth, Shift, Comics, Kaleidoscope, Prism Streak | Khi thiếu prefix native chỉ kết luận tầng khác giữa hai Raster, không gọi tầng đầu sai hãng |
| Thẩm mỹ | Artwork và chân dung thực có quyền, chữ nhỏ, vùng da/neutral, kích thước giao thật | Nam duyệt giữ look độc lập với metric fidelity |

Nếu seed hoặc state native không khóa được, chuyển phép thử sang distribution/geometry có repeat và sai số baseline; giữ APPEARANCE_ONLY cho so cuối. Không ép pixel-exact bằng suy ngược tham số.

213/220 ID chưa có PRISM native tương ứng, gồm 75 effect và 138 preset. 0/143 preset đủ state native. Pinkish Off-White còn thiếu card/panel; không tự coi nó bị xóa hoặc tự chứng nhận recipe hiện tại.

## 10. Chiến lược kỹ thuật phiên bản tiếp theo

**Ưu tiên đề nghị: correctness trước, rồi measurement theo operator, cuối cùng tối ưu tương đương.** Không thêm tính năng sản phẩm hoặc renderer song song.

| Thứ tự | Một mục tiêu chính | Căn cứ | Acceptance |
|---|---|---|---|
| A | Sửa Adaptive extraction | F01 là lỗi dữ liệu nhỏ, độc lập native | Bất biến phân bố + alpha + cap; existing Custom/legacy không đổi ngoài revision được chấp thuận |
| B | Sửa Star Glow ổn định | F02 tạo ảnh sai hoàn toàn trong miền hợp lệ | Near-white/impulse không dark inversion, không NaN/Inf; kiểm tám consumer và graph cũ |
| C | Sửa điều phối job dài | F03 đo render thật 72 giây, zero progress | Browser job thật >30 giây hoàn tất; silent/absolute/Force stop/stale vẫn đúng |
| D | Làm gate diễn đạt đúng và bắt lỗi cơ chế | Bộ 137 test pass vẫn lọt F01/F02 | Tests đỏ trước fix; mutation có chủ ý bị bắt; report tách bốn trục và từng loại bằng chứng |
| E | Khóa calibration bốn operator ưu tiên | Native state chưa đủ; shared impact rõ | Solo → prefix → full preset trên chart/cỡ lớn/alpha/holdout mới; không retune cuối để bù đầu |
| F | Rà nhóm màu, material và consumer | 112 Curves, 66 Mix, 32 Scan… liên quan rộng | Mỗi field có canonical semantics/unit/revision/provenance; unknown không bị nâng thành verified |
| G | Tối ưu đúng output trên rig đích | Nhiều số speed cũ chỉ một cold sample hoặc cache lookup | 5 phiên xen kẽ trước/sau cùng máy, đủ chuỗi tương tác cho p95; đo cold/prefix/full/export/RAM; PNG theo hợp đồng không đổi |

C với D không bắt buộc refactor main.js. Tiến độ theo hàng/chunk và job token trong renderer hiện tại có thể đủ; phải đo trước khi mở rộng.

Cho performance, không áp một SLA chung cho mọi effect. Crystal 32 sample, Star 720 tap và tone LUT là ba khối lượng khác nhau. Mục tiêu cần ghi theo kích thước/graph/settings/thiết bị. Ngưỡng draft hiện có có thể giữ cho ca đã định; không dùng nó để hạ sampling export.

Chỉ sửa preset Match sau khi operator solo và binding của slot đủ bằng chứng. Shared fix phải có danh sách consumer thực sự đi nhánh mới, kể cả layer OFF và hai instance cùng loại. Original/Bridgland và project user là tập bảo vệ riêng.

## 11. Master prompt giao Codex

Tệp Raster-Next-Codex-Master-Prompt.md đi kèm chứa chỉ thị triển khai và acceptance cụ thể. Đây là kế hoạch tuần tự: mỗi stage một mục tiêu chính, giao bằng chứng trước khi chuyển stage. Trong phiên audit hiện tại chưa có bước triển khai nào được thực hiện.

### Hồ sơ duy trì cho vòng sau

Baseline hiện tại: 59e7dab · graph 11 · package 1.0.1. New findings F01 Adaptive, F02 Star, F03 long-job watchdog, F04 Bloom near-zero, F05 QA scope, F06 palette cap. Known unresolved: native states, textures, locked/held recipe semantics, edited curves/color transfer, browser/OS differences và performance rig đích.

Tại lần audit sau cần commit mới, danh sách file thay đổi, run ID/binding, report test, PNG cùng case hoặc bổ sung reference hợp lệ. Tôi sẽ đối chiếu trực tiếp với các finding này trong cuộc trò chuyện hiện tại; không coi lời “đã fix” hoặc số test tăng là bằng chứng đóng finding.

### Tài liệu kiểm chứng kèm theo

- Raster-101-Audit-221-ID.csv: đủ 77 effect, 143 preset tham chiếu, 1 sáng tạo; tách dữ liệu lịch sử và RUN Node.
- Raster-101-Audit-Evidence.zip: dữ liệu số/log và script audit; không có ảnh native, screenshot riêng, source vendor hoặc source repository.
- Báo cáo không nhúng/đóng gói lại reference riêng vào sản phẩm hay tài liệu phát hành.
