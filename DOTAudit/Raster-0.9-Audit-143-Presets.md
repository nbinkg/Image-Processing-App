# Raster 0.9 × Effect.app · Kiểm kê 143 preset ảnh tĩnh
**Bản được xét:** [`6c0832f` · update 0.9](https://github.com/nbinkg/Image-Processing-App/commit/6c0832ffd4be82c2cfcb2800bb0f15e37f3a33ef) · 23/12/2026. Tài liệu này phân biệt việc đã chạy preset trong Raster với việc đã đối chiếu được ảnh xuất thật từ [Effect.app](https://effect.app/).

## Kết luận để quyết định
- **Đã chạy 143/143 trong Raster; chưa có preset nào được chứng minh khớp toàn ảnh.** 5 preset có cặp PNG cho phép đo trên cùng vùng của ảnh kiểm PRISM; 2 chỉ có preview định tính; 135 chỉ đối chiếu được ảnh chụp bảng điều khiển; 1 chỉ tìm được tên ở footer. Không lấy 143 lần chạy làm 143 lần so ảnh native.
- **Phải sửa chỗ nhiều preset cùng đi qua.** Paper Scan xuất hiện trong 28 preset, VHS trong 9. Có 33 vị trí Curves hoạt động thuộc 26 preset cần kiểm blend Color/Luminosity. Không cộng ba số này thành số preset độc nhất.
- Thử thay tham số ứng viên làm ảnh cuối đổi ở **110/143** preset trên các ảnh kiểm 24×16. **33/143 không đổi** trên ảnh kiểm đó. “Đổi” không phải “đúng hơn”. “Không đổi” có thể vì chưa chạm đúng tham số, lớp bị tắt, ảnh không kích hoạt effect hoặc lớp sau xóa khác biệt.
- **Không rebuild.** Giữ UI/UX và các look cũ người dùng thích; cố định cùng input, kích thước, frame, seed, crop và profile màu. So đường xuất PNG, không dùng thumbnail làm oracle. Kiểm lớp đầu tiên bị lệch trước khi sửa preset cuối.

### 5 cặp ảnh có thể đo
MAE là sai số tuyệt đối trung bình theo thang 0–255; càng thấp càng gần trên **đúng vùng 13.910 pixel đã xét**. Không phải phần trăm giống, không đại diện ảnh khác hay mọi seed.

|Preset|MAE bản trước → 0.9|Ý nghĩa|
|---|---:|---|
|Shift|77.89 → 77.89|Chưa cải thiện theo phép đo này.|
|Abstract comics|87.18 → 87.18|Có sai biệt ở tầng giữa nhưng thay đổi đó bị Threshold triệt tiêu trên ảnh kiểm nhỏ.|
|Faded copy|46.12 → 27.73|Tông gần hơn, nhưng texture đường ngang lại xa hơn; không duyệt bằng MAE duy nhất.|
|Riso print|83.74 → 30.32|Cải thiện trên vùng đo, vẫn lệch; kiểm từng bản mực và grain.|
|Teal and peach|43.50 → 9.22|Gần ảnh chuẩn hơn trên vùng đo, không chứng minh look đẹp như phiên bản cũ. Tách yêu cầu giữ look khỏi yêu cầu parity.|

## Bốn ca tái hiện có giá trị nhất
1. **Photo booth:** chạy Blur → VHS → Monochrome → Curves → Paper Scan. Xuất/lưu frame ở cả năm bước. Nếu tắt Monochrome là hết sai tint, đừng nhuộm ngược màu trong VHS; nếu chưa thêm Paper Scan mà ảnh đã lệch, đừng chỉnh giấy để bù. Tên preset không có nghĩa engine phải vẽ thêm khung ảnh thẻ.
2. **Receipt:** test ramp xám và dãy màu cơ bản ở đầu vào Dither. Ghi palette thực dùng và vị trí ô trước Motion Blur. Nếu đen/trắng biến thành hai màu trước Blur, sửa việc chọn palette; đừng tăng độ sắc nét cuối stack.
3. **Risograph / Riso print:** kiểm effect độc lập trên ba mảng mực phẳng, chồng hai bản để tách sai màu chồng mực khỏi sai grain. Mỗi lần chỉ đổi một trục: độ phủ, độ dịch bản, opacity/softness/contrast của grain. Riso print là preset, không phải oracle cho toàn bộ effect Risograph.
4. **Fight Club:** lưu ảnh ngay trước/sau Grade, rồi trước/sau Curves cuối. So vùng đen, da, trắng. Nếu ramp xám khớp nhưng sắc da đổi ở bước cuối, ưu tiên kiểm cách blend Luminosity/Color thay vì tăng green trên cả preset.

## Bảng kiểm kê
Mỗi dòng là **một ID trong catalog local**, đánh số từ 0. **Δ px/384** = số pixel đổi giữa bản ứng viên và bản đang phát hành trên ảnh 24×16 của batch tương ứng; không phải số pixel sai so với native. Các batch có thể dùng ảnh kiểm khác nhau. **Mốc cần đo** là đề xuất để xác nhận nguyên nhân, không phải lời khẳng định mọi giá trị khác nhãn đều sai.
- **PNG:** có cặp ảnh native PRISM, chỉ đo trong vùng khai báo.
- **Preview:** có ảnh xem trước native, chưa có cặp PRISM để đo.
- **Panel:** có ảnh chụp UI native, không có ảnh xuất tương ứng; số trái/phải thường là UI native / Raster, trừ nơi ghi rõ “bản thử”. Frame, đơn vị và ánh xạ tên có thể khác.
- **Chưa có:** chưa tìm được card native; không tự suy luận thông số.

### ID 0–23
|ID|Preset|Δ px/384|Bằng chứng|Khác biệt nổi bật và mốc cần đo tiếp|
|--:|---|--:|---|---|
|0|Shift|73|PNG|Noise 100% so với 9,5% trong app; Halftone freq 278 so với 145. Đo Noise trước rồi thêm Halftone.|
|1|Abstract frames|0|Panel|Hai frame cho Merge cutoff .39/.80, Raster 0; Density 19/5 ở một frame. Khóa frame trước khi so Seed và Density.|
|2|Chromatic light streaks|380|Panel|Hai frame cho cặp offset đỏ/xanh .017/−.027 và .042/−.068; Raster 0/0. Tách RGB Shift khỏi glow ba điểm.|
|3|Polaroid transfer|0|Panel|Hai texture riêng của dấu in/lề, scale 2; local dùng Fibres/Deckle zoom 1. Kiểm Transform/Fit riêng với texture tự sở hữu.|
|4|Abstract comics|0|PNG|Curves đổi 21 px ở tầng giữa rồi Threshold xóa chênh lệch; Grid merge .47/0, hướng giấy 90°/28°, seed 0/27. So từng ảnh trung gian.|
|5|Echo|0|Preview|Paper Texture có texture scale 1 và distortion scale 500; Raster có một Scale 35. Xác định hai tần số riêng, đo Zoom Blur và mask trước giấy.|
|6|Amber print|384|Panel|Hai Curves có hình master khác nhau. Xuất kết quả đến Curves thứ nhất rồi tiếp đến Curves thứ hai, không bẻ một LUT chung.|
|7|Solarized print|384|Panel|Curves thứ ba có 8 điểm, gồm 0→66,01% và 16,52→3,58%; local dùng 4. Kiểm ramp ở tầng này.|
|8|Paper towel print|384|Panel|Curves #5: hai đầu tại x=3,13/92,86 thay vì 0/100. Một ảnh cấp cho Displacement và hai Layer Mix; local dùng Cotton. So trước/sau texture.|
|9|Torn photo|76|Panel|Hue Curves native không phẳng; app dùng đường phẳng cộng offset chung. So mẫu màu bão hòa rồi kiểm alpha nền Transform (0/1).|
|10|Faded copy|0|PNG|Trong ROI đã giảm sai số nhưng số cạnh ngang 4.288 (native) so với 1.016 (v0.9; v0.8 là 2.028). So Dither pattern 21 và Paper Scan trên nét mảnh.|
|11|Receipt scans|384|Panel|Levels black point 33,05%/0 và luma on/off; cutout giấy 1/2 hàng. Chốt thời điểm rồi so Levels trước khi so viền.|
|12|Receipt|363|Panel|Dither step 1/2; native đen/trắng còn Raster sinh hai màu #627976/#e9c3b9 trên chart; Motion Blur 17,46/265° so với 5/5°. Đo sau Dither rồi sau Blur.|
|13|Thin paper print|291|Panel|Paper Scan distortion 1/0; blur 2,7 của displacement map chưa có đối ứng rõ. Tách biến dạng khỏi map.|
|14|Riso print|0|PNG|Riso grain opacity 1/.17, softness .33/0, contrast 1.84/1. So từng bản mực, grain và Transform riêng trước khi ghép.|
|15|Grainy Riso|384|Panel|Vignette trắng, transparency .85 so với #100820/0; Ink1 Reds −.78/−.39. Đo Riso xong mới thêm Vignette.|
|16|Cyanotype|0|Panel|DOF 5 lá, xoay −19° so với 6/0°. Dùng ảnh một chấm sáng để kiểm hình khẩu.|
|17|Vintage Poster|113|Panel|Dither step 1/2, gamma .5/1; Noise 2.17/.35 khác đơn vị có thể. So Noise và Dither tách biệt.|
|18|Vintage print|234|Panel|Levels midpoint 1.13/1, luma-only bật/tắt; Paper Scan contrast 3/1. Kiểm Levels trước Scan.|
|19|Print stamp|384|Panel|Levels đầu 1.93/1, luma-only bật/tắt; Transform 0/−8°. So ramp trước rồi dùng lưới để kiểm góc.|
|20|Xerox|0|Panel|Noise floor .02 chưa có đối ứng, dù Threshold cùng 90. Chạy từng Noise riêng ở hai vị trí.|
|21|Richter glitch|384|Panel|Motion Blur 5.20/Length19 chưa chắc cùng đơn vị; mode 1 của Paper Scan chưa chứng minh là White. Đo chiều dài vệt trên ảnh điểm.|
|22|Pink paint brush|380|Panel|Bloom knee .40/0; Texture Blur highlight boost .23/0. So quầng sáng trước texture.|
|23|Cross Hatch|327|Panel|Halftone frequency 138/71; Paper Fiber .06/InkTexture .98 chưa rõ mapping. Đếm chu kỳ lưới trước khi thêm vân.|

### ID 24–47
|ID|Preset|Δ px/384|Bằng chứng|Khác biệt nổi bật và mốc cần đo tiếp|
|--:|---|--:|---|---|
|24|Pencil drawing|384|Panel|Riso grain contrast 3/1 và opacity 1/.17. Chốt output Curves đầu vào, sau đó mới đo bản mực.|
|25|Cube hatch|347|Panel|Halftone 155/87; Cubify size 2.68/18 chưa cùng đơn vị. Đo số ô ở kích thước cố định.|
|26|Pointillism|379|Panel|Scatter 3.38/1.35, width variance .50/0. Đo phân bố kích thước chấm ở cùng seed.|
|27|Stippling|344|Panel|Scatter 3.88/1 và Scan contrast 2.52/1. Đo riêng kích thước chấm rồi tương phản giấy.|
|28|Scribble|146|Panel|Dither step 1/2; chưa xác định pattern 3 có phải Bayer. Kiểm Dither trên ramp trước Texture Blur.|
|29|Pastel|0|Panel|Một JPEG dùng cho Texture Blur và hai Mix, local dùng Scratches; boost highlight .60/0. Dùng texture tự sở hữu chung để so ba lần fit.|
|30|Spray paint|0|Panel|Gaussian 6.09/.61 và bốn màu gradient khớp theo panel; JPEG Hard Light bị thay bằng Fibres. So ngay trước/sau Layer Mix.|
|31|OLD PAINTING|384|Panel|DOF 5/6 lá, HSV hue 27/0, master Curves 9/4 điểm. So riêng ramp, màu đơn và khẩu.|
|32|Y2K Flash|384|Panel|Vignette #000526/#511737; Hue Curves amount .55/1 và hình curve khác. So vùng tâm/viền riêng.|
|33|Y2K brush|383|Panel|Scatter 8.48/2, variance .5/0; mode scan 1 chưa có đối ứng chắc chắn. So Scatter trước.|
|34|Y2K Ghost Glow|384|Panel|Contrast −1.5/.2, Motion Blur 349°/50°, grade 1/.45. Dùng ramp xác định hướng tương phản, rồi đo góc vệt.|
|35|Photo booth|384|Panel|Monochrome B .897/.11 và tint #ffcc94/#ffe9d2; Curves Luminosity/Normal; VHS thiếu Saturation 0; Paper Scan contrast 2.04/1, distortion .5/0. Xem bài thử bên trên.|
|36|Y2K Street|322|Panel|Curves 5 master + RGB không đồng nhất so với 4 master + RGB thẳng; contrast −.3/.2. So ramp màu.|
|37|Y2K Summer|384|Panel|R gain/gamma .52/1.61 so với 1.2/1; Hue Curves không phẳng thay vì offset chung. So dải đỏ trước.|
|38|Star Confetti|384|Panel|Riso A red −1.04/−.52; green,blue 3/1; B red 2.3/.7667. Kiểm miền giá trị trên từng bản mực, không dùng Frame Drop để sửa ảnh tĩnh.|
|39|Gameboy camera|0|Preview|Panel ghi Adaptive và bốn màu; local lưu Custom/Cross grid/Perceptual. Pattern 5 chưa xác minh. Khóa bảng màu, rồi so ô dither; preview chưa phải PNG.|
|40|Teleshopping|384|Panel|Star Glow 3 tia/44 mẫu/length 200/intensity 1.47; ảnh UI VHS cho tracking 2, crease .5, noise 1, local 0. Đo tia trước, khóa frame VHS sau.|
|41|Y2K blue|384|Panel|Ba Curves L/C/L so với Normal; curve đầu 3/4 điểm, black point thứ năm x19.19/0. Tắt từng lớp để so màu.|
|42|Soft editorial|342|Panel|Bloom 2.47/knee .13 so với 1.6/0; threshold 94/125; Curves #4 black output 11.62%/0. Đo vùng sáng và điểm đen.|
|43|Euphoria|384|Panel|HP5 grain weight shadow/highlight .5/.5 so với 1/1; Halation .29/knee .28 so với 1/0. Đo tách vùng sáng/tối.|
|44|Fight Club|342|Panel|Grade 1, black −1 EV so với .60/0; Curves cuối Luminosity/Normal, white output 90.18%/100%. Chụp sau Grade và sau Curves trên ramp + da.|
|45|Kill Bill|384|Panel|Hàng đầu matrix [−2,2,−2] so với [.8,.12,.5]; B gain 1.44/.85. Chạy từng kênh nguyên sắc trước grade.|
|46|Twin Peaks|342|Panel|Grain shadow/highlight .5/.5 so với 1/1; Bloom 2.1/knee .4 so với 1/0. So riêng Grade, Grain, Bloom.|
|47|Backrooms|384|Panel|Gaussian 3.87/.05 theo hai control; giá trị VHS thử tracking 2, crease .37, noise .75 so với 0. Giữ Grade cố định, capture trước/sau VHS.|

### ID 48–71
|ID|Preset|Δ px/384|Bằng chứng|Khác biệt nổi bật và mốc cần đo tiếp|
|--:|---|--:|---|---|
|48|Fallen angels|384|Panel|Kodak Gold 200 so với Warm; Halation intensity .40/1 và backgroundGain 0/1. Tách phản ứng stock khỏi halo.|
|49|Night vision|384|Panel|Mono weights 1.529/.143/.399 với tint trắng so với .30/.59/.11 với #78ff71; Bloom 3.19/1. Đo ba mảng RGB trước Bloom.|
|50|Printed Ink|381|Panel|Noise 3 và floor .02 so với .35/không floor; Gaussian 50, opacity .5 khớp theo panel. So hạt trước blur.|
|51|Line halftone|363|Panel|Halftone frequency 117/87, góc K 0°/45°; Curves white 94.64/100. Đo một bản K trên nền xám.|
|52|Thermal scan|342|Panel|Repeat .9/1, type 8 chưa xác minh là Heat; grain shadow/highlight .5/1. So các điểm đổi màu trên ramp.|
|53|Twilight|384|Panel|Grade strength .90/.45, black −2/0, falloff 1.3/.24. Bản thử chưa sửa Grade; cần solo Grade.|
|54|Emulsion lift|297|Panel|Stock Polaroid 669 so với mô phỏng; Transform 0°/−8° và texture thay thế. So ảnh trước Transform, trước texture rồi sau cùng.|
|55|Cotton halftone|375|Panel|Halftone 200/47, giấy #fff/#f0f2f5; Mono weights .683/1.155/.199 so với .30/.59/.11. Đo Mono trước mật độ lưới.|
|56|Gritty risograph|367|Panel|JPEG Hard Mix so với Dust; Scan contrast 3/1 và distortion .3/0; Riso A Red 2.87/.9567. So bản mực, Scan, Hard Mix tách riêng.|
|57|Watercolor paper texture|0|Panel|Màu #f2eded, sheet 90, seed 29, direction 90 khớp; nghi khác fibre length 2/4 và density 2.5/1 nhưng nhãn chưa chắc. Đo khoảng cách vân.|
|58|Pink LED|384|Panel|Curve black x12.94/0; Bloom threshold .33/125 trên 255, intensity 1.93/1.6. Chuẩn hóa đơn vị trước khi so.|
|59|Kaleidoscope|0|Panel|Crystal Prism đơn: native Stone Kaleidoscope, local Prism; facets 5/9, spin −25/32. So mode trước tham số.|
|60|Smudged scan|384|Panel|Hai Motion Blur native đều 50/0°; local length 56 rồi 38/0°. Đo độ dài ở hai độ phân giải để suy ra đơn vị.|
|61|Acid gradient|384|Panel|Halation intensity .47/knee .1/background gain 0 so với 1/0/1. Đo halo quanh nét trắng.|
|62|Prism streak|0|Panel|Crystal Prism đơn: Strips so với Prism. So mode trên lưới trước khi tinh chỉnh sliders.|
|63|Neon split|384|Panel|Bloom 3/knee .29 so với 1/0; Curves L/Normal. So trước/sau từng lớp.|
|64|Teal and peach|0|PNG|PRISM gần hơn trên ROI nhưng không khớp tuyệt đối; stock Portra 800 mô phỏng. Giữ look gốc riêng; kiểm Grain và Scan sau grade.|
|65|Figure in Blue|384|Panel|Curves đầu Luminosity/Normal; Riso A yellow 1.9/.633, red −.78/−.39. So Curves trước rồi các bản mực.|
|66|Vintage soft focus film|384|Panel|Matrix đỏ [.93,.04,.03], offset .01 so với [.8,.12,.5], 0; Bloom knee .5/0. Tách matrix khỏi bloom.|
|67|Old tape|384|Panel|Grade 1/black −4 so với .45/0; VHS grain .66/0. Đừng đưa màu của Grade vào công thức VHS.|
|68|Cyberpunk|306|Panel|RGB Shift redX −.082, blueX −.166 so với 0/0; Halation .49/1. Khóa thời điểm và đo vị trí mép RGB.|
|69|Infrared pink|0|Panel|Duotone #000a52/#e357ff, gamma .85/1.10/1.84 so với #31042a/#ff97c6 và gamma đồng nhất 1. So ramp mỗi kênh.|
|70|Acid dream|383|Panel|Thermal repeat .8/1; Texture Blur dùng nguồn Scratches thay thế. Đếm nhịp trên ramp trước texture.|
|71|Washed green|384|Panel|Riso A yellow 1.31/.4367, green 3/1; Halation knee .33/0, intensity .58/1. So Riso trước Halation.|

### ID 72–95
|ID|Preset|Δ px/384|Bằng chứng|Khác biệt nổi bật và mốc cần đo tiếp|
|--:|---|--:|---|---|
|72|Heatwave|382|Panel|Riso grain opacity .82/.17, size .10/1; chưa chắc cùng đơn vị. Đo hạt trên một mảng màu.|
|73|Ascii cut|339|Panel|ASCII đen trên trắng so với #91ff81/#131418; contrast 3/1.2. Test màu nền, mực rồi mới test glyph.|
|74|Polaroid600|204|Panel|Motion Blur 3.87/Length5 chưa xác định đơn vị, amount của film bị khóa. So nét dài trước stock.|
|75|A Kind of Blue|383|Panel|Riso grain opacity .68/.24, contrast 1.34/1. Đo một bản mực trên ramp.|
|76|Bubble type|384|Panel|Riso grain opacity 1/.17, contrast 3/1. Kiểm trên chữ nhỏ và nền bẹt riêng.|
|77|Handheld Portra|384|Panel|Halation knee .24/0, intensity .49/1, background gain .85/1. Kiểm phản ứng gần ngưỡng sáng.|
|78|KITSCH|384|Panel|Paper Scan distortion 1.3/0 ở lớp #21; lưu ảnh ngay trước và sau Scan để khỏi đổ lỗi cho 20 lớp đầu.|
|79|Liquid lines|0|Panel|Bevel mask invert on/off; size 144/3 và depth 4/1.3 chưa chắc cùng đơn vị. Kiểm chiều mask trước độ dày.|
|80|Damaged JPEG|307|Panel|JPEG Glitch AC gain .91/1, block 1/8. Kiểm biên khối ở cùng độ phân giải.|
|81|Tile shift|0|Panel|Grid Split density 7, seed 0 khớp; có cặp .30/1 và .50/0 chưa xác định mapping. Khóa pha rồi đánh dấu góc ô.|
|82|Contour lines|27|Panel|ASCII đen/đen so với xanh/nền tối, aspect .81/.6. Test glyph đơn và alpha trước khi chỉnh cả bảng ký tự.|
|83|JPEG compression|0|Panel|JPEG Glitch block 16/8, AC gain 2/1. Test lưới lớn trên đường chéo sắc nét.|
|84|Old editorial|382|Panel|Fuji Superia 200 II so với Digital mô phỏng; grain highlight .91/1, shadow .53/1. Tách stock khỏi grain.|
|85|hrungy light glow|324|Panel|Dither step 3/2. Kiểm định nghĩa step theo kích thước ảnh trước điều chỉnh glow.|
|86|Scribble frames|384|Panel|Dither step 1/2. Chụp output trước/sau Dither cùng frame.|
|87|CUTE FUNGUS|384|Panel|RGB red offset .200/0; bản thử .2. So mép đỏ ở cùng độ phân giải.|
|88|BVEL WAVE|384|Panel|Hai Dither pattern ID 3/21 cùng map thành Bayer; pass đầu step 1/2. So fingerprint từng pattern trên ramp.|
|89|Messy Desktop|382|Panel|NTSC noise 0/.2. Khóa frame, test NTSC với noise 0 trước.|
|90|Dot matrix|384|Panel|Paper Scan contrast 3/1. So sau matrix, sau scan; không chỉnh ma trận để bù nền giấy.|
|91|Tranquil|181|Panel|Bản thử dời điểm đen master từ x0 lên 12.05. Chụp ramp native để xác nhận.|
|92|Glitch blur|0|Panel|Hai góc Glitch native 2°/100°, local 31°/46°. Khóa thời điểm, đo hướng lệch từng pass.|
|93|Blue steel|383|Panel|Dither step 1/2. So lưới dither trước màu film.|
|94|Bad signal|328|Panel|Dither step 1/2. Đo dither tách biệt khỏi nhiễu tín hiệu.|
|95|Glass panes|384|Panel|Hai Reeded Glass có reflection 1/0, native dùng scale .10 và 2.00 cho hai lớp. So từng lớp bằng lưới.|

### ID 96–119
|ID|Preset|Δ px/384|Bằng chứng|Khác biệt nổi bật và mốc cần đo tiếp|
|--:|---|--:|---|---|
|96|Slow Shutter|228|Panel|Blur/Sharp −5/+5 có thể do chiều quy ước ngược. Đo profile biên để quyết định thay vì đổi dấu theo nhãn.|
|97|Star burst|0|Panel|Star Glow length 14.6/36, intensity 2.4/3.7. Đo chiều dài tia trên nền đen, không dựa thumbnail.|
|98|PS1|88|Panel|Hai pass LED: gap X/Y 0/0 so với .15/.08. Kiểm từng pass ở zoom 1:1.|
|99|Wet paper|319|Panel|Riso grain opacity .82/.24. Kiểm độ phủ mực trước khi nhìn texture giấy.|
|100|Grunge dither|212|Panel|Paper Scan scale 1/35 chưa chắc cùng đơn vị. So sau Dither và sau Scan ở hai độ phân giải.|
|101|Mixed media|29|Panel|Halftone 187/55 trước Cutout. So lưới ngay trước khi Cutout xóa chi tiết.|
|102|Motion freeze|0|Panel|Camera Shake seed 8/27. Khóa time/seed trước; Frame Drop không chứng minh khác biệt ở một still.|
|103|1D|384|Panel|Transform trên cùng 0°/3°. Dùng lưới tọa độ trước và sau cả hai Transform.|
|104|Light streaks|384|Panel|Motion Blur trên cùng 182°/16°. Đo hướng của cả hai lần blur.|
|105|Sepia|0|Panel|Grade strength 1/.26 sau B&W. Kiểm riêng step Grade trên ramp xám.|
|106|Icy tones|0|Panel|Grade strength 1/.70. So các vùng shadow/highlight sau Grade.|
|107|Broken glass|0|Panel|Displacement angle 0°/28°. Cô lập Texture Blur rồi Displacement.|
|108|Red lights|375|Panel|Bản thử khác từ Grain #4, shadow .68 thay vì 1. Kiểm native trên patch tối trước khi áp dụng.|
|109|Luma pulse|0|Panel|Gradient Map shift .79/0; Noise floor .03 chưa map. Khóa pha, kiểm ramp trước Noise.|
|110|Motion blur shake|0|Panel|Native motion angle 163°, strength 1.11; Raster 85°, Length 30. So cùng thời điểm và đo khoảng dịch thực.|
|111|Ghosts|384|Panel|UI có red knee 29.46/43.75, blue mid 50.89/75; local RGB thẳng. So màu trước Transform.|
|112|Nokia3310|150|Panel|Bản thử đổi scale Dither từ 6 xuống 3. Đếm kích thước ô trên native.|
|113|Kodak Gold 200|384|Panel|Bản thử dùng master thẳng, RGB có curve thay cho master cong, RGB thẳng; grain 1→6.2. Kiểm native Curves trước, grain sau.|
|114|Tonal compression|384|Panel|Bản thử master đầu [19.64,9.83] so với [0,12], Red [0,8.05] so với [0,3]. Kiểm dải tối trên ramp.|
|115|Thermal camera|384|Panel|Bản thử Bloom 2.36/threshold 201 so với 1/160; NTSC noise 0/.2, VHS .48/0. So Bloom rồi hai lớp tín hiệu riêng.|
|116|Angelic|384|Panel|Bản thử Curves cuối Luminosity, x100→y30.37; bản phát hành Normal→100. So sau lớp #4 rồi #6.|
|117|Radiant|384|Panel|Bản thử red endpoint x100→55.61, local →100. So các Curves từng tầng.|
|118|Broken halftone|0|Panel|Halftone 121/74, góc M −15°/75° có thể tương đương tùy pattern, shift khác 0. Đo trên từng bản màu.|
|119|Screen DOF|384|Panel|Bản thử Curve chạm trắng tại x46.42 thay vì 100. Perspective native zoom −1.28/FOV 10, local 0/60. Kiểm mỗi lớp bằng lưới.|

### ID 120–142
|ID|Preset|Δ px/384|Bằng chứng|Khác biệt nổi bật và mốc cần đo tiếp|
|--:|---|--:|---|---|
|120|Face spin|383|Panel|Hai snapshot góc 307°/292°; local 37°, bản thử −53°. Phải cùng frame trước khi kết luận.|
|121|Bronze Vessel|336|Panel|Curves #9 trong bản thử hai điểm, Luminosity; bản phát hành nhiều điểm, Normal. So sau #8 rồi thêm #9.|
|122|Interlacing|0|Panel|Displacement dùng texture stock so với Fibres, sau đó Blur/Sharp. Dùng test map tự sở hữu để tách công thức khỏi texture.|
|123|Strobe|0|Panel|Levels midpoint 1/luma on so với .7/off. Khóa time trước, dùng ramp màu rồi ramp xám.|
|124|Crumpled paper|0|Panel|Cùng một texture dùng hai lần, app thay bằng Fibres. Overlay giống nhãn nhưng fit chưa được chứng minh. Kiểm hai lần fit.|
|125|Folded paper|0|Panel|Scan distortion native 1 nhưng opacity 0, local distort 0: khác tham số không có nghĩa khác ảnh. Kiểm texture Hard Light còn hoạt động.|
|126|Tracing paper|336|Panel|Curves thứ ba bản thử hai đầu (0,0)→(100,86.62), Luminosity; local nhiều điểm/Normal. So ngay sau curve.|
|127|TV|302|Panel|CRT bản thử curvature .08/brightness 6.9, local .22/1; NTSC noise 0/.2. So lưới sau NTSC và sau CRT.|
|128|Marathon|384|Panel|Curves #2 bản thử chữ U ngược 3 điểm thay vì tăng đơn điệu. Dùng ramp đủ 256 mức.|
|129|High-tech low-Life|384|Panel|Curves #5 bản thử có các kênh RGB độc lập thay vì đường generic. So từng kênh.|
|130|Modulation Dither|384|Panel|Curve #2 bản thử hai điểm đảo chiều thay vì ba điểm. So trước CRT và Paper Scan.|
|131|Type Distreess II|224|Panel|Master #6 có 4 điểm; bản thử Natural/Luminosity so với Legacy/Normal. Kiểm interpolation và blend riêng.|
|132|Type Distress I|384|Panel|Bản thử #5 L/Natural, điểm cuối [93.30,11.62]; local [100,100]. Kiểm điểm trắng trước các lớp sau.|
|133|Soft bleed cracks|356|Panel|Curves #3 Luminosity/Normal và các điểm giữa khác. So màu da/ramp ở lớp này.|
|134|MSX ASCII|345|Panel|Khác ở Curves #4 rồi Bloom #6: bản thử knee .40/intensity 2.94, local 0/1. So glyph sau mỗi lớp.|
|135|Emboss dirt|349|Panel|Contrast #6 bản thử .70, bản phát hành .2. So giữa ramp và mặt nổi trước/sau #6.|
|136|RGB hatch|384|Panel|RGB Shift #4 bản thử redX −.107, blueX .057 thay 0/0; thay Noise trước đó bị che ở đầu ra. Đo mép màu sau #4.|
|137|Digital Gobelen|357|Panel|NTSC #1 noise .06/.2; Dither #5 scale 18/6. Khóa frame, kiểm theo thứ tự.|
|138|ORB|221|Panel|RGB Shift #3 redX −.2, blueX +.2 so với 0/0; stretch 4/1. Đo mép ba kênh ở tâm và rìa.|
|139|Grunge|155|Panel|Bản thử Noise #2 là 2.18 thay .63; Dither #3 gamma 2.41 thay 1.28. Tách phổ hạt khỏi đường chuyển tông.|
|140|Static grain|342|Panel|Circular Blur #1 repetitions 9/17, decay .22/1. Dùng chấm trắng để đo từng bản sao.|
|141|Pinkish Off-White|0|Chưa có|Chỉ tìm được tên ở footer; chưa có card/panel/PNG xác nhận. Local Monochrome không chứng minh được recipe; chưa nên chỉnh theo tên.|
|142|Dry brush|384|Panel|Curves #1 bản thử Color thay Normal, master [33.18,0] và [57.94,100]; #10 cũng khác. So ở hai điểm riêng.|

## Điều kiện duyệt cho Codex
1. Đối với mỗi effect bị nghi: xuất no-effect, solo effect, từng prefix của stack, cuối cùng full preset. Đo cùng ảnh ở hai kích thước và một ảnh giữ riêng chưa dùng để tune. Đánh dấu rõ tham số, frame, seed, màu và alpha. Không ghép ảnh khác frame để tính sai số.
2. Với grain, halftone, scan hoặc VHS, ngoài sai số màu hãy so riêng bước lưới, hướng hạt, biên ngang/dọc và độ lệch kênh. Nếu seed native không thể khóa, đo phân bố theo vùng; không hứa pixel-exact ở từng hạt.
3. Không map một con số khi chưa rõ là pixel, fraction, độ, đơn vị tuyến tính hay tỷ lệ theo độ phân giải. Để “chưa kiểm chứng” thay vì tự chọn công thức.
4. Chạy nối tiếp và chỉ trên fixture nhỏ khi dò. Chỉ render full-size cho cặp chuẩn cần xác nhận. Không đụng preset người dùng đã có nếu chưa có phiên bản schema, migration và so hồi quy.
5. Phân biệt FIX_LOCAL, UI_MATCH, ROI_MEASURED và PIXEL_EXACT. Muốn ghi PIXEL_EXACT phải so toàn bộ RGBA đã giải mã trên ca thử công bố; PNG có watermark hoặc chỉ đo ROI phải giữ nhãn ROI. Giữ shader/texture riêng của vendor ngoài repo và chỉ dùng input do người dùng sở hữu hoặc được phép thử.
