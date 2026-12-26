// CAP105–121 QA only. Old receipts hash the original key order as well
// as the marker. Keep the saved state independent of fresh factory defaults.
export function historicalEcho(group) {
  const saved = structuredClone(group);
  saved.layers = saved.layers.map((layer) => {
    if (![61, 76].includes(layer.id)) return layer;
    const { operatorVersion, slot, ...rest } = layer;
    return { ...rest, operatorVersion: 2, slot };
  });
  return saved;
}
