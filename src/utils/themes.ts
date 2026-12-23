export interface TableTheme {
  id: string;
  name: string;
  swatch: string;
  felt: string;
  feltLight: string;
  feltDeep: string;
  bezel: string;
  bar: string;
  cost: number;
}

export interface BoardStyle {
  id: string;
  name: string;
  description: string;
  bezelBg: string;
  bezelRing: string;
  tileBg: string;
  tileBorder: string;
  cornerBg: string;
  cornerStar: string;
  isDarkTile: boolean;
  cost: number;
}

export interface CardBackTheme {
  id: string;
  name: string;
  bgClass: string;
  borderClass: string;
  accentHex: string;
  cost: number;
}

/** 11 Premium Table Felt Themes */
export const TABLE_THEMES: TableTheme[] = [
  {
    id: "emerald",
    name: "Forest Felt",
    swatch: "#123D30",
    felt: "#123D30",
    feltLight: "#184F3E",
    feltDeep: "#0B261E",
    bezel: "#0C2920",
    bar: "#092119",
    cost: 0,
  },
  {
    id: "navy",
    name: "Midnight Navy",
    swatch: "#17324D",
    felt: "#17324D",
    feltLight: "#1E4266",
    feltDeep: "#0E1F30",
    bezel: "#102438",
    bar: "#0C1B2A",
    cost: 2500,
  },
  {
    id: "violet",
    name: "Royal Plum",
    swatch: "#2E1C4A",
    felt: "#2E1C4A",
    feltLight: "#3B255E",
    feltDeep: "#1B102E",
    bezel: "#211438",
    bar: "#170E28",
    cost: 4000,
  },
  {
    id: "olive",
    name: "Sage Club",
    swatch: "#2C4234",
    felt: "#2C4234",
    feltLight: "#385442",
    feltDeep: "#1C2A21",
    bezel: "#203026",
    bar: "#17221B",
    cost: 5500,
  },
  {
    id: "crimson",
    name: "Burgundy Baize",
    swatch: "#4A1A24",
    felt: "#4A1A24",
    feltLight: "#5E222E",
    feltDeep: "#2D0F16",
    bezel: "#33121A",
    bar: "#260D13",
    cost: 7500,
  },
  {
    id: "teal",
    name: "Aegean Teal",
    swatch: "#0F454C",
    felt: "#0F454C",
    feltLight: "#165962",
    feltDeep: "#092B30",
    bezel: "#0B3338",
    bar: "#082529",
    cost: 9000,
  },
  {
    id: "carbon",
    name: "Charcoal Slate",
    swatch: "#22292D",
    felt: "#22292D",
    feltLight: "#2C353A",
    feltDeep: "#14191B",
    bezel: "#171C1F",
    bar: "#111517",
    cost: 10500,
  },
  {
    id: "espresso",
    name: "Espresso Lounge",
    swatch: "#35241B",
    felt: "#35241B",
    feltLight: "#473125",
    feltDeep: "#211610",
    bezel: "#271A13",
    bar: "#1C130E",
    cost: 11500,
  },
  {
    id: "ocean",
    name: "Deep Sapphire",
    swatch: "#132956",
    felt: "#132956",
    feltLight: "#1B3A75",
    feltDeep: "#0B1936",
    bezel: "#0E1F42",
    bar: "#09152E",
    cost: 12500,
  },
  {
    id: "rosewood",
    name: "Velvet Rosewood",
    swatch: "#4A2229",
    felt: "#4A2229",
    feltLight: "#612D36",
    feltDeep: "#2E1519",
    bezel: "#36191E",
    bar: "#261115",
    cost: 14000,
  },
  {
    id: "obsidian_felt",
    name: "Black Diamond",
    swatch: "#14171A",
    felt: "#14171A",
    feltLight: "#1E2328",
    feltDeep: "#0B0D0F",
    bezel: "#0E1012",
    bar: "#090A0C",
    cost: 15000,
  },
];

/** 11 Premium Board Styles */
export const BOARD_STYLES: BoardStyle[] = [
  {
    id: "classic",
    name: "Classic White",
    description: "Crisp white tiles on a recessed felt bezel",
    bezelBg: "var(--table-bezel)",
    bezelRing: "rgba(255, 255, 255, 0.12)",
    tileBg: "#FFFFFF",
    tileBorder: "rgba(0, 0, 0, 0.1)",
    cornerBg: "#FCFBF7",
    cornerStar: "#C9A23F",
    isDarkTile: false,
    cost: 0,
  },
  {
    id: "ivory",
    name: "Vintage Ivory",
    description: "Warm parchment cards with espresso trim",
    bezelBg: "#332319",
    bezelRing: "rgba(218, 179, 120, 0.35)",
    tileBg: "#F6EFE0",
    tileBorder: "rgba(92, 64, 40, 0.2)",
    cornerBg: "#EFE4CC",
    cornerStar: "#9E6E28",
    isDarkTile: false,
    cost: 2500,
  },
  {
    id: "parchment",
    name: "Linen Cream",
    description: "Soft woven cream tiles with muted cedar frame",
    bezelBg: "#4A3B2E",
    bezelRing: "rgba(240, 224, 198, 0.3)",
    tileBg: "#F9F5EC",
    tileBorder: "rgba(74, 59, 46, 0.16)",
    cornerBg: "#EFE8DA",
    cornerStar: "#B28430",
    isDarkTile: false,
    cost: 4000,
  },
  {
    id: "walnut",
    name: "Walnut Club",
    description: "Mahogany wood rail with brass hairline",
    bezelBg: "#3E2018",
    bezelRing: "rgba(229, 190, 92, 0.55)",
    tileBg: "#FCF9F2",
    tileBorder: "rgba(62, 32, 24, 0.18)",
    cornerBg: "#F4EBD6",
    cornerStar: "#B88B28",
    isDarkTile: false,
    cost: 6000,
  },
  {
    id: "sage_board",
    name: "Botanical Sage",
    description: "Mist-green porcelain tiles with pine rail",
    bezelBg: "#1F362B",
    bezelRing: "rgba(182, 214, 195, 0.35)",
    tileBg: "#EFF5F1",
    tileBorder: "rgba(31, 54, 43, 0.16)",
    cornerBg: "#E1ECE5",
    cornerStar: "#B99238",
    isDarkTile: false,
    cost: 7500,
  },
  {
    id: "copper",
    name: "Copper Study",
    description: "Warm alabaster tiles framed in burnished copper",
    bezelBg: "#4B281B",
    bezelRing: "rgba(226, 152, 112, 0.48)",
    tileBg: "#FBF6F1",
    tileBorder: "rgba(75, 40, 27, 0.18)",
    cornerBg: "#F2E5DA",
    cornerStar: "#C47D44",
    isDarkTile: false,
    cost: 9000,
  },
  {
    id: "obsidian",
    name: "Obsidian Gold",
    description: "Matte dark tiles with high-contrast gold trim",
    bezelBg: "#0E1113",
    bezelRing: "rgba(229, 190, 92, 0.48)",
    tileBg: "#1D2226",
    tileBorder: "rgba(255, 255, 255, 0.08)",
    cornerBg: "#252B30",
    cornerStar: "#E5BE5C",
    isDarkTile: true,
    cost: 10500,
  },
  {
    id: "rose_marble",
    name: "Blush Quartz",
    description: "Soft rose-pearl tiles with bronze hairline",
    bezelBg: "#3C2528",
    bezelRing: "rgba(232, 190, 186, 0.4)",
    tileBg: "#FAF1F0",
    tileBorder: "rgba(60, 37, 40, 0.14)",
    cornerBg: "#F2E2E0",
    cornerStar: "#C28A5B",
    isDarkTile: false,
    cost: 11500,
  },
  {
    id: "midnight_tile",
    name: "Midnight Brass",
    description: "Deep navy slate tiles with crisp brass border",
    bezelBg: "#0B1624",
    bezelRing: "rgba(229, 190, 92, 0.52)",
    tileBg: "#16263A",
    tileBorder: "rgba(255, 255, 255, 0.1)",
    cornerBg: "#1E314A",
    cornerStar: "#E5BE5C",
    isDarkTile: true,
    cost: 12500,
  },
  {
    id: "marble",
    name: "Royal Marble",
    description: "Cool alabaster tiles with silver-blue rail",
    bezelBg: "#26333B",
    bezelRing: "rgba(210, 224, 232, 0.4)",
    tileBg: "#EDF1F4",
    tileBorder: "rgba(38, 51, 59, 0.16)",
    cornerBg: "#E1E7EC",
    cornerStar: "#C7A145",
    isDarkTile: false,
    cost: 14000,
  },
  {
    id: "imperial",
    name: "Imperial Jade",
    description: "Smoky jade dark tiles with brushed gold rail",
    bezelBg: "#0A231B",
    bezelRing: "rgba(229, 190, 92, 0.6)",
    tileBg: "#15382C",
    tileBorder: "rgba(255, 255, 255, 0.1)",
    cornerBg: "#1C4738",
    cornerStar: "#E5BE5C",
    isDarkTile: true,
    cost: 15000,
  },
];

/** 11 Premium Card Back Themes */
export const CARD_BACK_THEMES: CardBackTheme[] = [
  {
    id: "blue",
    name: "Classic Navy",
    bgClass: "bg-[#1D4373]",
    borderClass: "border-[#9EC1E6]/40",
    accentHex: "#D8E7F5",
    cost: 0,
  },
  {
    id: "green",
    name: "Emerald Crest",
    bgClass: "bg-[#145943]",
    borderClass: "border-[#E5BE5C]/50",
    accentHex: "#E5BE5C",
    cost: 2000,
  },
  {
    id: "slate",
    name: "Graphite Lattice",
    bgClass: "bg-[#323A40]",
    borderClass: "border-[#C2CBD1]/40",
    accentHex: "#E5EBEF",
    cost: 3500,
  },
  {
    id: "ruby",
    name: "Ruby Red",
    bgClass: "bg-[#8F242B]",
    borderClass: "border-[#F1C7C9]/45",
    accentHex: "#F7D9D9",
    cost: 5000,
  },
  {
    id: "teal_back",
    name: "Peacock Teal",
    bgClass: "bg-[#10535E]",
    borderClass: "border-[#9FD6DE]/45",
    accentHex: "#D5F2F6",
    cost: 6500,
  },
  {
    id: "plum",
    name: "Amethyst Velvet",
    bgClass: "bg-[#4B2763]",
    borderClass: "border-[#D8C1E8]/45",
    accentHex: "#EEE1F6",
    cost: 8000,
  },
  {
    id: "copper_back",
    name: "Burnished Copper",
    bgClass: "bg-[#7A3E24]",
    borderClass: "border-[#F0C4A8]/50",
    accentHex: "#FAE4D7",
    cost: 10000,
  },
  {
    id: "indigo",
    name: "Indigo Star",
    bgClass: "bg-[#242F6B]",
    borderClass: "border-[#BAC4F5]/45",
    accentHex: "#E6EAFC",
    cost: 11500,
  },
  {
    id: "rose",
    name: "Crimson Silk",
    bgClass: "bg-[#6E2133]",
    borderClass: "border-[#F0C0CC]/45",
    accentHex: "#FADCE4",
    cost: 12500,
  },
  {
    id: "gold",
    name: "Brass Royale",
    bgClass: "bg-[#8A6A21]",
    borderClass: "border-[#F3DDA0]/55",
    accentHex: "#FAF0D1",
    cost: 14000,
  },
  {
    id: "obsidian_back",
    name: "Noir Gold",
    bgClass: "bg-[#171A1D]",
    borderClass: "border-[#E5BE5C]/60",
    accentHex: "#E5BE5C",
    cost: 15000,
  },
];

export function getTableTheme(id?: string): TableTheme {
  return TABLE_THEMES.find((t) => t.id === id) || TABLE_THEMES[0];
}

export function getBoardStyle(id?: string): BoardStyle {
  return BOARD_STYLES.find((s) => s.id === id) || BOARD_STYLES[0];
}

export function getCardBackTheme(id?: string): CardBackTheme {
  return CARD_BACK_THEMES.find((t) => t.id === id) || CARD_BACK_THEMES[0];
}

export function applyTableThemeToDOM(theme: TableTheme) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.style.setProperty("--table-felt", theme.felt);
  root.style.setProperty("--table-felt-light", theme.feltLight);
  root.style.setProperty("--table-felt-deep", theme.feltDeep);
  root.style.setProperty("--table-bezel", theme.bezel);
  root.style.setProperty("--table-bar", theme.bar);
}

export const CHIP_META = {
  blue: {
    label: "Blue",
    hex: "#1D5FD6",
    ring: "#13429B",
    light: "#4B86EC",
  },
  green: {
    label: "Green",
    hex: "#14965A",
    ring: "#0E6B40",
    light: "#2FC07B",
  },
  red: {
    label: "Red",
    hex: "#D63838",
    ring: "#9E2222",
    light: "#ED6161",
  },
} as const;
