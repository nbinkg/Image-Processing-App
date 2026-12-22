# Raster 1.0 · Đối chiếu ảnh tĩnh

[Mở app offline](../../Raster.html) · [Tra từng ID](index.html) · [CSV](matrix.csv) · [PNG theo từng bước render](prefix.png) · [Kết quả có mã băm](summary.json)

Mốc 0.9 là `6c0832ffd4be82c2cfcb2800bb0f15e37f3a33ef`. Bản 1.0 được kiểm trên working tree, phân biệt bằng SHA-256 của HTML và [khóa renderer](lock.json). Tên Match trong thư viện vẫn chỉ mức xấp xỉ. **Không có preset nào xác minh cùng toàn bộ state với PNG Effect.app.** Chưa phát hành.

## Cách đọc kết quả

- [Audit](audit.json) giữ 143 hàng của handoff. [Bảng tra](index.html) có UX, Control, Recipe, Output. Mở từng ID để xem đồ thị 0.9 và 1.0, slot, panel, thứ tự, đơn vị, wrapper, hash từng layer tách riêng và từng bước ghép. Cột đầu tiên thay đổi là giữa hai bản Raster. Chưa thể cô lập layer gây lệch với Effect.app khi thiếu PNG trung gian của hãng.
- [Sổ đối chiếu](ledger.json) ghi ba lần dựng cho mỗi ảnh theo thứ tự 0.9, 1.0 và phương án thử. Solo bật layer, bỏ mask, dùng Normal 100%. Prefix dùng trạng thái thực từng lớp. Giá trị 0 của first09to10 là không phát hiện khác biệt ở prefix nào. Hai lần chạy cùng graph kiểm tính lặp lại. Dấu vết frame của panel và geometry tách riêng. UNKNOWN không xác nhận cùng thời điểm.
- [Lượt đọc panel](live.json) qua giao diện [Effect.app](https://effect.app/) trên PRISM tự tạo, stack trống mỗi lần. Mở được 77 Add và 142 preset. Chưa tìm thấy card Pinkish Off-White. Trong 833 slot, 832 khớp tên và vị trí với hồ sơ cũ, 811 khớp dạng trường để so 7.369 giá trị số/màu. Có 84 giá trị đọc khác. 12 chênh lệch bật/tắt liên quan Frame Drop, cố ý bypass ở ảnh tĩnh. 71 Add so được cấu trúc 786 trường theo tiêu chí này. Các số trên không đo độ đúng của renderer.
- [A→B→A trên UI](readback.json) thử 475 ô số hiện và cho nhập. 472 thay đổi và trả về được. Color grading j2 không đổi. Threshold j3 và Stripe j2 không đọc lại được A sau khi nhập lại. Đây là số thứ tự input trong lần đo, chưa suy ra lỗi của hãng. Không gộp số này với số control Raster.
- [Ánh xạ](mapping.json) lưu từng instance theo slot, nguồn giá trị, frame, UI và thứ tự render. 534 slot thuộc 132 preset có giá trị mới. [Bốn trường ngoài miền](mapping.json) còn treo gồm Block 1 ở Cyberpunk và Damaged JPEG, Smooth 0 và Sharpen −1 ở Contour Lines. [Ba phương án chưa áp dụng](trials.zip) có thể mở bằng Load Preset. [Quyết định giữ 0.9](gates.json) áp dụng cho Faded Copy, Shift và Abstract Comics. Không gán độ chính xác native cho thông số suy đổi hay giá trị thừa kế.
- Khi chọn Export trong giao diện chính thức, trình duyệt yêu cầu đăng nhập. [Log](logs/aba.log) ghi lại điểm dừng. Không lấy thông tin tài khoản hoặc gọi endpoint riêng. Bộ ảnh hợp lệ hiện có là 14 PNG PRISM và hai ảnh chart. Mười screenshot trong handoff là Raster **0.8** và Effect.app, thiếu portrait gốc. Chỉ dùng quan sát bố cục, bảng màu, vùng cháy và hạt.

## Đối chiếu PNG

[Manifest](../v8/prism-manifest.json) khóa SHA nguồn và từng ảnh. [Kết quả](prism-reference.json) dùng PRISM 107×151, crop toàn ảnh, hai PNG native mỗi ID. Loại 21 dòng cuối, còn 13.910 pixel. File gốc và watermark giữ nguyên. Ảnh ghép Native / 0.9 / 1.0 chỉ nằm tại `.private/v10/Native-09-10.png` ở máy QA. Không phân phối cùng app hay gói kiểm toán.

[Đo theo vùng](quality.json) dùng MAE RGB theo thang 0–255. Biên là số cặp ngang có độ lệch độ sáng trên 45. Chi tiết là trung bình trị tuyệt đối sai khác với bốn điểm lân cận. Ba số cách nhau bằng dấu / lần lượt là native, 0.9, 1.0. Không cộng các đại lượng thành điểm giống nhau.

|Ca PRISM|MAE 0.9 → 1.0|Biên|Chi tiết|Nhận xét|
|---|---:|---:|---:|---|
|Curves Add|0 → 0|257 / 257 / 257|6,5 / 6,5 / 6,5|ROI_EXACT ở identity. Không suy ra spline hoặc thứ tự các kênh khi chỉnh|
|Dither Add|22,17 → 22,17|1.034 / 444 / 444|11,6 / 13,0 / 13,0|DIFFERENT, chỉ trùng 1/16 màu trong phép đo palette|
|Teal and Peach Match|9,22 → 3,44|107 / 176 / 111|4,3 / 11,2 / 5,7|CLOSER về màu, bớt nhiễu. Hai bản Raster bắt đầu khác ở grain, lớp 4|
|Riso Print|30,32 → 28,73|277 / 1.393 / 855|6,1 / 16,5 / 14,3|CLOSER ở màu và biên. WORSE ở bóng tối. Khác từ lớp 2|
|Faded Copy|27,73 → 27,73|4.288 / 1.016 / 1.016|24,5 / 9,1 / 9,1|UNCHANGED. Thiếu chấm, vân và mật độ biên|
|Shift|77,89 → 77,89|1.059 / 1.313 / 1.313|12,3 / 13,0 / 13,0|UNCHANGED. Cần tách UV trong ô, lưới và bản mực|
|Abstract Comics|87,18 → 87,18|1.462 / 1.280 / 1.280|15,7 / 24,1 / 24,1|UNCHANGED. Chi tiết nội ô còn mạnh, cần ảnh trước và sau Threshold, Grid, Paper|

Riso Print có 1.826 / 3.608 / 4.091 pixel độ sáng dưới 64. MAE vùng biên giảm 14,32 → 9,53 nhưng vùng tối quá rộng. Không dùng nhãn CLOSER để bỏ qua điểm xấu hơn này. Cả năm preset trên chỉ là APPEARANCE_ONLY do thiếu xác nhận frame, seed hoặc asset. Cần PNG solo và prefix đồng bộ. Hai ảnh Shift và Abstract Comics 512² dùng chart riêng, không áp trạng thái chart cho PRISM.

Echo và Gameboy Camera thiếu PNG native cùng nguồn. Trên PRISM, hai bản Echo bắt đầu khác ở Paper Scan lớp 4. Số pixel có ít nhất một kênh chạm 0 hoặc 255 giảm 7.145 → 228, số trắng hoàn toàn giảm 1.416 → 1. Gameboy giữ bốn màu và step 3, ảnh PRISM không đổi. [Đổi media](media-readback.json) giữa ramp và PRISM vẫn thấy bốn màu ở Gameboy và trắng/đen ở Receipt. Chưa suy ra hành vi Adaptive trên mọi input. Cần fixed palette, distance riêng và lần lượt pattern 0, 5, 21 ở hai độ phân giải.

## Nguyên nhân, thay đổi và giới hạn

[Phiên đọc mode](modes.json) thử 82 thao tác checkbox/radio ở 38 panel có đầu vào phù hợp. 63 lần xác nhận đổi và trả lại. [Thử lại](mode-retry.json) không tìm được đích hiện rõ cho 19 thao tác ở Color grading, Grid split, JPEG glitch, Scatter, Paper cutout, Halftone screen và Layer Mix. Giữ trạng thái chưa kiểm. Chưa xác minh mọi dropdown và trạng thái ẩn. [Danh sách phép đo cần bổ sung](captures.txt) được ghép vào từng dòng CSV. Ghi input, kích thước, crop, phiên bản, frame, seed, asset và trạng thái khi xuất. Dùng PNG hai lần trên PRISM và hold10 cho mỗi cấu hình. Không có bằng chứng về stock, frame hoặc bộ chọn bị khóa thì tiếp tục để UNKNOWN.

[Sổ chạy](summary.json) kiểm 4.973 giá trị từ ánh xạ tới đúng slot trên graph mà renderer nhận. 2.550 giá trị đổi so với 0.9. Kiểm tra này xác nhận vận chuyển dữ liệu. Chưa đủ để suy ra công thức native. [Chi tiết test](../../tests/v10.test.js) và [các preset phụ thuộc](runs/qa10-6c0832f-03/dependencies.json) kèm theo.

|Phần|Bằng chứng và thay đổi|Còn thiếu|
|---|---|---|
|Curves và màu|Span xám quá nhỏ trong phép chia blend gây đen. Bảo vệ trường hợp vô sắc, thử C/L trong và ngoài, ramp 256, gần trung tính và alpha. Đối chiếu 111 slot, đổi ApplyMode cho 35, gồm 33 đang bật ở 26 preset. Add Hue Curves về phẳng. Đọc riêng vùng grade, Levels, Gamma, Contrast, RGB Gain, Color Matrix và Monochrome.|Cần PNG plateau và từng kênh kết hợp. Chuyển wheel sang màu tint Raster còn xấp xỉ. Chưa biết transfer function native.|
|Dither|Số màu yêu cầu khác số màu trích được gây nhảy ảnh khi chuyển Custom. Dùng số màu hữu hiệu và kiểm source, graph, asset trước khi lấy swatch. Thử 1/2/3/18 màu và bốn cách đo khoảng cách. PNG sau chỉnh và mở lại trùng nhau.|Còn sai adaptive, ngưỡng và mật độ. Không xác nhận các số enum là Bayer hoặc Luma.|
|Risograph|Ba bản mực mặc định, tách 24 hệ số, thử min/0/.5/1/max từng bản đen trên trắng và sáu hue. Grain contrast không đổi tone khi Grain 0. Chuẩn hóa registration theo độ phân giải, giữ chế độ pixel cũ. 12 slot có thay đổi.|Chưa xác nhận màu vật lý của 35 mực, cách in chồng, giấy và phổ hạt.|
|VHS và Paper Scan|Phân biệt luma với saturation. Thử 16 biến VHS và chín slot. Tách kích thước texture và biến dạng, lấy mẫu phân số. Kiểm cạnh và xám 224 ở 32 và 64 px. 29/31 slot Paper Scan đổi setting.|Tín hiệu VHS là mô hình một frame, thiếu chuẩn sampling. Giấy tự tạo còn khác vân thật.|
|Hình học, ánh sáng, film|Cố định điểm lấy mẫu Transform khi đổi alpha nền. RGB Shift và Motion Blur xử lý phần lẻ có alpha. Layer Mix tách alpha, fit, blend và vật liệu. Có 38 vai trò tài sản. Thêm tùy chọn Soft shoulder cho Bloom. Phân biệt stock film có tên và zone weights. Sửa Scatter và trường hợp Motion Blur 0,3 px không phản ứng.|Chưa gán chắc tonemapper. Không có LUT, scan hay font của hãng. Raster Portrait 800 và các profile khác là phiên bản tự tạo. Cần kiểm thêm Grid Split, CMYK, DOF, Apple II, MacPaint, halation và noise floor theo bảng.|
|Receipt|Đã tách đúng chín lớp. Receipt và Receipt Scans dùng Length 17,46, góc −95° tương đương 265°, Box và Screen bên trong Motion Blur. Text căn giữa tại .406/.024. Hai lớp vật liệu khác nhau, Stretch/Overlay và Fill/Screen. Step 1, Strength 2, Gamma .5, Scan .68, contrast 1.74, distortion .5/1000, seed cắt 25, tear 0.|Thay font bằng monospace, JPG bằng vật liệu tự tạo. Lưu hai swatch quan sát như Custom, chưa khẳng định thuật toán Adaptive.|
|Fight Club|Grain → Grade → Curves L. Giữ slot archived đang bật, Amount .33, shadow/mid/high .44/1/.30. Chuyển cả sáu bánh xe, EV, saturation, ranh giới, falloff và Strength 1.|Không có bản scan Agfa HDC100. Cần PNG tách Grade trên da và vùng trung tính.|
|Photo booth|Blur Multiply → VHS → Monochrome → Curves L → Paper Scan. VHS sat 0, Mono normalize và tint #ffcc94. Scan .59, brightness .16, contrast 2.04, distortion .5/1000.|Sau VHS tín hiệu đã vô sắc. Phải dùng patch màu trước VHS để xác minh đóng góp từng kênh.|
|Các ca còn lại|Mỗi instance có thứ tự UI và render riêng. Bao gồm Kaleidoscope, Y2K Ghost Glow −1,5, Kill Bill, Vintage Soft Focus, Infrared Pink, Print Stamp, Cotton, Cross Hatch, Glitch Blur, Broken Halftone và JPEG Compression. Strobe không đổi poster ở state tĩnh đang dùng.|Mở hàng tương ứng để xem khác biệt với audit. Dữ liệu panel và geometry ở những frame khác nhau không tạo thành một snapshot native đã xác minh.|

## Hồi quy và trải nghiệm

- [Unit](logs/test.log) 130/130. [Bộ QA](logs/qa-final.log) so 220 ID trên chart và poster, 440 lần encode/decode. 127/143 preset đổi pixel trên chart, 131/143 trên poster so với 0.9. Số này tính mức thay đổi, chưa đo độ gần native. [Worker](runs/qa10-6c0832f-04/workers.json) khớp full preview với PNG sau giải mã ở 660/660 ca trên offset 288×432, orbital 240×96 và atlas3 360×560.
- [885 trường](runs/qa10-6c0832f-04/controls.json) của Raster có phản ứng trong ngữ cảnh kích hoạt, A/A không đổi. [Giá trị biên](contracts.json) có 947/1.286 phép tạo delta, không xem các biên còn lại là bằng chứng khớp. [Reset](logs/reset.log) 76 Add chỉnh được. Frame Drop bypass. Trên poster, Color grading, Hue curves, Curves, Exposure, Hue/saturation, Pixel sort và Perspective Add không đổi pixel. Pixel sort phụ thuộc vùng được chọn. Không dùng phản ứng ở fixture khác để che kết quả này.
- 143 graph preset và 77 Add của 0.9 pack → mở bằng 1.0 giữ RGBA ở cả ramp9 64² và hold10 51×69 có alpha, tổng 440/440. Hold10 tự tạo sau khi chốt thay đổi, gồm mảng màu và nét 1 px. [Teal and Peach Original](logs/ui.log) trên portrait7 giữ SHA-256 RGBA `ce4679a1bc1a183d2fe0f79e29246420eeea5030891f4a76369382b63f0af0e0` trước và sau mở lại. Đây là bằng chứng trên fixture, không bảo đảm mọi dự án bất kỳ.
- [Delete](delete.json) tái hiện lỗi blur thay DOM làm mất click đầu trong 0.9. Sau sửa, giữ UID và đợi click thật. Nhập opacity .77 hoặc đổi tên rồi nhấn thùng rác lần đầu đều xóa đúng cả Color grading và nhóm Teal. Thử dev và file offline, undo/redo, tên trùng, đổi mục gập, kéo slider, rê chuột ra ngoài và mở lại. [Kiểm luồng](logs/flows.log), [phím và batch](logs/keys.log), [dev](logs/e2e.log) và [offline](logs/offline.log) gồm relink, mask, A→B→A, thay B, crop theo ảnh, Undo sau xóa media, batch Esc giữ file đã xong, PNG 720×1200 và JPEG.
- [Crop](logs/crop.log) loại vành đỏ 1 px trước khi thu nhỏ ở 1924×8 và 8×1924. Hai lần draft kẹp quanh full đều chỉ còn xanh lục. Cache đọc lại scan cuối stack lồng nhau tính lại 1/11 lớp, khớp render lạnh.

## Star Glow

[CPU Node 24](star.json), một luồng, cùng graph và ảnh gradient. Tính trước trọng số từng tap và ngưỡng sáng, giữ thứ tự cộng và làm tròn. 54 tổ hợp, tám consumer trên graph cũ và ba độ phân giải đều khớp RGBA 0.9. Warm là trung vị dưới của 10 lần cache hit giữ buffer. Mỗi số cold là một mẫu. RSS là đỉnh tích lũy trong cùng tiến trình chạy lần lượt, không phải bộ nhớ riêng của từng kernel.

|Ảnh|Cold 0.9 → 1.0 (ms)|Warm 0.9 → 1.0 (ms)|Đỉnh tiến trình sau bản mới (KiB)|
|---|---:|---:|---:|
|512²|644,7 → 54,7|0,009 → 0,007|134.544|
|1920×1080|5.057,8 → 433,5|0,007 → 0,006|167.280|
|3840×2160|20.187,1 → 1.763,8|0,007 → 0,007|303.232|

[Chrome offline 4K](star-ui.json) dùng cùng PNG, 36 bước chuột thật trên Intensity. Đây là một lượt kéo cho mỗi bản. Không suy p95 nhiều lần chạy từ một frame.

|Phép đo|0.9|1.0|
|---|---:|---:|
|Hiện ảnh đầu sau Add|11.056 ms full|91 ms draft|
|Full sau Add|11.063,7 ms|1.414,9 ms|
|Sau thả đến full|13.047,4 ms|1.330,8 ms|
|PNG từ full có sẵn|644,2 ms|638,5 ms|
|Thời gian lệnh di chuột p50 / p95|2,3 / 18 ms|9,7 / 11,2 ms|
|Số cập nhật draft trong lúc kéo|1|36|
|Cập nhật draft mỗi giây|0,86|29,82|
|Khoảng giữa các cập nhật p50 / p95, gồm độ trễ đầu|Không đủ mẫu|33 / 39 ms|

Đếm cập nhật canvas theo MutationObserver, không đo FPS màn hình. Độ trễ trung vị lệnh chuột tăng. Nháp tối đa 320 px cho Star Glow. Full giữ số sample và kích thước, báo tiến độ sau mỗi 32 dòng. Delete khi tính tới lúc sẵn sàng 349,8 ms. Hai lần dừng worker được ghi khi Delete và Undo trên giá trị mới. Redo hoàn tất, không còn busy. Xuất ngay khi thả có cùng RGBA với xuất sau khi ổn định, không phát thêm job render export. Đường chờ có heartbeat 30 giây và trần 180 giây. Chưa đo worst case 4K mọi slider cực đại.

## Tái lập

Dùng Node 24 và Chrome, không đặt RASTER_PARALLEL. Từ thư mục gốc có thể chạy lần lượt các lệnh sau. Không cần ZIP riêng cho build, unit hoặc luồng cơ bản.

```sh
unset RASTER_PARALLEL
npm ci
npm test
npm run build
npm run e2e
npm run offline
node tests/crop10.js
```

[Build sạch](logs/clean.log) khớp SHA-256 `f065c191be8e5c9db569ee210cc4d4ea2c2ff01f2a2e5accf1146f8b838b43cd`. Vite còn cảnh báo chunk lớn. [Kiểm lỗi reference](logs/stale.log) trong bản sao riêng trả mã 2 khi thiếu, 1 khi sai hash, ghi BLOCKED_REFERENCE và vô hiệu hóa báo cáo cũ. Không chạy lại phép đo reference trên bản báo cáo cần lưu trữ. Hãy dùng bản sao riêng khi tái lập.

Để tái lập audit nội bộ, cần lịch sử Git tại mốc gốc, thư mục chart riêng, manifest và 14 PNG PRISM đúng SHA trong DOTAudit. Chỉ dùng scripts/settings10.js để tái dựng dữ liệu factory trong bản sao dành cho tác giả. Các bước đo dưới đây dùng sẵn dữ liệu đã chốt.

```sh
mkdir -p .private/v10/old
git archive 6c0832ffd4be82c2cfcb2800bb0f15e37f3a33ef app Raster.html | tar -xf - -C .private/v10/old
export RASTER_RUN="qa10-$(date +%s)"
npm run qa
node tests/reset.js
node tests/profile8.js
node tests/editor.js --offline --keys
node tests/flows4.js
node scripts/contracts8.js
node tests/interaction10.js
node scripts/star10.js
node tests/interaction10.js --bench
node scripts/native9.js && node scripts/quality10.js && node scripts/ledger10.js && node scripts/summary10.js
```

Lượt chính là [qa10-6c0832f-04](runs/qa10-6c0832f-04/summary.json). Các số trong tệp con chỉ đếm chính những bài chạy ở thời điểm đó. [Tổng hợp cuối](summary.json) ghép theo build, input và graph. Lượt 03 lưu đo factory riêng. [Lịch sử kiểm tra](logs/final.txt) giữ cả lỗi probe trước khi sửa, timeout khi Undo dùng lại checkpoint, và lần offline bị ngắt. Đã chạy lại với probe khởi tạo đúng biến và thay đổi tham số mới để buộc có job thực khi kiểm hủy. Các log trial và ab là thí nghiệm trung gian.

Các thay đổi app tập trung ở app/src gồm graph.js, recipes.js, recipe-settings.json, originals.json và spec.js cho version và thông số. render.js, tone.js, draw.js, spatial.js, film.js và blur.js xử lý pixel. accelerate.js, worker.js, main.js và inspector.js xử lý cache, preview, thao tác và bảng màu. Thumbnail tạo lại từ Raster. Không phân phối tài sản gốc hoặc dữ liệu đăng nhập.
