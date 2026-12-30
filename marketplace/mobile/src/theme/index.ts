import type { TextStyle, ViewStyle } from "react-native";

/** Tokens visuais do app. Espelham o bloco @theme de marketplace/src/app/globals.css. */
export const colors = {
  brand50: "#eef4ff",
  brand100: "#dce8fe",
  brand200: "#c0d5fd",
  brand500: "#3b76f6",
  brand600: "#2563eb",
  brand700: "#1d4fd0",
  brand900: "#172e6b",
  canvas: "#f3f6fb",
  white: "#ffffff",
  ink: "#111a2e",
  muted: "#5a6579",
  placeholder: "#64748b",
  line: "#e4e9f2",
  star: "#f5a524",
  success: "#15803d",
  successSoft: "#e8f6ed",
  warning: "#92580a",
  warningSoft: "#fdf3e1",
  danger: "#c62828",
  dangerSoft: "#fdecec",
  mapBackground: "#e9eef5",
  overlay: "rgba(17, 26, 46, 0.5)",
};

export const fonts = {
  regular: "PlusJakartaSans_400Regular",
  medium: "PlusJakartaSans_500Medium",
  semibold: "PlusJakartaSans_600SemiBold",
  bold: "PlusJakartaSans_700Bold",
  extrabold: "PlusJakartaSans_800ExtraBold",
};
export type FontWeight = keyof typeof fonts;

export const shadows = {
  card: "0px 1px 2px rgba(17, 26, 46, 0.04), 0px 6px 20px -8px rgba(17, 26, 46, 0.12)",
  float: "0px 4px 10px rgba(17, 26, 46, 0.06), 0px 16px 40px -12px rgba(17, 26, 46, 0.25)",
  brand: "0px 8px 18px -8px rgba(37, 99, 235, 0.55)",
};

/** Margem lateral padrão das telas. */
export const GUTTER = 20;

export const card: ViewStyle = { backgroundColor: colors.white, borderRadius: 20, boxShadow: shadows.card };
export const row: ViewStyle = { flexDirection: "row", alignItems: "center" };
export const wrap: ViewStyle = { flexDirection: "row", flexWrap: "wrap" };
export const center: ViewStyle = { alignItems: "center", justifyContent: "center" };
export const divider: ViewStyle = { borderTopWidth: 1, borderTopColor: colors.line };
export const fill: ViewStyle = { position: "absolute", top: 0, right: 0, bottom: 0, left: 0 };

export const font = (weight: FontWeight, size: number, color: string = colors.ink): TextStyle => ({
  fontFamily: fonts[weight],
  fontSize: size,
  color,
});

/** Versão translúcida de uma cor hexadecimal (#rrggbb). */
export const tint = (hex: string) => `${hex}17`;
