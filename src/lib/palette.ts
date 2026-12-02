/**
 * Category colors. This is a colorblind-validated categorical palette:
 * the ORDER matters (adjacent slots stay distinguishable under common color
 * vision deficiencies), so new categories take the next slot in order.
 * Text never wears these colors; they only mark identity next to a label.
 */
export const CATEGORY_COLORS = [
  { hex: "#257de0", name: "Blue" },
  { hex: "#f47230", name: "Orange" },
  { hex: "#00b894", name: "Aqua" },
  { hex: "#f2a600", name: "Amber" },
  { hex: "#ee7fac", name: "Pink" },
  { hex: "#008a17", name: "Green" },
  { hex: "#6a4ce2", name: "Violet" },
  { hex: "#ec4647", name: "Red" },
] as const;

export function nextCategoryColor(usedCount: number): string {
  return CATEGORY_COLORS[usedCount % CATEGORY_COLORS.length].hex;
}
