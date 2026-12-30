export function cropEditor({ src, rect, modal, dialog, apply }) {
  const $ = (id) => document.getElementById(id),
    W = src.width,
    H = src.height;
  const bound = (v, a, b) => Math.min(b, Math.max(a, v));
  modal(
    "Crop image",
    '<div id="cropview"><canvas id="original"></canvas><div id="bounds">' +
      ["nw", "ne", "se", "sw"]
        .map((key) => '<i data-grip="' + key + '"></i>')
        .join("") +
      '</div></div><div class="row"><select id="ratio" aria-label="Aspect ratio">' +
      [
        "Free",
        "Original",
        "1:1",
        "4:5",
        "5:4",
        "4:3",
        "3:4",
        "3:2",
        "2:3",
        "16:9",
        "9:16",
      ]
        .map((k) => "<option>" + k + "</option>")
        .join("") +
      '</select><button id="swap">Swap W / H</button></div><div id="cropfields">' +
      ["Left", "Top", "Width", "Height"]
        .map(
          (s, i) =>
            "<label>" +
            s +
            ' px<input type="number" id="crop' +
            i +
            '" min="' +
            (i < 2 ? 0 : 1) +
            '"></label>',
        )
        .join("") +
      '</div><p>Drag to move. Resize at a corner. Shift locks the ratio, Alt keeps the center.</p><div class="row"><button id="resetcrop">Reset</button><div class="spacer"></div><button id="cancelcrop">Cancel</button><button class="accent" id="applycrop">Apply</button></div>',
  );
  const view = $("cropview"),
    img = $("original"),
    dims = [W, H, W, H];
  img.width = W;
  img.height = H;
  img.getContext("2d").putImageData(new ImageData(src.data, W, H), 0, 0);
  view.style.width =
    Math.min(440, innerWidth * 0.77, (innerHeight * 0.41 * W) / H) + "px";
  let a = rect.map((v, i) => v * dims[i]),
    ratio = 0;
  function update([x, y, w, h]) {
    w = bound(Math.round(w), 1, W);
    h = bound(Math.round(h), 1, H);
    a = [bound(Math.round(x), 0, W - w), bound(Math.round(y), 0, H - h), w, h];
    a.forEach((n, i) => {
      $("crop" + i).value = n;
      $("bounds").style[["left", "top", "width", "height"][i]] =
        (n * 100) / dims[i] + "%";
    });
  }
  function fit(w, h) {
    let f = Math.min(1, W / w, H / h);
    update([
      a[0] + (a[2] - w * f) / 2,
      a[1] + (a[3] - h * f) / 2,
      w * f,
      h * f,
    ]);
  }
  update(a);
  $("ratio").onchange = () => {
    let [x, y] = $("ratio").value.split(":").map(Number);
    ratio = $("ratio").value === "Original" ? W / H : x / y || 0;
    if (ratio) fit(W, W / ratio);
  };
  $("cropfields").onchange = (e) => {
    let i = +e.target.id.at(-1),
      b = a.slice();
    b[i] = e.target.valueAsNumber || 0;
    if (i >= 2 && ratio) {
      let w = i === 2 ? b[2] : b[3] * ratio;
      let k = Math.max(1, Math.min(w, W, H * ratio));
      b[2] = k;
      b[3] = k / ratio;
    }
    update(b);
  };
  $("swap").onclick = () => {
    ratio = ratio ? 1 / ratio : 0;
    let [x, y] = $("ratio").value.split(":");
    if (ratio) {
      const reverse = y ? y + ":" + x : H + ":" + W;
      if (![...$("ratio").options].some((o) => o.value === reverse))
        $("ratio").add(new Option(reverse, reverse));
      $("ratio").value = reverse;
    }
    fit(a[3], a[2]);
  };
  $("resetcrop").onclick = () => {
    ratio = 0;
    $("ratio").value = "Free";
    update([0, 0, W, H]);
  };
  view.onpointerdown = (e) => {
    let rect = view.getBoundingClientRect(),
      [x, y, w, h] = a,
      grip = e.target.dataset.grip;
    view.setPointerCapture(e.pointerId);
    view.onpointermove = (m) => {
      let dx = ((m.clientX - e.clientX) * W) / rect.width,
        dy = ((m.clientY - e.clientY) * H) / rect.height;
      if (!grip) {
        update([x + dx, y + dy, w, h]);
        return;
      }
      let sx = grip.includes("w") ? -1 : 1,
        sy = grip.includes("n") ? -1 : 1,
        k = m.altKey ? 2 : 1,
        r = ratio || (m.shiftKey ? w / h : 0);
      let nw = Math.max(1, w + dx * sx * k),
        nh = Math.max(1, h + dy * sy * k);
      if (r) {
        if (Math.abs(dx) > Math.abs(dy)) nh = nw / r;
        else nw = nh * r;
      }
      let f = Math.min(1, W / nw, H / nh);
      nw *= f;
      nh *= f;
      update([
        x + (w - nw) * (m.altKey ? 0.5 : sx === 1 ? 0 : 1),
        y + (h - nh) * (m.altKey ? 0.5 : sy === 1 ? 0 : 1),
        nw,
        nh,
      ]);
    };
  };
  view.onlostpointercapture = () => (view.onpointermove = null);
  const close = () => {
    dialog.onkeydown = null;
    dialog.close();
  };
  $("cancelcrop").onclick = close;
  $("applycrop").onclick = () => {
    let v = a.map((q, i) => q / dims[i]);
    if (v.some((q, i) => q !== rect[i])) apply(v);
    close();
  };
  dialog.onkeydown = (e) => {
    if (
      !e.isComposing &&
      e.keyCode !== 229 &&
      !e.repeat &&
      e.key === "Enter" &&
      e.target.tagName !== "BUTTON"
    ) {
      e.preventDefault();
      e.target.blur();
      $("applycrop").click();
    }
  };
  dialog.addEventListener(
    "close",
    () => {
      img.width = img.height = 0;
      if (!dialog.open && dialog.contains(view)) {
        dialog.onkeydown = null;
        dialog.replaceChildren();
      }
    },
    {
      once: true,
    },
  );
  $("ratio").focus();
}
