# CAP174 · Adjust và Color

Mốc so là [CAP173 ea8092b](https://github.com/nbinkg/Image-Processing-App/commit/ea8092ba8e56ae4008b72a3ac385496737b03b03). [Ledger](ledger174.json) · [16 hợp đồng control](contracts174.json) · [89 slot texture đã duyệt](assets173.csv).

Bốn operator có revision 2 cho Add, Reset chủ động và factory mới. Không đổi recipe. Các graph lưu từ trước và Archived tiếp tục dùng đường cũ. Các trạng thái mới cần phép tính khác chạy JS, kể cả giữa hai đoạn tăng tốc. Không đổi backend mặc định.

## Đối chứng

91 ca có biên nhận, gồm 70 dùng lại và 21 xuất mới, 88 SHA PNG phân biệt. Không đếm preview A/B/A là lượt export. Bảng 1:1 của bốn nhánh thay đổi xếp **Effect.app | CAP173 | CAP174**, cùng tham số. Đọc vùng y < 216 của chart 480×320 và y < 500 của ảnh 480×640. Các biên nhận cũ dùng kích thước và vùng loại trừ riêng. Ảnh đối chứng nằm ngoài Git. MAE ở đây là sai số tuyệt đối trung bình theo kênh RGB 8 bit. ROI_EXACT yêu cầu mọi byte RGBA trùng trên vùng đo.

| # · operator | Bằng chứng native, trạng thái đã đo | Phạm vi còn mở |
|---|---|---|
| 0 Color Grading | HOLD · [Shadow](../../.private/cap174/grade174-shadow.png) tại pivot −0,5, hue 175°, radius 0,3, Falloff 0,5. Giữ LUT, thử chiều rộng gấp đôi. MAE 0,476 → 0,215, xám tối đa 1, ngoài gamut tối đa 9 | Ảnh CAP170 tối đa 2 cho đúng Shadow. Chưa chứng minh xử lý bão hòa và các vùng khác. Hai cột sau là mô hình thử. |
| 1 Hue Curves | HOLD · [HSV](../../.private/cap174/hue174-hsv.png) và [OKLab](../../.private/cap174/hue174-oklab.png), Sat phẳng 65, hai đường còn lại 50, Softness 0. Amount 0,5 nội suy từ **hai đầu native** trong sRGB tuyến tính lệch tối đa 1, nội suy encoded lệch 28/17 | Amount 1 với thuật toán Raster vẫn lệch tới 88/68. Tách công thức Sat và giới hạn gamut trước khi đổi cách mix. |
| 2 Curves | PASS thị giác trên các đường N/C/L đã đo, 5 ca | Khác biệt cục bộ đến 11 mã. Độ chính xác đọc điểm có giới hạn. |
| 3 Exposure v2 | PASS · [−1 rồi +1 EV](../../.private/cap174/pair174.png) Gamma 1, max 2 → ROI_EXACT. [Ảnh −1](../../.private/cap174/adjust174-3-half.png) 0,249 → 0. [−2](../../.private/cap174/adjust174-3-quarter.png) lệch 1 trên 28 pixel. Hai mốc CAP147 giữ ROI_EXACT | Chỉ làm tròn half-up ở −1 và −2 EV, Gamma 1, mapping 0, không Reinhard/Show Clipping. Không thay rounding chung. |
| 4 Hue/Saturation | PASS phạm vi CAP147/148 · 5 ca, max 1 | Preserve OFF cùng Invert ON vẫn fallback. |
| 5 Color Balance | PASS · 3 ROI_EXACT, gồm Washed Green và Heatwave | Zone All, Keep Luma OFF. |
| 6 Color Matrix | PASS · 6 ca, max 1, gồm A và A+B CAP141 | Không suy độ chính xác của mọi tầng renderer. |
| 7 Levels | PASS · 6 ca, max 1 | Đầu phải trên panel kép dùng trị tuyệt đối và quy đổi về byte. |
| 8 RGB Gain v2 | PASS · [Midpoint có gain](../../.private/cap174/adjust174-8-gain.png), [biên](../../.private/cap174/adjust174-8-limits.png) và [ảnh độc lập](../../.private/cap174/adjust174-8-photo.png) đều ROI_EXACT, MAE cũ 2,828 / 37,356 / 16,590 | Gain và Gamma kênh bằng 1 thì đổi midpoint không làm đổi ảnh. Master Gamma là tùy chỉnh Raster. |
| 9 Color Temperature | HOLD · [8156 → 6153 K](../../.private/cap174/temperature.png), Gamma 1. Dự báo ghép hai phép biến đổi cũ qua 6878 K, MAE 0,159 max 2. Production 12,066 max 52 | Chỉ khớp một đường qua ba mốc. Thiếu quy luật cho Kelvin tùy ý. [Dự báo khóa trước](forecast174.json) chỉ dùng cho QA. |
| 10 Contrast v2 | PASS ở [Add](../../.private/cap174/adjust174-10-add.png) ROI_EXACT và [−1,5](../../.private/cap174/adjust174-10-signed.png) max 1. NEAR ở [ảnh +0,7](../../.private/cap174/adjust174-10-photo.png) MAE 13,107 → 0,799 max 3 và [chart +2](../../.private/cap174/adjust174-10-edgefull.png) max 7 | Cải thiện vùng tối, da, mái nhà và áo trắng. Vẫn lệch nhẹ vùng gần trắng, rõ hơn ở +2. Không coi toàn dải là PASS. |
| 11 Gradient Map | PASS · 10 ca, max 1 | Stop, interpolation, repeat và shift trong nhóm đã đo. |
| 12 Thermal | FAIL_MAPPING · native Shadows −0,50 → 0 đổi 84.876 pixel, MAE 6,350 max 43. Giữ Midtones −0,22, Highlights −0,05, Type 3, Invert ON, Repeat 0,7, Edges ON, Edge Range 0,5 | Raster dùng màu HEX, thiếu biến đổi số, 10 loại gradient và quy luật edge range. Không ghép các trường khác cơ chế. Chênh Add không phải phép đo cùng state. |
| 13 Threshold | PASS · 22/24 ROI_EXACT, hai ca mix max 1 | Blend 0/5, Fill/Edge đã đo. Outline 10 ở wide trùng ROI với bán kính hữu hiệu bão hòa tại 8. Không suy toàn dải và các mode blend khác. |
| 14 Monochrome | PASS · 3 ca, max 1 | Giữ normalize và clamp đã kiểm CAP146. |
| 15 Duotone v2 | PASS · [Gamma 0,3 / 1,65 / 3](../../.private/cap174/adjust174-15-gamma.png), [ảnh 1,64 / 2,19 / 3](../../.private/cap174/adjust174-15-photo.png), MAE 21,102 → 0,0005 và 24,926 → 0,0013, max 1 | Màu Add #e63217 → #f4b642. Màu cũ trong file giữ nguyên. |

**Nguyên nhân và giới hạn.** RGB Gain cần lấy khoảng cách có dấu tới midpoint, nhân gain, lũy thừa nghịch đảo gamma kênh rồi mới cộng lại midpoint. Duotone nội suy giữa hai màu theo chính kênh đầu vào với số mũ gamma trực tiếp. Contrast dùng độ sáng miền lũy thừa theo trọng số 1:2:1, chuyển đoạn quanh pivot với số mũ 2^Contrast rồi xử lý màu vượt dải trước khi mã hóa. Mapping 0 → 1 ở −1,5 không đổi native, nhưng ở +2 đổi 22.272 pixel, max 45. Đây là mô hình đã kiểm trên mẫu, chưa xác định hết vai sáng. Các phép thử ảnh dùng tham số đã khóa trước khi đo ảnh. Không dùng pixel native làm đầu vào production.

## Inspector và tương thích

- [Inventory](contracts174.json) tách readback thô, Add của Raster, công tắc có hoặc chưa có readback, điều kiện hiện/khóa, bước, đơn vị, khoảng, trường chỉ có trong Raster, revision và phần khác Add của từng slot. Không suy trạng thái checkbox từ giá trị HTML “on”.
- 16/16 Add = Reset. 95 control số, 359 mốc trên 2 fixture gồm alpha. Kiểm A/B/A và lưu/mở lại. Mỗi control phản ứng trong ít nhất một ngữ cảnh. Có trường chỉ tác dụng khi bật mode hoặc màu vượt dải. Không suy mọi nấc phải đổi pixel. Global Exposure #0 bước 0,01, Luma Softness #1 bước 0,005. Gamma #9 chấp nhận 0,1–10, trong đó native từ 0,5. Khoảng lưu và khoảng panel hiện hành của Threshold được ghi riêng.
- 250/250 slot hiện hành tái tạo đúng RGBA khi chép các trường Inspector khả dụng vào layer mới, cùng wrapper và hai đầu vào cô lập. Đây là phép thử theo schema. Không tính đó là 250 lượt thao tác chuột. Slot Curves lịch sử của BridglandDamnman giữ riêng.
- 82 graph × 3 đầu vào so với mã CAP173 trong 106 giây, 246/246 graph cũ giữ RGBA. 22 slot có marker mới trên 17 preset gồm một layer tắt. Chỉ 9 preset áp mới đổi ảnh trên các fixture này gồm Y2K Ghost Glow, Y2K Street, Y2K Summer, Kill Bill, Infrared Pink, Red Lights, Radiant, Emboss Dirt, Static Grain. Không cấp thêm PASS native nguyên preset.

## Kiểm thử local và giới hạn

- Chrome offline thật, [bài nhập thông số](fields174.mjs). Bắt đầu với project trống, Add rồi Reset, nhập 86 giá trị trên **21/21 slot đang bật** của bốn effect mới. Chọn màu bằng sự kiện change của color input, nhập số và thao tác bàn phím bằng Playwright. Mỗi project lưu đúng revision và tham số. Mỗi PNG 96×64 sau giải mã trùng RGBA với layer factory cô lập. Bảy ca nhập số, Undo, mở lại và tăng/giảm một nấc bằng phím. Thử cả Gamma #9 ở 10 và nhập 10,5, có cảnh báo và giữ 10. Tổng 20,32 giây. Lần đầu script không mở lại nhóm Advanced sau khi lưu. Đã sửa script và kiểm cả bảy ca.
- 143 trường của nhóm 16 effect trong [active6](runs/cap174b-1798542539-full/active6.json) gồm 136 LOCAL_PASS, hai preview riêng Show Zones và Show Clipping, năm trường Gradient Map chỉ dùng khi di chuyển graph cũ. [Options](runs/cap174b-1798542539-full/options6.json) có 19 LOCAL_PASS, hai giá trị cũ của Mode. Không có NODE_DIFFERENCE trong nhóm này. Cả catalog vẫn có 60 trường và 24 lựa chọn khác Node, giữ nguyên phân loại CAP173. Không coi đây là chứng nhận native.
- [CORE](runs/cap174b-1798542539-full/core.json) kiểm 221 ID × 3 nguồn khớp preview và PNG. Tất cả 894 trường có phản ứng trong ngữ cảnh đã chọn, 0 lần lặp lệch. 220 project và 220 ảnh tải thật, motion-only vẫn khóa. Hai holdout nội bộ [kite](runs/cap174b-1798542539-full/kite-ui.json) và [tidal](runs/cap174b-1798542539-full/tidal-ui.json) đạt 34/34 preview so với PNG. Riêng Receipt trên cả hai nguồn vẫn khác Node, SHA Chrome không đổi so với CAP173.
- [10 cặp PNG thực](../../.private/cap174/downloads.json) trên web và offline khớp file và RGBA, 42,17 giây. Gồm 4 solo trên đúng ảnh đối chứng, 3 preset cục bộ và 3 chuỗi hỗn hợp. Cả bốn SHA RGBA ảnh solo tải thật đều trùng với cột sau của bảng native. JS, WASM và WebGL2 cho kết quả giống nhau vì chỉ #5 và #6 chạy backend opt-in trong chuỗi này. #3 half-up, #8, #10, #15 đi CPU. Đã nhìn thấy WebGL2 trên Apple M3 Max. Chưa thử GPU khác.
- 89/89 slot giữ trạng thái từ CAP173. Kiểm 41 định danh stock trong registry dùng chung, gồm 40 file riêng và một đường dùng chung. Mỗi định danh chỉ xuất hiện một lần trong từng build. Không đổi stock hoặc golden. [Artifact](../../Raster.html) 98.086.892 byte, tăng 4.807 byte. Web có 368 file build, 96.192.006 byte khi loại .DS_Store của Finder. [Bằng chứng đóng gói](../../.private/cap174/bundle.json).

## CI và khôi phục

[CI #80](https://github.com/nbinkg/Image-Processing-App/actions/runs/52493451187) của ea8092b lỗi khi import pilot trước khi sinh raster_web.js. Đã tái hiện trong bản sao sạch. pretest chạy npm run wasm như prebuild. Không bỏ test, không cập nhật ảnh chuẩn. Các test CAP110/CAP171 dựng lại marker lịch sử thay vì vô tình chọn v2.

Trong run4 tuần tự, mỗi bước phải kết thúc thành công và giữ nguyên khóa. Heartbeat con ghi tình trạng sống qua IPC. Giới hạn im lặng 420 giây tính theo đầu ra công việc, giới hạn tuyệt đối 900 giây mỗi bước. Heartbeat không gia hạn hai mốc đó. Hết hạn, process group bị dừng và không có biên nhận thành công. 3 test mô phỏng gồm thành công, lỗi, im lặng, quá hạn dù có log, chuỗi bị khuyết, sai hash và khôi phục. Mỗi lần chạy dùng thư mục riêng. Muốn khôi phục, giữ cùng RASTER_RUN và thêm --resume trong đúng môi trường. Runner kiểm chuỗi biên nhận liền nhau và snapshot đầu ra của bước cuối. Khi nguồn, cấu hình, môi trường, input, artifact hay output thay đổi, phải dùng ID mới. Không dùng lệnh resume sau những bước độc lập đã ghi thêm file vào cùng thư mục.

**Nhật ký sửa lỗi trong lượt tích hợp**

1. 22 test scoped qua trong 6,31 giây và 10 test Rust qua. Lượt Node đầu 351/352. Assertion CAP153 còn ràng buộc max Gamma #9 ở 3. Đã kiểm readback 0,5–10 và bổ sung lưu/mở 0,1, 3, 10, giữ #5 riêng. File kiểm lại 4/4.
2. Lượt qa:full đầu tiên dừng sau 17 biên nhận vì fixture Shift giữ symlink tạm, dù assertion ảnh đúng. Fixture giờ chỉ gỡ đúng liên kết chính nó tạo. Đã sửa lỗi cú pháp khi thử fixture, kiểm lại Shift riêng, kiểm snapshot 16 file. Khóa QA thay đổi nên không dùng lại biên nhận cũ. Một phiên sau đó bị ngắt trước khi ghi bước đầu tiên. Lượt đầy đủ kết thúc với 32/32 bước trong 1.559,55 giây, gồm batch/multipart và 4K export ngay sau chỉnh. Không chạy lại các benchmark migration.
3. Sau lượt đó, CORE phát hiện Output Mapping không đổi trên mẫu cũ ở Contrast mặc định. Tái hiện 0 byte thay đổi và 2.284 byte khi đổi ngữ cảnh trên cùng chart. Probe dùng ramp RGB độc lập ở Contrast +2, Pivot 0,22, Gamma 2,24, chỉ đổi Mapping 1 → 0,78. 6.757 byte đổi, 0 lệch lặp lại. Giữ assertion và xác minh 893 trường còn lại không đổi. Đã chạy lại probe, active, options, tổng hợp trong 104 giây, rồi CORE và các bước đến 27. Khóa 32 bước trong ledger thuộc lần trước sửa probe, không trình bày nó như một lần chạy liền mạch của commit sau sửa. Production được giữ nguyên qua các lần sửa fixture.

4. **Kiểm lại trên bản sao sạch sau sửa**. Chép source đã vá, không mang theo .private, app/src/generated, node_modules, dist hoặc Raster.html. npm ci → npm test → npm run build hết 350 giây. Node **352/352 PASS**, 0 skip, 331,61 giây. HTML trùng từng byte, SHA-256 `b7b81b3cfa478c61f6e8c67a2ee7e3b4c929889637f882bfd7551e483601fba6`. 368/368 file web khớp SHA. Không chạy lại toàn bộ tích hợp lần thứ hai. [Log Node](../../.private/cap174/clean-test.log) · [Hash](../../.private/cap174/clean-hashes) · [Thời gian theo bước và các lần lỗi](../../.private/cap174/timing.tsv). Tổng từ lúc bắt đầu tới lúc kiểm build sạch là 5.979 giây, có tính thời gian gián đoạn. GitHub chưa chạy patch local.

## Tái lập

Với Rust 1.88.0, wasm-bindgen 0.2.100, wasm32-unknown-unknown, Chrome và các dependency của repo, chạy tuần tự. Lệnh cuối của khối chỉ dùng nếu lần chạy ngay trước bị ngắt và snapshot còn nguyên.

```sh
npm ci
npm test
npm run build
node --test tests/capture174.test.js tests/stage4.test.js
export RASTER_RUN="local-$(date +%s)" RASTER_PARALLEL=0
npm run qa:full
# Khi bị ngắt, trong cùng môi trường và ID
npm run qa:full -- --resume
```

[Inventory](contracts174.mjs) và [replay](replay174.mjs) cần biên nhận riêng trên máy, ảnh có quyền sử dụng và bản sao app/src từ ea8092b trong .private/cap174/head. Lệnh node qa/v101/fields174.mjs dùng fixture tự tạo và bản HTML đã build. Biên nhận native và bảng PNG vẫn nằm ngoài Git. Bảng thời gian ledger ghi riêng 149,07 giây có đồng hồ của 16 capture Adjust, 6,79 giây replay và 106 giây so graph. Không suy thời gian 5 lượt capture khác từ số trung bình. Từ mốc bắt đầu đến kiểm bundle 5.490 giây gồm cả gián đoạn và làm lại.
