# Raster 0.2 · Danh sách ID chưa xác nhận khớp Effect.app

Mốc `e36fae084e1eed1bdfe7abbdcc172a2edf530880`. Đọc và đối chiếu cấu trúc inventory của đủ 219 ID. Tài liệu này là danh sách thiếu bằng chứng, không phải tuyên bố đã thử 219 mục trên Effect.app. Trường cần thu được trích từ QA của Raster, có thể cũ hoặc thiếu; ưu tiên và phát hiện độc lập nằm trong báo cáo chính.

77/77 effect và 142/142 preset vẫn thiếu bằng chứng để gọi là khớp hoàn toàn. Chỉ Shift và Abstract Comics có native PNG trên cùng chart; báo cáo đã chạy lại hai ca đó. Echo có cấu trúc từng quan sát, chưa có PNG native đồng bộ.

## Adjust (11)

- `effect:color grading` · **BLOCKED_REFERENCE** · Cần panel Color grading sau Reset, các mode và PNG A/B khi đổi Shadows, Mids. No full visual panel or saved defaults verified.
- `effect:hue curves` · **BLOCKED_REFERENCE** · Cần panel Hue curves sau Reset, các mode và PNG A/B khi đổi Target, Width. Node ranges, interpolation implementation, hue display degree units and default model unverified.
- `effect:curves` · **BLOCKED_REFERENCE** · Cần panel từng kênh sau kéo điểm và PNG gray ramp để xác định nội suy cùng thứ tự kênh.
- `effect:exposure` · **BLOCKED_REFERENCE** · Cần panel Exposure sau Reset, các mode và PNG A/B khi đổi Exposure. Exposure layer's actual panel model, e.g. gamma/offset controls, defaults and bounds unverified.
- `effect:hue/saturation` · **BLOCKED_REFERENCE** · Cần panel Hue/saturation sau Reset, các mode và PNG A/B khi đổi Hue, Saturation. Model (HSV/Oklab etc.), any Lightness and exact fields not documented.
- `effect:color balance` · **BLOCKED_REFERENCE** · Cần panel Color balance sau Reset, các mode và PNG A/B khi đổi Zone, Red. Cannot assume paired axes or shadows/mids/highlights in this specific panel from Adobe conventions.
- `effect:color matrix` · **BLOCKED_REFERENCE** · Cần panel Color matrix sau Reset, các mode và PNG A/B khi đổi RR, RG. Do not claim 3×3 UI, bias column, clamp, or precise control labels.
- `effect:levels` · **BLOCKED_REFERENCE** · Cần panel Levels sau Reset, các mode và PNG A/B khi đổi Black, White. Input/output split presentation, separate invert toggle and naming not verified. Inversion may be achieved by value configuration.
- `effect:rgb gain` · **BLOCKED_REFERENCE** · Cần panel RGB Gain sau Reset, các mode và PNG A/B khi đổi Red, Green. Actual axis structure, Gain/Gamma field cardinality and defaults unverified.
- `effect:color temperature` · **BLOCKED_REFERENCE** · Cần panel Color temperature sau Reset, các mode và PNG A/B khi đổi Warmth, Tint. Kelvin, tint axis, slider labels, bounds/additional fields unknown.
- `effect:contrast` · **BLOCKED_REFERENCE** · Cần panel Contrast sau Reset, các mode và PNG A/B khi đổi Contrast, Pivot. Do not assert Pivot, mode, numeric ranges or default.

## Color (5)

- `effect:gradient map` · **BLOCKED_REFERENCE** · Cần panel Gradient map sau Reset, các mode và PNG A/B khi đổi Shadows, Highlights. No module factory stop palette, Shift bounds, Repeat options or default interpolation verified.
- `effect:thermal` · **BLOCKED_REFERENCE** · Cần panel Thermal sau Reset, các mode và PNG A/B khi đổi Strength, Phase. Palette options and numeric strength range not stated.
- `effect:threshold` · **BLOCKED_REFERENCE** · Cần panel Threshold sau Reset, các mode và PNG A/B khi đổi Mode, Threshold. Default color, exact outline enum, threshold's units and full range not disclosed.
- `effect:monochrome` · **BLOCKED_REFERENCE** · Cần panel Monochrome sau Reset, các mode và PNG A/B khi đổi Red, Green. Exact control labels/min/max/step/default unresolved.
- `effect:duotone` · **BLOCKED_REFERENCE** · Cần panel Duotone sau Reset, các mode và PNG A/B khi đổi Shadows, Highlights. Actual widget labels, color interpolation method and additional fields unknown.

## Film (10)

- `effect:instant film` · **BLOCKED_REFERENCE** · Cần panel Instant Film sau Reset, các mode và PNG A/B khi đổi Stock, Amount. No default look, numeric Amount range or LUT data verified.
- `effect:infrared film` · **BLOCKED_REFERENCE** · Cần panel Infrared Film sau Reset, các mode và PNG A/B khi đổi Stock, Amount. No verified default LUT, Amount fields or pipeline LUT resolution.
- `effect:classic film` · **BLOCKED_REFERENCE** · Cần panel Classic Film sau Reset, các mode và PNG A/B khi đổi Stock, Amount. No verified axis reset/default, interpolation or LUT tables.
- `effect:halation` · **BLOCKED_REFERENCE** · Cần panel Halation sau Reset, các mode và PNG A/B khi đổi Threshold, Radius. Distinguish Hue from full tint curve. Exact semantics/formula of Compensation, sample units and radius mapping unknown.
- `effect:film grain` · **BLOCKED_REFERENCE** · Cần panel Film Grain sau Reset, các mode và PNG A/B khi đổi Amount, Size. Don’t inherit May 26 list of 18 grain scans as current. Current labels/ranges for size/crystal/tone variations and default Format need UI.
- `effect:black & white` · **BLOCKED_REFERENCE** · Cần panel Black & White sau Reset, các mode và PNG A/B khi đổi Stock, Amount. Independent parameter names/order and LUT assets not verified.
- `effect:vintage film` · **BLOCKED_REFERENCE** · Cần panel Vintage Film sau Reset, các mode và PNG A/B khi đổi Stock, Amount. Do not assert current count=12 or exact LUT availability until editor check. Defaults/bounds unverified.
- `effect:star glow` · **BLOCKED_REFERENCE** · Cần panel Star glow sau Reset, các mode và PNG A/B khi đổi Threshold, Rays. Numbers and precision need UI. Intensity is stated in preset FAQ, not the launch bullet list.
- `effect:bloom` · **BLOCKED_REFERENCE** · Cần panel Bloom sau Reset, các mode và PNG A/B khi đổi Threshold, Radius. No verified threshold unit/radius underlying sample scale or control names for dynamic range.
- `effect:vignette` · **BLOCKED_REFERENCE** · Cần panel Vignette sau Reset, các mode và PNG A/B khi đổi CenterX, CenterY. May changelog names; February/current layout order and whether the local compositing options changed not observed live.

## Retro (8)

- `effect:apple ii` · **BLOCKED_REFERENCE** · Cần panel Apple II sau Reset, các mode và PNG A/B khi đổi Mode, Scale. Dither pattern names, units, steps, slider limits and values other than documented 0/off unknown.
- `effect:macpaint` · **BLOCKED_REFERENCE** · Cần panel MacPaint sau Reset, các mode và PNG A/B khi đổi Scale, Contrast. Slider endpoints, swatch/default state, color defaults, font/coordinates not observed.
- `effect:vhs` · **BLOCKED_REFERENCE** · Cần panel VHS sau Reset, các mode và PNG A/B khi đổi Wobble, Bleed. Unknown names and grouping, seed and timing controls, reset behavior, presets' values.
- `effect:ascii` · **BLOCKED_REFERENCE** · Cần panel ASCII sau Reset, các mode và PNG A/B khi đổi Size, Glyphs. Complete sets; custom text input support; colors/pickers; mask behavior; keyframing interactions not visually tested.
- `effect:dither` · **BLOCKED_REFERENCE** · Cần panel Dither sau Reset, các mode và PNG A/B khi đổi Colors, Palette. No complete public names of all 23 patterns or UI internal mapping, min/max and steps for strength/gamma/pixelation, fresh node state.
- `effect:crt screen` · **BLOCKED_REFERENCE** · Cần panel CRT screen sau Reset, các mode và PNG A/B khi đổi Curvature, Scanlines. Could not determine separately adjustable glow/bloom/flicker, group placement, units, or current default state.
- `effect:ntsc` · **BLOCKED_REFERENCE** · Cần panel NTSC sau Reset, các mode và PNG A/B khi đổi Bleed, Ringing. Which artifacts have separate controls, labels, units, settings, modes and cutoff values are unavailable from reviewed public docs.
- `effect:led screen` · **BLOCKED_REFERENCE** · Cần panel LED screen sau Reset, các mode và PNG A/B khi đổi Scale, Gap. Shape/separation/order options, exact labels, RGB geometry, active default and scale behavior across canvas sizes unknown.

## Glitch (8)

- `effect:pixel sort` · **BLOCKED_REFERENCE** · Cần panel Pixel sort sau Reset, các mode và PNG A/B khi đổi Angle, MaskBy. No min/max/step for Length/Width, threshold UI normalization outside examples, seed behavior, group expand/collapse or fresh-node defaults. Vendor realtime claim not measured.
- `effect:grid split` · **BLOCKED_REFERENCE** · Cần panel Grid split sau Reset, các mode và PNG A/B khi đổi Density, Aspect. Exact six shapes, field order/units, hide controls and count limits, defaults, graph/keyframes remain unverified.
- `effect:jpeg glitch` · **BLOCKED_REFERENCE** · Cần panel JPEG glitch sau Reset, các mode và PNG A/B khi đổi Compression, Corruption. Table-control schema, actual range and units for block size, seed range and default, random switch label, shader internals unavailable.
- `effect:frame drop` · **BLOCKED_REFERENCE** · Cần chuỗi đầu vào và tick đã giữ. Một ảnh không mang thông tin cadence.
- `effect:modulation` · **BLOCKED_REFERENCE** · Cần panel Modulation sau Reset, các mode và PNG A/B khi đổi Frequency, Amplitude. Current panel, synonym mapping (Frequency vs TC; Amplitude vs AM vs Signal strength), four exact directions and toggles default not verified.
- `effect:glitch` · **BLOCKED_REFERENCE** · Cần panel Glitch sau Reset, các mode và PNG A/B khi đổi Angle, Strength. Count and labels of strengths/thresholds, noise seed, trigger and masking groups unknown.
- `effect:rgb shift` · **BLOCKED_REFERENCE** · Cần panel RGB Shift sau Reset, các mode và PNG A/B khi đổi Distance, Angle. Per-channel control count, center/profile/mode selectors and shader precision unknown.
- `effect:stripe` · **BLOCKED_REFERENCE** · Cần panel Stripe sau Reset, các mode và PNG A/B khi đổi Mode, Pitch. Exact animation controls, width/density interaction, optional center and blending settings unknown.

## Distort (13)

- `effect:crystal prism` · **BLOCKED_REFERENCE** · Cần panel Crystal prism sau Reset, các mode và PNG A/B khi đổi Facets, Spin. Chưa thấy số mức Quality, step, đơn vị, mặc định từng chế độ, drop-down nhóm thực tế.
- `effect:scatter` · **BLOCKED_REFERENCE** · Cần panel Scatter sau Reset, các mode và PNG A/B khi đổi Pitch, Spread. Dot Matrix dùng Spread = 0, đây là giá trị preset, không phải mặc định Scatter. Chưa xác minh step/range/bố cục panel.
- `effect:displacement` · **BLOCKED_REFERENCE** · Cần panel Displacement sau Reset, các mode và PNG A/B khi đổi Map, Scale. Chưa xác minh quy ước giá trị neutral, có X/Y riêng không, khoảng slider hoặc mặc định.
- `effect:reeded glass` · **BLOCKED_REFERENCE** · Cần panel Reeded glass sau Reset, các mode và PNG A/B khi đổi Pitch, Refraction. Glass Panes có 2 Reeded Glass khác repetition/refraction, cả 2 shift speed khác 0; không có số cụ thể. Chưa sao chép tên nhãn UI/giá trị mặc định.
- `effect:elastic grid` · **BLOCKED_REFERENCE** · Cần panel Elastic grid sau Reset, các mode và PNG A/B khi đổi GridX, GridY. Face Spin xác nhận giảm amplitude để warp nhẹ hơn. Chưa thấy exact nhóm, noise params hoặc defaults.
- `effect:cubify` · **BLOCKED_REFERENCE** · Cần panel Cubify sau Reset, các mode và PNG A/B khi đổi Scale, Strength. Cube Hatch bật animation speed khác 0 trong Cubify; 4 kênh bật thuộc Halftone Screen, không phải Cubify.
- `effect:ripple` · **BLOCKED_REFERENCE** · Cần panel Ripple sau Reset, các mode và PNG A/B khi đổi CenterX, CenterY. Không suy ra origin/tâm, dạng sin hay mapping Frequency=Scale chính xác trong app.
- `effect:transform` · **BLOCKED_REFERENCE** · Cần panel Transform sau Reset, các mode và PNG A/B khi đổi Scale, Rotation. 1D có 2 Transform lệch Input Center; Face Spin lưu keyframe rotation. Không suy ra giá trị tọa độ.
- `effect:polar to rectangular` · **BLOCKED_REFERENCE** · Cần panel Polar to rectangular sau Reset, các mode và PNG A/B khi đổi CenterX, CenterY. Không mặc định có cùng bộ controls với hướng Rectangular to Polar. Thử radial wedge và vị trí seam khi có UI.
- `effect:pinch` · **BLOCKED_REFERENCE** · Cần panel Pinch sau Reset, các mode và PNG A/B khi đổi CenterX, CenterY. Đừng suy từ tên rồi ghi Center, Radius, Amount là dữ liệu hãng; các mục ấy chỉ nên là thiết kế riêng nếu cần.
- `effect:perspective` · **BLOCKED_REFERENCE** · Cần panel Perspective sau Reset, các mode và PNG A/B khi đổi TiltX, TiltY. Không nhầm radius/aspect/rotation của Depth of Field trong Screen DOF với Perspective.
- `effect:swirl` · **BLOCKED_REFERENCE** · Cần panel Swirl sau Reset, các mode và PNG A/B khi đổi CenterX, CenterY. Đừng suy từ tên rồi ghi Center, Radius, Rotation falloff là dữ liệu hãng.
- `effect:rectangular to polar` · **BLOCKED_REFERENCE** · Cần panel Rectangular to polar sau Reset, các mode và PNG A/B khi đổi CenterX, CenterY. Không suy ra có start angle/radial scale hay seam smoothing mặc định.

## Print (8)

- `effect:paper texture` · **BLOCKED_REFERENCE** · Cần panel Paper texture sau Reset, các mode và PNG A/B khi đổi Paper, Sheet. Không xác nhận số min/max, step, mặc định, thứ tự group trên UI. Paper Scan là node cũ riêng trong Explore; không gộp bộ controls của hai node.
- `effect:bevel` · **BLOCKED_REFERENCE** · Cần panel Bevel sau Reset, các mode và PNG A/B khi đổi From, Size. Không công bố hết enum profile/material, số mặc định, đơn vị hoặc min/max. Không khẳng định menu Emboss thuộc Blend generic (FAQ gọi đây là blend mode, nhưng danh sách Blend generic không có Emboss).
- `effect:paper cutout` · **BLOCKED_REFERENCE** · Cần panel Paper cutout sau Reset, các mode và PNG A/B khi đổi Columns, Rows. Không có range, step, cấu trúc các nhóm UI hoặc tất cả thông số shadow.
- `effect:risograph` · **BLOCKED_REFERENCE** · Cần panel Risograph sau Reset, các mode và PNG A/B khi đổi InkA, InkB. Không xác nhận số mặc định, đơn vị range, default swatch, hoặc trọng số B&W.
- `effect:ink bleed` · **BLOCKED_REFERENCE** · Cần panel Ink bleed sau Reset, các mode và PNG A/B khi đổi Spread, Intensity. Không có min/max/default/time-step được công bố.
- `effect:halftone screen` · **BLOCKED_REFERENCE** · Cần panel Halftone screen sau Reset, các mode và PNG A/B khi đổi Frequency, InkMix. Không suy đơn vị LPI hoặc mặc định độ góc, tần số, grain từ vật lý bản in.
- `effect:paper scan` · **BLOCKED_REFERENCE** · Cần panel Paper scan sau Reset, các mode và PNG A/B khi đổi Mode, Amount. Trang /paper-scan hiện đặt heading Paper texture; lấy controls từ bản release có ngày, chưa xác minh UI hiện hành. Opacity release trước ngày có wrapper, chưa xác nhận giờ còn riêng hay đã hợp nhất.
- `effect:emboss` · **BLOCKED_REFERENCE** · Cần panel Emboss sau Reset, các mode và PNG A/B khi đổi Angle, Depth. Không có min/max/default hay đầy đủ nhóm UI.

## Blur (10)

- `effect:camera shake` · **BLOCKED_REFERENCE** · Cần panel Camera shake sau Reset, các mode và PNG A/B khi đổi Pan, Rotation. Không xác nhận từng label con/đơn vị/biên độ. Motion Freeze dùng shake trước Frame Drop; lúc đó frame hold không phải Pause của Camera Shake.
- `effect:motion trails` · **BLOCKED_REFERENCE** · Cần chuỗi frame trước và buffer ban đầu để tái tạo đúng lịch sử.
- `effect:texture blur` · **BLOCKED_REFERENCE** · Cần panel Texture Blur sau Reset, các mode và PNG A/B khi đổi Map, Scale. Không xác minh Radius/Strength controls, đơn vị, dải giá trị hay default.
- `effect:depth of field` · **BLOCKED_REFERENCE** · Cần panel Depth of field sau Reset, các mode và PNG A/B khi đổi CenterX, CenterY. Không xác minh đơn vị, range/default, hay loại shape/enum đầy đủ.
- `effect:circular blur` · **BLOCKED_REFERENCE** · Cần panel Circular blur sau Reset, các mode và PNG A/B khi đổi CenterX, CenterY. Không chốt Falloff là slider độc lập trong editor web, đơn vị/range/default đều chưa xác minh.
- `effect:motion blur` · **BLOCKED_REFERENCE** · Cần panel Motion blur sau Reset, các mode và PNG A/B khi đổi Angle, Length. Không xác minh đơn vị góc, range/default, sampling.
- `effect:radial blur` · **BLOCKED_REFERENCE** · Cần panel Radial blur sau Reset, các mode và PNG A/B khi đổi CenterX, CenterY. Chưa xác minh enum, dải số, default và UI.
- `effect:zoom blur` · **BLOCKED_REFERENCE** · Cần panel Zoom blur sau Reset, các mode và PNG A/B khi đổi CenterX, CenterY. Không tìm thấy trang detail riêng hoặc public schema; cần live UI.
- `effect:blur/sharp` · **BLOCKED_REFERENCE** · Cần panel Blur/sharp sau Reset, các mode và PNG A/B khi đổi Radius, Strength. Không tìm thấy trang detail riêng hoặc public schema; cần live UI.
- `effect:gaussian blur` · **BLOCKED_REFERENCE** · Cần panel Gaussian blur sau Reset, các mode và PNG A/B khi đổi Radius. Không xác nhận label UI viết hoa, min/max/default hay đơn vị px/sigma.

## Overlay (4)

- `effect:text` · **BLOCKED_REFERENCE** · Cần panel Text sau Reset, các mode và PNG A/B khi đổi Text, Size. Không xác nhận font list, đơn vị, range/default và ranh giới component/wrapper hiện hành.
- `effect:blob tracker` · **BLOCKED_REFERENCE** · Cần panel Blob Tracker sau Reset, các mode và PNG A/B khi đổi Key, Tolerance. Không chắc path là một enum hay tổ hợp lựa chọn; không xác minh range/default/min blob size.
- `effect:layer mix` · **BLOCKED_REFERENCE** · Cần panel Layer Mix sau Reset, các mode và PNG A/B khi đổi Source, Scale. Không xác minh giá trị range/default, các channel cụ thể ngoài mô tả lightness.
- `effect:noise` · **BLOCKED_REFERENCE** · Cần panel Noise sau Reset, các mode và PNG A/B khi đổi Amount, Size. Không xác minh min/max/default, mode/distribution/seed và tên nhãn UI hiện tại.

## Presets (142)

- `preset:shift` · **Đo ngoại hình · BLOCKED_REFERENCE** · Cần PNG Shift 384×512 trên poster và log cả hai lần xuất (phiên bản, seed, thời điểm, stack, mask, blend). Cần quy tắc tách mực, đơn vị Frequency và UV.
- `preset:abstract frames` · **BLOCKED_REFERENCE** · Không biết lớp edge operator nào, grid ở đâu hay chính xác pixel input. Cần panel Abstract frames và PNG cùng input, seed, thời điểm.
- `preset:chromatic light streaks` · **BLOCKED_REFERENCE** · Không biết motion feedback, blur passes, RGB offsets hay kernels; Light Streaks là preset khác. Cần panel Chromatic light streaks và PNG cùng input, seed, thời điểm.
- `preset:polaroid transfer` · **BLOCKED_REFERENCE** · Không biết stack gốc, texture, edge mask hoặc lớp màu. Emulsion Lift là preset khác. Cần panel Polaroid transfer và PNG cùng input, seed, thời điểm.
- `preset:abstract comics` · **Đo ngoại hình · BLOCKED_REFERENCE** · Cần PNG Abstract comics 384×512 trên poster và log cả hai lần xuất (phiên bản, seed, thời điểm, stack, mask, blend). Cần hai radius, mode contour, UV và thông số giấy.
- `preset:echo` · **BLOCKED_REFERENCE** · Không biết số bản sao, blend modes, opacity, mask, offset hoặc history. Cần panel Echo và PNG cùng input, seed, thời điểm.
- `preset:amber print` · **BLOCKED_REFERENCE** · Thiếu giá trị, kiểu curve, seed, opacity và vị trí grain thực tế. Cần panel Amber print và PNG cùng input, seed, thời điểm.
- `preset:solarized print` · **BLOCKED_REFERENCE** · Không có LUT gradient, điểm curve, màu, độ blur/sharp hoặc stack chính xác. Cần panel Solarized print và PNG cùng input, seed, thời điểm.
- `preset:paper towel print` · **BLOCKED_REFERENCE** · Thiếu blend type, ảnh map, UV scale, curve, giá trị mặc định. Cần panel Paper towel print và PNG cùng input, seed, thời điểm.
- `preset:torn photo` · **BLOCKED_REFERENCE** · Không biết preset film, LUT, texture, tốc độ giữ frame hoặc lịch keyframe. Cần panel Torn photo và PNG cùng input, seed, thời điểm.
- `preset:faded copy` · **BLOCKED_REFERENCE** · Không có pattern, màu, palette count, kernel, blend và assets gốc. Cần panel Faded copy và PNG cùng input, seed, thời điểm.
- `preset:receipt scans` · **BLOCKED_REFERENCE** · Không biết nhóm layer tiết diện, blur angle, shake, thời lượng/hold và texture assets. Cần panel Receipt scans và PNG cùng input, seed, thời điểm.
- `preset:receipt` · **BLOCKED_REFERENCE** · Không biết font/text nguyên gốc, opacity, layer refs, thủ tục map giấy. Cần panel Receipt và PNG cùng input, seed, thời điểm.
- `preset:thin paper print` · **BLOCKED_REFERENCE** · Không biết blend, texture refs, magnitude, seed hoặc layer order. Cần panel Thin paper print và PNG cùng input, seed, thời điểm.
- `preset:riso print` · **BLOCKED_REFERENCE** · Chưa rõ số mực của Riso Print, blend modes, assets, giá trị đăng ký, order. Không lấy 3 inks Grainy Riso áp cho preset này. Cần panel Riso print và PNG cùng input, seed, thời điểm.
- `preset:grainy riso` · **BLOCKED_REFERENCE** · Thiếu palette, kích thước hạt, alpha/blend, thông số 3 ink ở từng plate. Cần panel Grainy Riso và PNG cùng input, seed, thời điểm.
- `preset:cyanotype` · **BLOCKED_REFERENCE** · Không có gradient stops, bokeh/default, blend map, frame seed hoặc order. Hiệu ứng kỹ thuật số, không xác minh tính tương đương hóa học. Cần panel Cyanotype và PNG cùng input, seed, thời điểm.
- `preset:vintage poster` · **BLOCKED_REFERENCE** · Không suy ra ma trận pattern 21, palette 4 màu, asset paint chip, màu Thermal, thresholds hay order từ tên. Cần panel Vintage Poster và PNG cùng input, seed, thời điểm.
- `preset:vintage print` · **BLOCKED_REFERENCE** · Thiếu số layer Paper Scan/Curves, mode cụ thể, UV và texture, độ nét và framing mặc định. Cần panel Vintage print và PNG cùng input, seed, thời điểm.
- `preset:print stamp` · **BLOCKED_REFERENCE** · Không biết layer blur nào, halftone pattern/size/angles, opacity/Blend, value Threshold. Cần panel Print stamp và PNG cùng input, seed, thời điểm.
- `preset:xerox` · **BLOCKED_REFERENCE** · Không rõ số layer, noise modes/seed/scale, opacity, mask, blend hoặc thứ tự graph. Cần panel Xerox và PNG cùng input, seed, thời điểm.
- `preset:richter glitch` · **BLOCKED_REFERENCE** · Không biết sort key mặc định, giá trị low/high, màu, texture, mẫu blur, độ rộng span. Cần panel Richter glitch và PNG cùng input, seed, thời điểm.
- `preset:pink paint brush` · **BLOCKED_REFERENCE** · Không biết ảnh map (cùng hay khác), blend modes, curve, góc/mức độ warp, bloom settings. Cần panel Pink paint brush và PNG cùng input, seed, thời điểm.
- `preset:cross hatch` · **BLOCKED_REFERENCE** · Không biết các góc hatch, mặc định freq/ink/roughness, shader/AA, hoặc hidden layers. Cần panel Cross Hatch và PNG cùng input, seed, thời điểm.
- `preset:pencil drawing` · **BLOCKED_REFERENCE** · Không công bố thứ tự toàn bộ, texture hoặc thông số mix/mực. Cần panel Pencil drawing và PNG cùng input, seed, thời điểm.
- `preset:cube hatch` · **BLOCKED_REFERENCE** · Không nêu thứ tự render, giá trị speed hay thông số plate. Cần panel Cube hatch và PNG cùng input, seed, thời điểm.
- `preset:pointillism` · **BLOCKED_REFERENCE** · Chỉ xác nhận Curves trước Scatter; thứ tự chính xác của ba stage hoàn thiện, texture và giá trị không công bố. Cần panel Pointillism và PNG cùng input, seed, thời điểm.
- `preset:stippling` · **BLOCKED_REFERENCE** · Không nêu toàn thứ tự, density/size hoặc option lấy mẫu cụ thể. Cần panel Stippling và PNG cùng input, seed, thời điểm.
- `preset:scribble` · **BLOCKED_REFERENCE** · Chỉ xác định overlay texture ở cuối phần được mô tả; chưa có thứ tự chính xác của bốn phép trước, texture hoặc palette mặc định. Cần panel Scribble và PNG cùng input, seed, thời điểm.
- `preset:pastel` · **BLOCKED_REFERENCE** · Không nêu thứ tự, bản đồ blur, texture, blend hay preset values. Cần panel Pastel và PNG cùng input, seed, thời điểm.
- `preset:spray paint` · **BLOCKED_REFERENCE** · Không nêu thứ tự chắc chắn, vị trí/HEX stop, asset texture hoặc blend. Cần panel Spray paint và PNG cùng input, seed, thời điểm.
- `preset:old painting` · **BLOCKED_REFERENCE** · Không có graph/ thứ tự tất cả, bản đồ bleed/texture, control của DOF, inversion chính xác và giá trị Bloom/Exposure. Cần panel OLD PAINTING và PNG cùng input, seed, thời điểm.
- `preset:y2k flash` · **BLOCKED_REFERENCE** · Không công bố thứ tự, tint/curve, threshold, mask hoặc giá trị saved. Cần panel Y2K Flash và PNG cùng input, seed, thời điểm.
- `preset:y2k brush` · **BLOCKED_REFERENCE** · Không công bố thứ tự, shape asset, rate của Frame Drop, seed và keyframe. Cần panel Y2K brush và PNG cùng input, seed, thời điểm.
- `preset:y2k ghost glow` · **BLOCKED_REFERENCE** · Không có stack order, hướng blur, giá trị shift, màu/nhiễu mặc định; không suy ra history chỉ từ tên. Cần panel Y2K Ghost Glow và PNG cùng input, seed, thời điểm.
- `preset:photo booth` · **BLOCKED_REFERENCE** · Không công bố thứ tự, Internal Width mặc định, tint, asset hoặc curve. Cần panel Photo booth và PNG cùng input, seed, thời điểm.
- `preset:y2k street` · **BLOCKED_REFERENCE** · Landing liệt kê theo thứ tự văn bản nhưng không khẳng định graph render, không có giá trị, angle hay mask. Cần panel Y2K Street và PNG cùng input, seed, thời điểm.
- `preset:y2k summer` · **BLOCKED_REFERENCE** · Không có render order, giá trị grade, tint, gamma, mask hay texture. Cần panel Y2K Summer và PNG cùng input, seed, thời điểm.
- `preset:star confetti` · **BLOCKED_REFERENCE** · Chưa nêu vị trí Frame Drop so với Risograph, thời điểm/giá trị/easing keyframe, set sprite hoặc frame-hold values. Cần panel Star Confetti và PNG cùng input, seed, thời điểm.
- `preset:gameboy camera` · **BLOCKED_REFERENCE** · Hãng không công bố bốn HEX, giá trị curve/gamma và bước pixel, cũng không có bản graph kiểm thử UI. Cần panel Gameboy camera và PNG cùng input, seed, thời điểm.
- `preset:teleshopping` · **BLOCKED_REFERENCE** · Không công bố thứ tự render, keyframe time/value/easing, màu gradient hoặc giá trị VHS. Cần panel Teleshopping và PNG cùng input, seed, thời điểm.
- `preset:y2k blue` · **BLOCKED_REFERENCE** · Không có layer order, gradient/HEX, opacity, cadence/grain hoặc keyframe graph. Cần panel Y2K blue và PNG cùng input, seed, thời điểm.
- `preset:soft editorial` · **BLOCKED_REFERENCE** · Không có giá trị Levels/Bloom/Curves, blend/mask hay graph lấy từ editor. Cần panel Soft editorial và PNG cùng input, seed, thời điểm.
- `preset:euphoria` · **BLOCKED_REFERENCE** · Không có full stack order, số layer color, giá trị/nút mask, không khẳng định workflow hay LUT sản xuất. Cần panel Euphoria và PNG cùng input, seed, thời điểm.
- `preset:fight club` · **BLOCKED_REFERENCE** · Không nêu thứ tự film grain tương đối với grade, curve/grade/opacity defaults. Không có Halation/Blur-sharp được liệt kê; khác Euphoria. Cần panel Fight Club và PNG cùng input, seed, thời điểm.
- `preset:kill bill` · **BLOCKED_REFERENCE** · Không nêu full render order, matrix hệ số, HEX, góc blur, độ nét và Paper Scan asset. Cần panel Kill Bill và PNG cùng input, seed, thời điểm.
- `preset:twin peaks` · **BLOCKED_REFERENCE** · Không có thứ tự 4 layer, grain stock/scale, curve, blend/mask và numeric defaults. Cần panel Twin Peaks và PNG cùng input, seed, thời điểm.
- `preset:backrooms` · **BLOCKED_REFERENCE** · Không công bố full stack order, grade params, giá trị VHS, mask/keyframe. Cần panel Backrooms và PNG cùng input, seed, thời điểm.
- `preset:fallen angels` · **BLOCKED_REFERENCE** · Curve, thông số/opacity và thứ tự cả stack chưa công bố; không phải xác nhận đúng tông phim gốc. Cần panel Fallen angels và PNG cùng input, seed, thời điểm.
- `preset:night vision` · **BLOCKED_REFERENCE** · Cùng tên look Night Vision không chứng minh có Thermal, CRT hoặc VHS. Cần panel Night vision và PNG cùng input, seed, thời điểm.
- `preset:printed ink` · **BLOCKED_REFERENCE** · Tên Printed Ink không cho biết mô-đun Risograph/Halftone; cần đọc Layers trong editor. Cần panel Printed Ink và PNG cùng input, seed, thời điểm.
- `preset:line halftone` · **BLOCKED_REFERENCE** · Chưa rõ effect nào tạo grain và giấy, góc lưới, frequency và giá trị curve. Cần panel Line halftone và PNG cùng input, seed, thời điểm.
- `preset:thermal scan` · **BLOCKED_REFERENCE** · Không xác nhận lớp đứng sau lưới/marker, palette/seed/mask hoặc thiết lập motion. Cần panel Thermal scan và PNG cùng input, seed, thời điểm.
- `preset:twilight` · **BLOCKED_REFERENCE** · Không gọi tên hai layer blur; không rõ opacity/curve/seed. Cần panel Twilight và PNG cùng input, seed, thời điểm.
- `preset:emulsion lift` · **BLOCKED_REFERENCE** · Film profile, tên/số lớp texture, mode, map và Amount chưa rõ. Cần panel Emulsion lift và PNG cùng input, seed, thời điểm.
- `preset:cotton halftone` · **BLOCKED_REFERENCE** · Chưa rõ các giá trị, scale giấy, blend và biến số mực. Cần panel Cotton halftone và PNG cùng input, seed, thời điểm.
- `preset:gritty risograph` · **BLOCKED_REFERENCE** · Chưa rõ số/màu mực, offset, thứ tự stack, mode và nguồn texture. Cần panel Gritty risograph và PNG cùng input, seed, thời điểm.
- `preset:watercolor paper texture` · **BLOCKED_REFERENCE** · Không phải tự vẽ cọ watercolor; chưa rõ rate, texture lighting, và cadence mặc định. Cần panel Watercolor paper texture và PNG cùng input, seed, thời điểm.
- `preset:pink led` · **BLOCKED_REFERENCE** · Không giả định dùng LED Screen; tên layer noise, mode, seed, chấm, full order chưa rõ. Cần panel Pink LED và PNG cùng input, seed, thời điểm.
- `preset:kaleidoscope` · **BLOCKED_REFERENCE** · Không chắc tên hình trong danh sách shape, giá trị rotation/shake, độ tách màu hay các node khác. Cần panel Kaleidoscope và PNG cùng input, seed, thời điểm.
- `preset:smudged scan` · **BLOCKED_REFERENCE** · Góc blur, vị trí/độ rộng, loại gradient, blend mode/opacity và file texture chưa rõ. Cần panel Smudged scan và PNG cùng input, seed, thời điểm.
- `preset:acid gradient` · **BLOCKED_REFERENCE** · Không rõ stop màu cụ thể, kiểu nội suy/easing, node sharpen và các giá trị khác. Cần panel Acid gradient và PNG cùng input, seed, thời điểm.
- `preset:prism streak` · **BLOCKED_REFERENCE** · Không rõ shape cụ thể, góc, kích thước/độ rung và giá trị chroma; không đồng nhất Chromatic light streaks. Cần panel Prism streak và PNG cùng input, seed, thời điểm.
- `preset:neon split` · **BLOCKED_REFERENCE** · Không rõ loại và tham số mask, grain effect chính xác, texture asset, blend mode, màu stop và opacity. Cần panel Neon split và PNG cùng input, seed, thời điểm.
- `preset:teal and peach` · **BLOCKED_REFERENCE** · Không rõ curve theo kênh, opacity, grain, paper scale và thứ tự. Cần panel Teal and peach và PNG cùng input, seed, thời điểm.
- `preset:figure in blue` · **BLOCKED_REFERENCE** · Chưa rõ số/màu plate, mask/map, timing và giá trị. Cần panel Figure in Blue và PNG cùng input, seed, thời điểm.
- `preset:vintage soft focus film` · **BLOCKED_REFERENCE** · Không xác nhận film stock, channel matrix, texture scale, blur radius và order. Cần panel Vintage soft focus film và PNG cùng input, seed, thời điểm.
- `preset:old tape` · **BLOCKED_REFERENCE** · Chưa rõ grade/curve/width values và hoạt ảnh VHS cụ thể. Cần panel Old tape và PNG cùng input, seed, thời điểm.
- `preset:cyberpunk` · **BLOCKED_REFERENCE** · Chưa rõ keyframe values/easing, tracker settings, blend và mask. Thermal không đo nhiệt. Cần panel Cyberpunk và PNG cùng input, seed, thời điểm.
- `preset:infrared pink` · **BLOCKED_REFERENCE** · Không rõ stock/palette/góc blur/hướng tia và thứ tự. Không tái tạo dữ liệu hồng ngoại vật lý. Cần panel Infrared pink và PNG cùng input, seed, thời điểm.
- `preset:acid dream` · **BLOCKED_REFERENCE** · Không công bố map blur, palette, trail settings và full order. Cần panel Acid dream và PNG cùng input, seed, thời điểm.
- `preset:washed green` · **BLOCKED_REFERENCE** · Không rõ plate, tone controls/strength, map blur, màu và thứ tự. Cần panel Washed green và PNG cùng input, seed, thời điểm.
- `preset:heatwave` · **BLOCKED_REFERENCE** · Chưa biết curve, stop exposure, hướng/strength blur, plate mực, tài nguyên và mask mặc định. Cần panel Heatwave và PNG cùng input, seed, thời điểm.
- `preset:ascii cut` · **BLOCKED_REFERENCE** · Chưa biết mật độ ô, bộ glyph, palette, noise settings, cách chọn vùng và mask. Cần panel Ascii cut và PNG cùng input, seed, thời điểm.
- `preset:polaroid 600` · **BLOCKED_REFERENCE** · Chưa biết asset khung, fit mặc định, hướng blur và Amount của profile. Cần panel Polaroid 600 và PNG cùng input, seed, thời điểm.
- `preset:a kind of blue` · **BLOCKED_REFERENCE** · Chưa biết mapping màu, số plate, map loang, kích thước blur, mask hay animation. Cần panel A Kind of Blue và PNG cùng input, seed, thời điểm.
- `preset:bubble type` · **BLOCKED_REFERENCE** · Cần mở editor WebGL 2 được phép thông thường và đọc Layers, timeline; Explore chỉ xác nhận tồn tại. Nguồn danh mục https://effect.app/explore. Cần panel Bubble type và PNG cùng input, seed, thời điểm.
- `preset:handheld portra` · **BLOCKED_REFERENCE** · Không xác nhận kiểu hạt của build hiện tại từ mô tả texture cũ; thiếu độ mạnh, time/seed, quỹ đạo/easing shake. Đối chiếu https://effect.app/changelog. Cần panel Handheld Portra và PNG cùng input, seed, thời điểm.
- `preset:kitsch` · **BLOCKED_REFERENCE** · Chưa biết profile Classic Film, gamma, stops, texture assets, blend và stack hoàn chỉnh. Cần panel KITSCH và PNG cùng input, seed, thời điểm.
- `preset:liquid lines` · **BLOCKED_REFERENCE** · Chưa biết ngưỡng, kiểu Gradient Map, đơn vị blur, profile Bevel, blend hoặc texture asset; chưa biết thứ tự tổng. Cần panel Liquid lines và PNG cùng input, seed, thời điểm.
- `preset:damaged jpeg` · **BLOCKED_REFERENCE** · Chưa biết có random corruption trong preset này không; cũng chưa biết map, ngưỡng, Curve, lượng sharpen hay thứ tự. Cần panel Damaged JPEG và PNG cùng input, seed, thời điểm.
- `preset:tile shift` · **BLOCKED_REFERENCE** · Không xác nhận đủ keyframe, thời lượng, easing, exact UV và stretch. Cần panel Tile shift và PNG cùng input, seed, thời điểm.
- `preset:contour lines` · **BLOCKED_REFERENCE** · Chưa biết giá trị/timestamp keyframe, thứ tự/nhân bản Gaussian blur, asset vân, easing hoặc nhịp Frame Drop. Cần panel Contour lines và PNG cùng input, seed, thời điểm.
- `preset:jpeg compression` · **BLOCKED_REFERENCE** · Chưa biết Compression, block size, preset quantization cụ thể; thông số effect chung không chứng minh giá trị của preset. Nguồn xác nhận đơn lớp https://effect.app/effects/damaged-jpeg. Cần panel JPEG compression và PNG cùng input, seed, thời điểm.
- `preset:old editorial` · **BLOCKED_REFERENCE** · Chưa biết Amount/curve và mô hình hạt trong build đang chạy sau cập nhật Film Grain; đối chiếu https://effect.app/changelog. Cần panel Old editorial và PNG cùng input, seed, thời điểm.
- `preset:hrungy light glow` · **BLOCKED_REFERENCE** · Chưa biết palette/pattern, Curve, ngưỡng Star Glow, số tia, scale Paper Scan, tài nguyên và keyframes. Cần panel hrungy light glow và PNG cùng input, seed, thời điểm.
- `preset:scribble frames` · **BLOCKED_REFERENCE** · Chưa biết loại asset scribble, mức dịch, fit, opacity/scale từng mốc, FPS hold và thứ tự đầy đủ. Cần panel Scribble frames và PNG cùng input, seed, thời điểm.
- `preset:cute fungus` · **BLOCKED_REFERENCE** · Chưa biết chính xác bao nhiêu Curves, giá trị từng kênh, cách invert, vị trí Bloom/Levels, mask, animation. Cần panel CUTE FUNGUS và PNG cùng input, seed, thời điểm.
- `preset:bvel wave` · **BLOCKED_REFERENCE** · Không thấy màu/stop/timestamp, interpolation, số plate, Bevel profile, asset texture, order từng lớp. Cần panel BVEL WAVE và PNG cùng input, seed, thời điểm.
- `preset:messy desktop` · **BLOCKED_REFERENCE** · Chưa biết file sprite/look quyền tái sử dụng, độ phủ mỗi mốc, bóng, inverse order, seed, shader truyền tín hiệu. Cần panel Messy Desktop và PNG cùng input, seed, thời điểm.
- `preset:dot matrix` · **BLOCKED_REFERENCE** · Chưa biết kích thước chấm/asset, opacity, scale, blend, Paper Scan params và thứ tự tuyệt đối. Cần panel Dot matrix và PNG cùng input, seed, thời điểm.
- `preset:tranquil` · **BLOCKED_REFERENCE** · Chưa biết điểm Curves, blend mode, tonal blend curve chính xác và texture asset. Cần panel Tranquil và PNG cùng input, seed, thời điểm.
- `preset:glitch blur` · **BLOCKED_REFERENCE** · Chưa biết hai góc bằng bao nhiêu, strength, thresholds, seed, thời gian hay exact layer order. Cần panel Glitch blur và PNG cùng input, seed, thời điểm.
- `preset:blue steel` · **BLOCKED_REFERENCE** · Chưa biết pattern/palette, blur kernel, đường Curves, công thức hạt hay giá trị grade/settings mặc định. Cần panel Blue steel và PNG cùng input, seed, thời điểm.
- `preset:bad signal` · **BLOCKED_REFERENCE** · Chưa biết tham số nào có keyframe, thời lượng/giá trị/easing, gamma hoặc sharpen settings. Cần panel Bad signal và PNG cùng input, seed, thời điểm.
- `preset:glass panes` · **BLOCKED_REFERENCE** · Không biết repetition, hướng, speed, refraction, blur hoặc grain, keyframe và thứ tự thật. Cần panel Glass panes và PNG cùng input, seed, thời điểm.
- `preset:slow shutter` · **BLOCKED_REFERENCE** · Thiếu sơ đồ layer, profile VHS/grain, giá trị, mask/blend và keyframe. Cần panel Slow Shutter và PNG cùng input, seed, thời điểm.
- `preset:star burst` · **BLOCKED_REFERENCE** · Thiếu thời điểm/giá trị/easing keyframe, blur radius, cường độ và blend/mask. Cần panel Star burst và PNG cùng input, seed, thời điểm.
- `preset:ps1` · **BLOCKED_REFERENCE** · Không thấy LED nào động, scale gốc, timeline/easing, palette hoặc mask/blend. Cần panel PS1 và PNG cùng input, seed, thời điểm.
- `preset:wet paper` · **BLOCKED_REFERENCE** · Thiếu map/asset texture, danh sách tone/sharpen chính xác, số layer, giá trị và mask/blend. Cần panel Wet paper và PNG cùng input, seed, thời điểm.
- `preset:grunge dither` · **BLOCKED_REFERENCE** · Thiếu blur loại nào, texture nguồn, mặc định và mask/blend. Cần panel Grunge dither và PNG cùng input, seed, thời điểm.
- `preset:mixed media` · **BLOCKED_REFERENCE** · Thiếu profile film, layout số cột/hàng, thời điểm/giá trị/easing và cấu hình texture. Cần panel Mixed media và PNG cùng input, seed, thời điểm.
- `preset:motion freeze` · **BLOCKED_REFERENCE** · Thiếu giá trị số, nhịp theo timeline và seed/mask/blend. Cần panel Motion freeze và PNG cùng input, seed, thời điểm.
- `preset:1d` · **BLOCKED_REFERENCE** · Thiếu input center, scale, góc, cách xử lý mép và blend/opacity cụ thể. Cần panel 1D và PNG cùng input, seed, thời điểm.
- `preset:light streaks` · **BLOCKED_REFERENCE** · Thiếu điểm Curves, góc blur/strength/opacity chính xác và giá trị threshold, dimming, shake, grade, keyframe/mask. Cần panel Light streaks và PNG cùng input, seed, thời điểm.
- `preset:sepia` · **BLOCKED_REFERENCE** · Để biết họ dùng Matrix, Duotone, Curves hay cấu hình khác cần đọc graph của preset trong editor có quyền. Cần panel Sepia và PNG cùng input, seed, thời điểm.
- `preset:icy tones` · **BLOCKED_REFERENCE** · Thiếu giá trị 5 vùng, điểm chia/falloff, tint/saturation/exposure và mask. Cần panel Icy tones và PNG cùng input, seed, thời điểm.
- `preset:broken glass` · **BLOCKED_REFERENCE** · Thiếu map gốc/độ lặp/hướng, thứ tự, blend/mask/opacity và giá trị. Cần panel Broken glass và PNG cùng input, seed, thời điểm.
- `preset:red lights` · **BLOCKED_REFERENCE** · Thiếu swatch, gamma mặc định, thứ tự Noise/Film Grain/Classic Film, profile, tốc độ và mask/blend. Cần panel Red lights và PNG cùng input, seed, thời điểm.
- `preset:luma pulse` · **BLOCKED_REFERENCE** · Thiếu số stop/vị trí/màu, các mốc shift, easing, blur/noise mặc định và mask/blend. Cần panel Luma pulse và PNG cùng input, seed, thời điểm.
- `preset:motion blur shake` · **BLOCKED_REFERENCE** · Thiếu danh sách thời gian, góc, strength và easing theo từng keyframe. Cần panel Motion blur shake và PNG cùng input, seed, thời điểm.
- `preset:ghosts` · **BLOCKED_REFERENCE** · Thiếu loại framing, số map, asset, order, mask, các mặc định và keyframe. Cần panel Ghosts và PNG cùng input, seed, thời điểm.
- `preset:nokia 3310` · **BLOCKED_REFERENCE** · Chưa xác minh mã swatch, tên pattern cuối, RGB weights, gamma/pixel step chính xác hoặc keyframe. Cần panel Nokia 3310 và PNG cùng input, seed, thời điểm.
- `preset:kodak gold 200` · **BLOCKED_REFERENCE** · Thiếu LUT/hash, texture, giá trị, blend/mask và thứ tự. Cần panel Kodak Gold 200 và PNG cùng input, seed, thời điểm.
- `preset:tonal compression` · **BLOCKED_REFERENCE** · Thiếu control points/interpolation cụ thể và opacity/blend. Cần panel Tonal compression và PNG cùng input, seed, thời điểm.
- `preset:thermal camera` · **BLOCKED_REFERENCE** · Thiếu thứ tự và số layer, palette LUT, các giá trị, mask và keyframe. Cần panel Thermal camera và PNG cùng input, seed, thời điểm.
- `preset:angelic` · **BLOCKED_REFERENCE** · Thiếu Levels endpoints, blur strength/opacity/blend, curve points, mask và keyframe. Cần panel Angelic và PNG cùng input, seed, thời điểm.
- `preset:radiant` · **BLOCKED_REFERENCE** · Thiếu giá trị màu/curve/bokeh, mask/blend, mặc định và keyframe. Cần panel Radiant và PNG cùng input, seed, thời điểm.
- `preset:broken halftone` · **BLOCKED_REFERENCE** · Thiếu gradient stop cụ thể, loại blur, khoảng cách lưới/góc, thứ tự đầy đủ. Cần panel Broken halftone và PNG cùng input, seed, thời điểm.
- `preset:screen dof` · **BLOCKED_REFERENCE** · Thiếu LED scale/tỉ lệ, tọa độ góc, thông số blur/curves, mask và thứ tự chính xác. Cần panel Screen DOF và PNG cùng input, seed, thời điểm.
- `preset:face spin` · **BLOCKED_REFERENCE** · Thiếu số lớp lặp, timing/easing, cấu hình tracker và giá trị slider. Cần panel Face spin và PNG cùng input, seed, thời điểm.
- `preset:bronze vessel` · **BLOCKED_REFERENCE** · Thiếu tên texture, vị trí vùng nét, loại blend, opacity, palette và thứ tự. Cần panel Bronze Vessel và PNG cùng input, seed, thời điểm.
- `preset:interlacing` · **BLOCKED_REFERENCE** · Không công bố map gốc/asset quyền sử dụng, chiều sampling, giá trị tham số hoặc nhân sharpen. Cần panel Interlacing và PNG cùng input, seed, thời điểm.
- `preset:strobe` · **BLOCKED_REFERENCE** · Không công bố input black/white nào được keyframe, nhịp, thời gian, easing, giá trị. Cần panel Strobe và PNG cùng input, seed, thời điểm.
- `preset:crumpled paper` · **BLOCKED_REFERENCE** · Thiếu asset, fit/map blur, scale, blend/opacity cụ thể. Cần panel Crumpled paper và PNG cùng input, seed, thời điểm.
- `preset:folded paper` · **BLOCKED_REFERENCE** · Thiếu map/overlay asset, số liệu và thứ tự hai lớp đầu. Cần panel Folded paper và PNG cùng input, seed, thời điểm.
- `preset:tracing paper` · **BLOCKED_REFERENCE** · Thiếu map blur/texture và blend/alpha; không khẳng định toàn bộ thứ tự. Cần panel Tracing paper và PNG cùng input, seed, thời điểm.
- `preset:tv` · **BLOCKED_REFERENCE** · Chưa biết noise/lưới pixel là layer riêng hay control, và NTSC/VHS trong graph thật không được xác nhận dứt khoát. Cần panel TV và PNG cùng input, seed, thời điểm.
- `preset:marathon` · **BLOCKED_REFERENCE** · Thiếu tên/khẩu độ blur nền, màu, charset, density, nguồn texture và thứ tự đầy đủ. Cần panel Marathon và PNG cùng input, seed, thời điểm.
- `preset:high-tech low-life` · **BLOCKED_REFERENCE** · Thiếu giá trị các slider, blur map, easing, mode/opacity. Cần panel High-tech low-Life và PNG cùng input, seed, thời điểm.
- `preset:modulation dither` · **BLOCKED_REFERENCE** · Chưa xác minh có Dither node riêng, thứ tự đặt paper/CRT/noise, tham số, loại nguồn giấy. Cần panel Modulation Dither và PNG cùng input, seed, thời điểm.
- `preset:type distreess ii` · **BLOCKED_REFERENCE** · Thiếu bao nhiêu layer lặp, ngưỡng, màu/levels, asset texture, blend, opacity. Cần panel Type Distreess II và PNG cùng input, seed, thời điểm.
- `preset:type distress i` · **BLOCKED_REFERENCE** · Thiếu map cho Texture Blur, overlay asset, threshold, curve, các giá trị gốc. Cần panel Type Distress I và PNG cùng input, seed, thời điểm.
- `preset:soft bleed cracks` · **BLOCKED_REFERENCE** · Thiếu map mask, cách blend mask, thông số Curves/noise và thứ tự. Cần panel Soft bleed cracks và PNG cùng input, seed, thời điểm.
- `preset:msx ascii` · **BLOCKED_REFERENCE** · Thiếu shader blur cụ thể, glyph set, palette, các thông số và thứ tự. Cần panel MSX ASCII và PNG cùng input, seed, thời điểm.
- `preset:emboss dirt` · **BLOCKED_REFERENCE** · Thiếu giá trị, loại blur và thứ tự chính xác từng pass trong prep/finish. Cần panel Emboss dirt và PNG cùng input, seed, thời điểm.
- `preset:rgb hatch` · **BLOCKED_REFERENCE** · Thiếu thứ tự của ba lớp chính, số pass blur, góc/tần số và giá trị màu. Cần panel RGB hatch và PNG cùng input, seed, thời điểm.
- `preset:digital gobelen` · **BLOCKED_REFERENCE** · Thiếu style/palette dither, NTSC setup, bán kính blur, mức exposure và thứ tự giữa các bước. Cần panel Digital Gobelen và PNG cùng input, seed, thời điểm.
- `preset:orb` · **BLOCKED_REFERENCE** · Thiếu số Ripple, vị trí/chế độ smear, tốc độ cụ thể, thứ tự và keyframes (có thể là speed chứ không phải keyframe). Cần panel ORB và PNG cùng input, seed, thời điểm.
- `preset:grunge` · **BLOCKED_REFERENCE** · Thiếu thứ tự, số layer noise, lựa chọn dither pattern, giá trị pha hồng; không xác nhận Threshold node riêng. Cần panel Grunge và PNG cùng input, seed, thời điểm.
- `preset:static grain` · **BLOCKED_REFERENCE** · Thiếu số lần sharpen/thuật toán framing, giá trị gamma/màu, mode, chi tiết ordering trung gian. Cần panel Static grain và PNG cùng input, seed, thời điểm.
- `preset:pinkish off-white` · **BLOCKED_REFERENCE** · Thiếu giá trị RGB weights và màu/gamma chính xác; chỉ có trong footer, không tính vào 141 Explore. Cần panel Pinkish Off-White và PNG cùng input, seed, thời điểm.


