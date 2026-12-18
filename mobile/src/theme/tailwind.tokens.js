const plugin = require("tailwindcss/plugin");

const colors = {
  transparent: "transparent",
  "background": "rgb(var(--background) / <alpha-value>)",
  "foreground": "rgb(var(--foreground) / <alpha-value>)",
  "card": ({ opacityValue }) =>
    opacityValue === undefined || String(opacityValue).startsWith("var(")
      ? "rgb(var(--card) / var(--card-a))"
      : `rgb(var(--card) / ${opacityValue})`,
  "card-foreground": "rgb(var(--card-foreground) / <alpha-value>)",
  "popover": ({ opacityValue }) =>
    opacityValue === undefined || String(opacityValue).startsWith("var(")
      ? "rgb(var(--popover) / var(--popover-a))"
      : `rgb(var(--popover) / ${opacityValue})`,
  "popover-foreground": "rgb(var(--popover-foreground) / <alpha-value>)",
  "scrim": ({ opacityValue }) =>
    opacityValue === undefined || String(opacityValue).startsWith("var(")
      ? "rgb(var(--scrim) / var(--scrim-a))"
      : `rgb(var(--scrim) / ${opacityValue})`,
  "primary": "rgb(var(--primary) / <alpha-value>)",
  "primary-foreground": "rgb(var(--primary-foreground) / <alpha-value>)",
  "secondary": "rgb(var(--secondary) / <alpha-value>)",
  "secondary-foreground": "rgb(var(--secondary-foreground) / <alpha-value>)",
  "muted": "rgb(var(--muted) / <alpha-value>)",
  "muted-foreground": "rgb(var(--muted-foreground) / <alpha-value>)",
  "accent": "rgb(var(--accent) / <alpha-value>)",
  "accent-foreground": "rgb(var(--accent-foreground) / <alpha-value>)",
  "destructive": "rgb(var(--destructive) / <alpha-value>)",
  "destructive-foreground": "rgb(var(--destructive-foreground) / <alpha-value>)",
  "success": "rgb(var(--success) / <alpha-value>)",
  "success-foreground": "rgb(var(--success-foreground) / <alpha-value>)",
  "success-soft": ({ opacityValue }) =>
    opacityValue === undefined || String(opacityValue).startsWith("var(")
      ? "rgb(var(--success-soft) / var(--success-soft-a))"
      : `rgb(var(--success-soft) / ${opacityValue})`,
  "warning": "rgb(var(--warning) / <alpha-value>)",
  "warning-soft": ({ opacityValue }) =>
    opacityValue === undefined || String(opacityValue).startsWith("var(")
      ? "rgb(var(--warning-soft) / var(--warning-soft-a))"
      : `rgb(var(--warning-soft) / ${opacityValue})`,
  "live": "rgb(var(--live) / <alpha-value>)",
  "live-foreground": "rgb(var(--live-foreground) / <alpha-value>)",
  "sky": "rgb(var(--sky) / <alpha-value>)",
  "sky-soft": ({ opacityValue }) =>
    opacityValue === undefined || String(opacityValue).startsWith("var(")
      ? "rgb(var(--sky-soft) / var(--sky-soft-a))"
      : `rgb(var(--sky-soft) / ${opacityValue})`,
  "border": ({ opacityValue }) =>
    opacityValue === undefined || String(opacityValue).startsWith("var(")
      ? "rgb(var(--border) / var(--border-a))"
      : `rgb(var(--border) / ${opacityValue})`,
  "input": ({ opacityValue }) =>
    opacityValue === undefined || String(opacityValue).startsWith("var(")
      ? "rgb(var(--input) / var(--input-a))"
      : `rgb(var(--input) / ${opacityValue})`,
  "ring": "rgb(var(--ring) / <alpha-value>)",
  "glass-border": ({ opacityValue }) =>
    opacityValue === undefined || String(opacityValue).startsWith("var(")
      ? "rgb(var(--glass-border) / var(--glass-border-a))"
      : `rgb(var(--glass-border) / ${opacityValue})`,
  "surface": ({ opacityValue }) =>
    opacityValue === undefined || String(opacityValue).startsWith("var(")
      ? "rgb(var(--surface) / var(--surface-a))"
      : `rgb(var(--surface) / ${opacityValue})`,
  "map-road": ({ opacityValue }) =>
    opacityValue === undefined || String(opacityValue).startsWith("var(")
      ? "rgb(var(--map-road) / var(--map-road-a))"
      : `rgb(var(--map-road) / ${opacityValue})`,
};

const spacing = {
  "0": "0px",
  "0.5": "2px",
  "1": "4px",
  "1.5": "6px",
  "2": "8px",
  "2.5": "10px",
  "3": "12px",
  "3.5": "14px",
  "4": "16px",
  "5": "20px",
  "6": "24px",
  "7": "28px",
  "8": "32px",
  "9": "36px",
  "10": "40px",
  "11": "44px",
  "12": "48px",
  "14": "56px",
  "16": "64px",
  "20": "80px",
  "24": "96px",
  "28": "112px",
  "32": "128px",
  "36": "144px",
  "40": "160px",
  "44": "176px",
  "48": "192px",
  "52": "208px",
  "56": "224px",
  "60": "240px",
  "64": "256px",
  "72": "288px",
  "80": "320px",
  "96": "384px",
  px: "1px",
  "control-md": "44px",
  "control-lg": "48px",
  "control-xl": "56px",
};

const borderRadius = {
  none: "0px",
  "sm": "10px",
  "md": "12px",
  "lg": "14px",
  "xl": "18px",
  "2xl": "22px",
  "3xl": "28px",
  "4xl": "32px",
  "shell": "40px",
  "full": "9999px",
};

const fontSize = {
  "3xs": ["10px", { lineHeight: "14px" }],
  "2xs": ["11px", { lineHeight: "16px" }],
  "xs": ["12px", { lineHeight: "16px" }],
  "sm": ["14px", { lineHeight: "20px" }],
  "base": ["16px", { lineHeight: "24px" }],
  "lg": ["18px", { lineHeight: "28px" }],
  "xl": ["20px", { lineHeight: "28px" }],
  "2xl": ["24px", { lineHeight: "32px" }],
  "3xl": ["30px", { lineHeight: "36px" }],
  "4xl": ["36px", { lineHeight: "40px" }],
  "5xl": ["48px", { lineHeight: "52px" }],
};

const maxWidth = {
  shell: "400px",
};

const fontFamily = {
  sans: ["Manrope_400Regular"],
};

const fontWeightPlugin = plugin(({ addUtilities }) => {
  addUtilities({
    ".font-normal": { fontFamily: "Manrope_400Regular" },
    ".font-medium": { fontFamily: "Manrope_500Medium" },
    ".font-semibold": { fontFamily: "Manrope_600SemiBold" },
    ".font-bold": { fontFamily: "Manrope_700Bold" },
    ".font-extrabold": { fontFamily: "Manrope_800ExtraBold" },
  });
});

module.exports = { colors, spacing, borderRadius, fontSize, maxWidth, fontFamily, fontWeightPlugin };
