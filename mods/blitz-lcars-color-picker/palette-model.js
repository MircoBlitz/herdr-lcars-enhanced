// Identical local copies: mod sandbox permits imports only within its own directory.
export const PALETTES_KEY = "blitz-lcars.palettes-v1";
export const SLOTS_KEY = "blitz-lcars.palette-slots-v1";
export const LEGACY_KEY = "blitz-lcars.element-colors";
export const TYPES = ["machine", "group", "space"];
export const DEFAULTS = {
  machine: { foreground: "#FFFFFF", names: ["Vermilion","Royal Blue","Emerald","Purple","Ochre","Petrol Blue","Ruby","Olive","Indigo","Copper","Graphite","Blackberry"], backgrounds: ["#B63C00","#254AA5","#176B49","#81339F","#886000","#006A82","#A51E3A","#596B14","#49388F","#8F4930","#495567","#8C325F"] },
  group: { foreground: "#FFFFFF", names: ["Tangerine","Carmine","Coral","Moss Green","Raspberry","Amber","Terracotta","Aubergine","Orchid","Pistachio","Rose Gold","Copper Gold"], backgrounds: ["#FF8A35","#B62E4B","#F76D61","#52752D","#F075A9","#DFA52B","#CD8058","#704279","#D98AD9","#97BD67","#D99F95","#BE954D"] },
  space: { foreground: "#151722", names: ["Cyan","Cornflower","Mint","Amethyst","Chartreuse","Fuchsia","Ice Blue","Turquoise","Lilac","Silver","Pink","Jade"], backgrounds: ["#22D3EE","#78A6FF","#55DFA5","#AE8CFA","#BAE34C","#E478E8","#ACDDF5","#36BDB5","#CFB5FA","#A7B3C5","#F47FBE","#7ACB80"] },
};
export const record = value => value && typeof value === "object" && !Array.isArray(value) ? value : {};
export const hex = value => typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value.trim()) ? value.trim().toUpperCase() : null;
export function legacyHex(value) {
  if (typeof value !== "string") return null;
  const raw = value.trim().replace(/^#/, "");
  return hex("#" + (/^[0-9a-f]{3}$/i.test(raw) ? raw.split("").map(c => c + c).join("") : raw));
}
export function elementKey(type, identity) {
  if (!["machine","group","space","agent","tab","pane"].includes(type)) return null;
  if (type === "machine" && identity === null) return JSON.stringify([type, null]);
  return typeof identity === "string" && identity.length ? JSON.stringify([type, identity]) : null;
}
export function paletteType(key) {
  try {
    const [type, identity] = JSON.parse(key);
    return TYPES.includes(type) && elementKey(type, identity) === key ? type : null;
  } catch { return null; }
}
export function defaultSlot(key) {
  let hash = 0;
  for (const char of key ?? "") hash = (Math.imul(hash, 31) + char.charCodeAt(0)) >>> 0;
  hash = Math.imul(hash ^ (hash >>> 16), 2246822507) >>> 0;
  hash = Math.imul(hash ^ (hash >>> 13), 3266489909) >>> 0;
  return ((hash ^ (hash >>> 16)) >>> 0) % 12;
}
export function palette(value, type) {
  const defaults = DEFAULTS[type];
  if (!defaults) return null;
  const saved = record(record(value)[type]);
  return { names: defaults.names, foreground: hex(saved.foreground) ?? defaults.foreground,
    backgrounds: defaults.backgrounds.map((color, i) => hex(saved.backgrounds?.[i]) ?? color) };
}
export function selectedSlot(refs, key) {
  const value = record(refs)[key];
  return Number.isInteger(value) && value >= 0 && value < 12 ? value : null;
}
export function readable(background) {
  const rgb = [1,3,5].map(i => parseInt(background.slice(i,i+2),16) / 255);
  const c = rgb.map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 1.05 / (0.2126*c[0] + 0.7152*c[1] + 0.0722*c[2] + 0.05) >= 4.5 ? "#FFFFFF" : "#151722";
}
export function elementStyle(palettes, refs, legacy, type, identity, fallback) {
  const key = elementKey(type, identity);
  const saved = legacyHex(record(legacy)[key]);
  const slot = selectedSlot(refs, key);
  if (!TYPES.includes(type)) {
    const background = saved ?? fallback;
    return { background, foreground: readable(background), custom: !!saved };
  }
  if (slot === null && saved) return { background: saved, foreground: readable(saved), custom: true };
  const colors = palette(palettes, type);
  const index = slot ?? defaultSlot(key);
  return { background: colors.backgrounds[index], foreground: colors.foreground, slot: index, custom: false };
}
// Preserve unknown entries/fields. Refuse replacing an unreadable top-level value.
export function updateSlot(value, key, slot) {
  if (!paletteType(key) || !Number.isInteger(slot) || slot < 0 || slot > 11) return null;
  if (value != null && (typeof value !== "object" || Array.isArray(value))) return null;
  return { ...record(value), [key]: slot };
}
