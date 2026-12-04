import { elementKey } from "./palette-model.js";
export { elementKey, LEGACY_KEY as COLOR_MAP_KEY } from "./palette-model.js";

export function validKey(key) {
  if (typeof key !== "string") return false;
  try {
    const value = JSON.parse(key);
    return Array.isArray(value) && value.length === 2 && elementKey(...value) === key;
  } catch { return false; }
}
export function normalizeHex(value) {
  if (typeof value !== "string") return null;
  const hex = value.trim().replace(/^#/, "");
  if (/^[0-9a-f]{3}$/i.test(hex)) return `#${hex.split("").map(c => c + c).join("").toLowerCase()}`;
  return /^[0-9a-f]{6}$/i.test(hex) ? `#${hex.toLowerCase()}` : null;
}
export function colorMap(value) {
  return value && typeof value === "object" && !Array.isArray(value) ? value : {};
}
export function resolveColor(map, key, fallback) {
  return validKey(key) ? normalizeHex(colorMap(map)[key]) ?? fallback : fallback;
}
// Pure map update: null removes only this override; invalid input returns unchanged map.
export function updateColor(map, key, color) {
  const current = colorMap(map);
  if (!validKey(key) || (color !== null && !normalizeHex(color))) return current;
  const next = { ...current };
  if (color === null) delete next[key]; else next[key] = normalizeHex(color);
  return next;
}
export function hexToRgb(hex) {
  const color = normalizeHex(hex);
  return color ? [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16)) : null;
}
export function rgbToHex(values) {
  if (!Array.isArray(values) || values.length !== 3 || !values.every(v => Number.isFinite(v) && v >= 0 && v <= 255)) return null;
  return `#${values.map(v => Math.round(v).toString(16).padStart(2, "0")).join("")}`;
}
