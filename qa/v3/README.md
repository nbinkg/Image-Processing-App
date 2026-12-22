# Raster 03 · Kiểm chứng ảnh tĩnh

22/12/2026 · Bản làm việc từ `e36fae0` · macOS arm64, Node 24.22.1, Chrome 159.0.8154.113. Phạm vi giới hạn ở ảnh tĩnh. Chưa phát hành.

Mở [bảng tra 220 ID](index.html) trong trình duyệt, lọc tên rồi mở **Thiếu và nguồn**. Dùng [matrix.csv](matrix.csv) để lọc theo cột. [inventory.json](inventory.json) có graph Raster, bằng chứng, trạng thái và yêu cầu chụp tiếp theo từng ID. Xem [bảng phím](shortcuts.md) và [tổng hợp](summary.json).

| UX | Control | Recipe | Output |
|---|---|---|---|
| Trong HTML offline, mở và tải project cùng PNG của 219 ID trên ORBITAL. Frame Drop khóa Add. | 77 panel Add/Reset, 973 hàng hiển thị, kể cả Blend và Opacity. 723 lượt đọc lại A→B→A hợp lệ trên 71 effect. | 142 preset Explore, 832 instance. Trùng thứ tự render và số lần xuất hiện của 142 nhóm. 129 nhóm còn trùng mắt, archived, blend và opacity ngoài của các con. Footer chưa mở được. | 660 ca preview đầy đủ và PNG Raster cùng máy, sai khác RGBA giải mã 0 byte. Có 2 PNG hãng chỉ so ngoại hình, 0 bộ PNG cùng trạng thái đã xác nhận. |
| Phím, đổi nguồn, crop, relink, undo, chọn nhiều ảnh và hủy batch đã chạy. Chưa kiểm Windows thật. | 565 lần trên 65 effect vừa đổi preview vừa hồi đúng. 108 lần không đổi, 50 còn sai khác khi trả A, 7 không kiểm được. | Chưa xác nhận hết mask, đơn vị, asset, blend nội bộ và giá trị lưu. 102/142 thiếu playhead. | Mọi ID đều thiếu bằng chứng để ghi MATCH_REFERENCE hoặc PIXEL_EXACT với hãng. Ngoại hình còn **xấp xỉ, chưa xác minh**. |

## Bằng chứng từ Effect.app

- Đối chiếu [Explore](https://effect.app/explore) với [baseline](../v2/inventory.json) theo ID duy nhất. Thấy 77 effect và 142 preset Explore. Thêm `preset:dry brush`, không thấy ID bị bỏ hay đổi tên. Bỏ qua kệ lặp. [Pinkish Off-White](https://effect.app/effects/pinkish-off-white-wzy) là footer riêng. Mở link rồi nạp chart vẫn không hiện stack. Raster giữ bản ước lượng trước đây. Chưa có căn cứ kết luận preset bị xóa.
- [Panel gốc dưới dạng dữ liệu](panels.json) ghi những gì UI hiển thị. [Add/Reset](settings.csv) tách hai lần đọc ngay khi thêm trên stack trống. 75 bộ trùng. Threshold Distance hiện 0 rồi 1 và Stripe Minimum Thickness hiện 0 rồi 0,001. Cần kiểm sau khi đã đổi giá trị, cả hai lần Add hiển thị dưới min. Exposure 0,00 với step 0,01 và Gamma 2,20. Cột đơn vị chưa đọc được để UNKNOWN. Nhãn có dấu hỏi chỉ là gợi ý. 973 hàng có cả nhóm và widget nhiều input. 602 trường [probe Raster](controls.json) chỉ mô tả bản này.
- [Mỗi lượt thử](readback.csv) ghi input, A, B, A đọc lại và số pixel đổi theo bốn vùng preview chart. So RGB sau khi chờ 75 ms, cắt ở y < 450 trên chart 512², chia tại x = 256 và y = 225. Đây là phép dò phản ứng, chưa chứng minh ROI đích, vùng giữ nguyên hoặc PNG. 65 lượt chuyển checkbox có thêm trạng thái panel. Chưa quét hết dropdown, tổ hợp ẩn/khóa hay kiểm bằng ảnh ở từng mode. Sáu input tint không đổi được B và Blob Tracker gián đoạn ở Debug Mask. Cần chụp lại với giá trị B khác, khóa seed và pause, lấy hai baseline để loại nhiễu.
- Chưa có A→B→A hợp lệ cho Curves (Apply mode, kéo điểm và đọc lại tọa độ trên gray ramp), Classic Film, Instant Film, Vintage Film, Infrared Film, Black & White (stock và Amount). Cần panel có quyền phù hợp. Ink Bleed cần thử custom mask, Texture Blur, Displacement và Layer Mix cần texture, Scatter cần sprite. Blob Tracker còn thiếu box type, line type và line style. [Danh sách capture](matrix.csv) ghi tên và chỉ số control cần mở lại theo ID. BLOCKED chỉ áp dụng cho phần quan sát bị chặn.
- [Stack](stacks.csv) ghi hàng theo thứ tự render từ dưới lên, giữ số thứ tự UI từ trên xuống và instance riêng. [Bảng setting hai bên](settings-side-by-side.csv) ghép khi chỉ có một tên tương ứng sau chuẩn hóa. SAME NUMBER chỉ có nghĩa hai số hiển thị bằng nhau. Khác thang đo, hệ tọa độ, đơn vị hoặc mode có thể cho kết quả khác. Không coi giá trị tại playhead là default khi Add hay giá trị preset lưu. 5.756 hàng con có nhãn và input, chưa có preset nào xác minh hết setting. Không dùng mẫu không rõ thời điểm để suy frame xuất.
- [Năm panel mask](masks.csv) gồm Shape và Range của Zoom Blur trong Echo, hai Gradient của Motion Blur trong Smudged Scan và Gradient của Levels trong Neon Split. Cần xác nhận operation, invert, feather, vị trí và thứ tự theo UID, nhất là khi trùng effect. Không thấy panel không chứng minh không có mask.
- Chrome đăng nhập được vào editor. Với Echo, Export full size hiện Upgrade to Pro. Thử Export và ⌘S với Exposure 0 EV cũng không thu được PNG mới để giải mã. Không cấp quyền mới, mua gói hay lấy tài nguyên gốc. Hai file cũ không chứa trạng thái đầy đủ. Chưa thể cô lập tầng đầu tiên lệch với hãng cho bất kỳ ID nào.

## Khác biệt nhìn thấy

[Hai PNG Raster tải bằng Chrome](downloads.json) so với PNG riêng đã kiểm SHA, chart 512×512. Loại khỏi phép đo vùng watermark 148 ≤ x < 365 và 463 ≤ y < 489. Còn 256.502 pixel. Giữ nguyên file gốc, cả hai đục hoàn toàn. Không dùng làm chuẩn alpha. Cột số ghi Raster trước, mẫu sau.

| Phép đo trên chart | Shift | Abstract Comics |
|---|---|---|
| Bề rộng lưới trung vị | 2 / 2 px trắng | 4 / 4 px đen |
| Pixel tối, max RGB < 64 | 50.491 / 48.806 | 45.708 / 43.622 |
| Pixel màu, max − min > 32 | 131.573 / 131.534 | 0 / 0 |
| Số đoạn tối ngang | 3.152 / 5.642 | 3.255 / 2.894 |
| Trung bình RGB | 117,44 / 101,64 | 187,74 / 189,61 |
| Độ lệch chuẩn kênh G vùng giấy | 7,86 / 4,61 | 3,87 / 3,77 |
| Sai lệch tâm mốc | 0,48–1,50 px, 4 mốc | 1,26–1,83 px, 3 mốc |

- **Shift** sáng hơn, mảng mực liền hơn, vân mạnh hơn. Đếm pixel màu gần nhau vẫn bỏ sót các khác biệt này. Noise 9,5% thay cho 100% quan sát được là lựa chọn riêng. [18 phép thử trên chart](shift-sweep.csv) dẫn đến Frequency 145 và InkMix 0,18. Khoảng đỉnh xanh 3,60 px so với 3,67 px, giá trị 278 ở Raster cho 2,61 px. Đây chỉ là chỉ báo trên một đường đo. Pitch và độ phủ được kiểm riêng trên xám phẳng. Grid dùng bản đồ UV cố định nên Seed không hoạt động. Trên ATLAS 3 kiểm màu tâm ô với UV bằng 0 và bật lại, chưa có ảnh dọc của hãng để xác minh độ dịch.
- **Abstract Comics** còn thừa 2.086 pixel tối và 361 đoạn tối ngang. Hai Gaussian độc lập, bán kính 0,53 và 5,67. Lớp thứ hai có opacity nội bộ 38%, Multiply ngoài 42%. Layer Mix và Bevel tắt. [Bật lần lượt từng tầng Raster](mechanisms.json) trên toàn chart tự render cho số đoạn tối 290 → 301 → 729 ở Threshold → 2.842 ở Grid → 2.839 sau blur, không đổi qua hai lớp tắt → 3.281 ở Paper. Phép này dùng toàn ảnh nội bộ, khác ROI so hãng. Cần PNG trung gian cùng playhead trước khi quy nguyên nhân.
- **Echo** có Zoom Blur 0,41, 3 samples, Box tắt, Shape giao Range → Noise → Curves → Paper Scan. Không dùng Motion Trails. Trong phép đo riêng lớp blur trên chart, ATLAS 3 và ORBITAL, số pixel đổi ngoài mask là 0. Cần PNG mask và ảnh blur đơn để đo chuyển tiếp mép.
- **Chromatic Light Streaks** dùng RGB Shift → Star Glow → Motion Blur → Film Grain (archived, mắt bật) → Classic Film. **Polaroid Transfer** khôi phục Gaussian Blur và Transform. Hai Layer Mix dùng hạt thủ tục Hard Light và khung Normal. Màu film, vết bẩn, viền và vân giấy có thể khác do thay asset. Không lấy stock, shader, font, LUT hoặc scan của hãng.
- **Abstract Frames** dùng snapshot trong brief cho Threshold 80, Outline 6, màu #0054ff, Grid 5, Aspect −0,62, Seed 302, giấy trắng Sheet 185. Camera Shake cố định, Frame Drop bỏ qua. Quan sát riêng tại 0:00.8 cho Grid 19, Aspect 0, Seed 297. Không trộn hai lần quan sát thành một trạng thái hãng.
- Ngoài Shift có 12 nhóm sai mắt vì Frame Drop không có đối ứng tĩnh. Lọc “Frame drop bypass” trong bảng tra. Motion Trails mô phỏng lịch sử từ một ảnh. Các bộ lọc khác ghi direct, seed, history hoặc motion trong inventory. Contrast giữ khoảng cũ tới 3 cho tương thích, panel quan sát tới 2. Grid merge mới xử lý ngang, Dither dùng pattern và palette tự tạo, giấy và film dùng quy tắc riêng. Còn thiếu kiểm hoạt động theo mode của các nhóm này, Pixel Sort Cells và các bước xử lý, Zoom Blur Box, Gamma và Output Mapping.

## Tái lập và giới hạn

- Từ thư mục tạm ngoài repo chỉ chứa nguồn app, script, test, samples và JSON cần thiết, không có node_modules, dist, HTML hay bộ riêng, chạy các lệnh dưới. [Nhật ký bản sạch](clean.log) gồm 28 test, build so byte bằng cmp, Vite, file HTML tắt mạng, phím tắt và editor. Bản sạch tự sinh ramp thay cho chart để chạy smoke test. Không dùng ramp so hãng.
- [Kiểm Vite và 4K](editor.log) gồm kéo Shift tới Stroke 11 rồi xuất ngay. RGBA khớp bản đầy đủ sau khi render xong. [Số đo](drag.json) ghi p95 tới animation frame 0,9 ms, p95 tới ảnh nháp 322,8 ms cho 10 mẫu, hoàn thiện 3.288,6 ms trên máy chạy kiểm đồng thời. Ảnh nháp vẫn có độ trễ. Chưa có bằng chứng hạt không đổi pha trên mọi tỷ lệ proxy. Proxy lấy trung bình diện tích có trọng số alpha.
- [Bộ QA đầy đủ](qa.log) kiểm khóa [renderer](lock.json), [chart và poster riêng](renders.json), [worker](workers.json) và [660 ca](cases.json). ID + SHA-256 input + hash graph + lần chạy + kích thước. Với PNG cũ không có số lần lặp, dùng SHA file đối chiếu tại vị trí lần lặp để phân biệt file. [Checkpoint](checkpoint.json) đứng trước bản cuối [chart](chart.json). ATLAS 3 là poster mới tạo sau khóa, không dùng để chỉnh. Poster riêng đã được dùng vòng trước. OFFSET 288×432, ORBITAL chữ có alpha 240×96, ATLAS 3 dọc 360×560. Một số bộ lọc không đổi ảnh ở default. Xem số byte đổi trong bảng, đặc biệt Pixel Sort trên poster riêng, các glow trên logo và các default trung tính.
- [Add và Reset trong Raster offline](reset.json) trên ORBITAL, mở từng effect với stack trống, sửa riêng một input rồi Reset. Cả 76/76 effect cho thay đổi canvas và trở về cùng hash cùng các ô đã đọc. Exposure 0 → 0,55 → 0 EV, Hue 0 → 120°, Curves nhập Y của điểm thứ hai. Đó là một phép thử mỗi effect, không đủ kết luận mọi mode. Khi mới nhập logo với stack trống, lần đọc canvas đầu khác 53 giá trị RGB nằm ở pixel bán trong suốt, tối đa 1/255, alpha không đổi. Lần vẽ lại không khác. PNG tải ngay trước khi vẽ lại khớp từng byte RGBA giải mã của nguồn. Chưa cô lập được nguyên nhân khác biệt khi đọc canvas lần đầu.
- [Catalog offline](catalog.json) gồm 219 project và 219 PNG tải thật từ ORBITAL sau kiểm thứ tự và UID. Có 13 lần chờ download hết hạn và tải lại thành công. [Sáu preset trên ba ảnh](artwork.log) có 18 PNG, cộng 2 PNG từ sample v3. Project Echo v2 và preset Comics v2 mở sau xác nhận chuyển bản sao. Không cam kết màu như renderer cũ. [Bài kiểm phím riêng](keyboard.log) gồm mở lại project, xuất bằng phím và nút, so PNG giải mã, crop A → B → thay B bằng C → A, xóa rồi Undo, ZIP và Esc sau một file. Chưa kiểm clipboard hệ điều hành, bộ gõ tiếng Việt thật, Windows hoặc Safari.
- Halftone kiểm 256 pha với một dấu đen 4×4 và bản K. Diện tích mực 15,76–21,96 px² trong khoảng chấp nhận nội bộ 8–24. Bài xám phẳng đổi pitch 16 → 8 px, bài độ phủ tăng 0,270 → 0,426 ở pitch 16 px. Kiểm RGB ẩn và bypass trên nền đen/trắng, Hue 0° với Saturation 1, Exposure 0 EV, JPEG Mismatch theo QuantDamage và mốc biên Elastic Grid. Xem [test](../../tests/round3.test.js). Không suy alpha từ file hãng.
- Muốn kết luận theo hãng, mỗi ID cần PNG chưa chỉnh và hai lần xuất cho từng input cùng SHA, kích thước thật, crop đầy đủ, stack trống trước Add, playhead, seed và panel tại lúc xuất. Cần thêm PNG sau từng tầng từ đáy hoặc bypass riêng, kèm ROI watermark từng file. Xem cột Thiếu. Chỉ ghi PIXEL_EXACT nếu RGBA giải mã giống từng byte trong đúng ca đó. Chưa đặt ngưỡng chung cho mức khớp hãng.

```sh
npm ci
npm test
npm run build
npm run e2e
npm run offline
node tests/editor.js --offline --keys
node tests/editor.js --offline
npm run editor
npm run qa
node tests/catalog.js
node tests/reset.js
node tests/artwork.js
node scripts/mechanisms.js
node scripts/round3.js
```

Máy kiểm dùng Chrome cài sẵn. Chạy tuần tự. Lệnh QA ghi lại báo cáo trong thư mục này. Thiếu `effect-still-codex-handoff-v2-qa/` thì phần cần tham chiếu riêng báo BLOCKED_REFERENCE. Không tính các JSON của đợt đã lưu là lượt đo mới. Gói audit chỉ kèm dữ liệu đo và mã nguồn, không có ảnh hãng, bản ghi phiên, mật khẩu hay phụ thuộc sinh sẵn.
