// Bindings shared by keyboard dispatch, menus, hints and the printable index.
export const commands = [
  ["export", "Export PNG / JPEG", "Mod+S", "Editor"],
  [
    "save",
    "Save project · current image and scans only",
    "Mod+Shift+S",
    "Editor",
  ],
  ["undo", "Undo", "Mod+Z", "Editor"],
  ["redo", "Redo", "Mod+Shift+Z", "Editor"],
  ["paste", "Paste image", "Mod+V", "Canvas"],
  ["compare", "Hold to compare · Raster", "Space", "Canvas"],
  ["plus", "Zoom in", "Mod++", "Canvas"],
  ["minus", "Zoom out", "Mod+-", "Canvas"],
  ["one", "Actual pixels", "Mod+0", "Canvas"],
  ["fit", "Fit to window", "Shift+1", "Canvas"],
  ["eye", "Show / hide", "H", "Layer"],
  ["duplicate", "Duplicate", "Mod+D", "Layer"],
  ["remove", "Delete", "Delete", "Layer"],
  ["lower", "Move down", "Mod+[", "Layer"],
  ["raise", "Move up", "Mod+]", "Layer"],
  ["bottom", "Move to bottom", "Mod+Shift+[", "Layer"],
  ["top", "Move to top", "Mod+Shift+]", "Layer"],
  ["select", "Focus / select", "Tab → Enter", "Layers"],
  ["escape", "Dismiss / return focus", "Esc", "Menu"],
  ["applycrop", "Apply crop", "Enter", "Crop"],
  ["cancelcrop", "Cancel crop", "Esc", "Crop"],
  ["ratioLock", "Lock ratio", "Shift + drag", "Crop"],
  ["centerLock", "Resize from center", "Alt + drag", "Crop"],
  ["stop", "Stop after current image", "Esc", "Batch"],
  ["help", "Help · Phím tắt · Raster", "?", "Editor"],
].map(([id, label, key, scope]) => ({ id, label, key, scope }));
export function shortcut(c, mac) {
  return mac
    ? c.key
        .replace("Mod+", "⌘")
        .replace("Shift+", "⇧")
        .replace("Alt", "⌥")
        .replace("Delete", "⌫")
    : c.key.replace("Mod", "Ctrl");
}
export function binding(e) {
  if (e.altKey || e.isComposing || e.keyCode === 229 || e.defaultPrevented)
    return;
  let mod = e.metaKey || e.ctrlKey,
    key = e.key;
  if (!mod && key === "?") return commands.find((c) => c.id === "help");
  if (e.code === "BracketLeft" || key === "{") key = "[";
  if (e.code === "BracketRight" || key === "}") key = "]";
  if (e.code === "Digit1") key = "1";
  if (key === "=" || key === "+") key = "+";
  if (key === "Backspace") key = "Delete";
  if (e.code === "Space") key = "Space";
  if (key.length === 1) key = key.toUpperCase();
  let chord =
    (mod ? "Mod+" : "") + (e.shiftKey && key !== "+" ? "Shift+" : "") + key;
  return commands.find((c) => c.key === chord);
}
