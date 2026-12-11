/** Card design templates; a custom colour or uploaded background overrides the template. */
export const CARD_TEMPLATES: { id: string; name: string; bg: string }[] = [
  { id: "indigo", name: "Indigo", bg: "linear-gradient(135deg,#3b2f9e,#6d5ce8)" },
  { id: "midnight", name: "Midnight", bg: "linear-gradient(135deg,#0f1020,#2b2d55)" },
  { id: "lime", name: "Lime", bg: "linear-gradient(135deg,#3f6212,#a3e635)" },
  { id: "sunset", name: "Sunset", bg: "linear-gradient(135deg,#c2410c,#f472b6)" },
  { id: "ocean", name: "Ocean", bg: "linear-gradient(135deg,#0e7490,#38bdf8)" },
  { id: "gold", name: "Gold", bg: "linear-gradient(135deg,#78350f,#eab308)" },
  { id: "rose", name: "Rose", bg: "linear-gradient(135deg,#9f1239,#fb7185)" },
  { id: "carbon", name: "Carbon", bg: "linear-gradient(135deg,#1f2937,#6b7280)" },
];

export type CardDesign = { template?: string | null; color?: string | null; bg_image?: string | null };

/** Background for a card: uploaded image first, then custom colour, then template. */
export function cardBackground(d: CardDesign): string {
  if (d.bg_image) return `center / cover no-repeat url("${d.bg_image}")`;
  if (d.color) return d.color;
  return (CARD_TEMPLATES.find((t) => t.id === d.template) ?? CARD_TEMPLATES[0]!).bg;
}
