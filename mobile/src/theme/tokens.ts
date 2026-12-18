export type Theme = "light" | "dark";

export const color = {
  "light": {
    "background": "#f9f8fd",
    "foreground": "#151515",
    "card": "rgba(255, 255, 255, 0.74)",
    "card-foreground": "#151515",
    "popover": "rgba(255, 255, 255, 0.94)",
    "popover-foreground": "#151515",
    "scrim": "rgba(21, 21, 21, 0.5)",
    "primary": "#7c3aed",
    "primary-foreground": "#ffffff",
    "secondary": "#eee5ff",
    "secondary-foreground": "#4c1d95",
    "muted": "#f0eef6",
    "muted-foreground": "#6f6b78",
    "accent": "#e3c3ff",
    "accent-foreground": "#4c1d95",
    "destructive": "#dc3452",
    "destructive-foreground": "#ffffff",
    "success": "#19885d",
    "success-foreground": "#ffffff",
    "success-soft": "#def8e9",
    "warning": "#a35c00",
    "warning-soft": "#fff1cf",
    "live": "#e6ff80",
    "live-foreground": "#253000",
    "sky": "#356dc8",
    "sky-soft": "#c3d7ff",
    "border": "rgba(92, 72, 124, 0.14)",
    "input": "rgba(92, 72, 124, 0.18)",
    "ring": "#8b5cf6",
    "glass-border": "rgba(255, 255, 255, 0.3)",
    "surface": "rgba(249, 248, 253, 0.88)",
    "map-road": "rgba(129, 114, 153, 0.17)"
  },
  "dark": {
    "background": "#0d0c13",
    "foreground": "#f8f6ff",
    "card": "rgba(24, 21, 40, 0.68)",
    "card-foreground": "#f8f6ff",
    "popover": "rgba(22, 19, 36, 0.96)",
    "popover-foreground": "#f8f6ff",
    "scrim": "rgba(0, 0, 0, 0.65)",
    "primary": "#8b5cf6",
    "primary-foreground": "#ffffff",
    "secondary": "#2b2445",
    "secondary-foreground": "#e9dcff",
    "muted": "#24202f",
    "muted-foreground": "#aaa4b7",
    "accent": "#382d59",
    "accent-foreground": "#f1eaff",
    "destructive": "#e0455f",
    "destructive-foreground": "#ffffff",
    "success": "#35b477",
    "success-foreground": "#0d0c13",
    "success-soft": "rgba(53, 180, 119, 0.15)",
    "warning": "#ffc56a",
    "warning-soft": "rgba(255, 179, 56, 0.14)",
    "live": "#d4ff70",
    "live-foreground": "#1d2800",
    "sky": "#9bbdff",
    "sky-soft": "rgba(74, 119, 213, 0.2)",
    "border": "rgba(255, 255, 255, 0.1)",
    "input": "rgba(255, 255, 255, 0.13)",
    "ring": "#a78bfa",
    "glass-border": "rgba(255, 255, 255, 0.3)",
    "surface": "rgba(13, 12, 19, 0.91)",
    "map-road": "rgba(211, 199, 230, 0.12)"
  }
} as const;

export const fontFamily = {
  "regular": "Manrope_400Regular",
  "medium": "Manrope_500Medium",
  "semibold": "Manrope_600SemiBold",
  "bold": "Manrope_700Bold",
  "extrabold": "Manrope_800ExtraBold"
} as const;

export const text = {
  "3xs": {
    "size": 10,
    "lineHeight": 14
  },
  "2xs": {
    "size": 11,
    "lineHeight": 16
  },
  "xs": {
    "size": 12,
    "lineHeight": 16
  },
  "sm": {
    "size": 14,
    "lineHeight": 20
  },
  "base": {
    "size": 16,
    "lineHeight": 24
  },
  "lg": {
    "size": 18,
    "lineHeight": 28
  },
  "xl": {
    "size": 20,
    "lineHeight": 28
  },
  "2xl": {
    "size": 24,
    "lineHeight": 32
  },
  "3xl": {
    "size": 30,
    "lineHeight": 36
  },
  "4xl": {
    "size": 36,
    "lineHeight": 40
  },
  "5xl": {
    "size": 48,
    "lineHeight": 52
  }
} as const;

export const radius = {
  "sm": 10,
  "md": 12,
  "lg": 14,
  "xl": 18,
  "2xl": 22,
  "3xl": 28,
  "4xl": 32,
  "shell": 40,
  "full": 9999
} as const;

export const size = {
  "control-md": 44,
  "control-lg": 48,
  "control-xl": 56,
  "shell": 400
} as const;

export const shadow = {
  "primary": {
    "light": "0px 14px 34px 0px rgba(124, 58, 237, 0.28)",
    "dark": "0px 14px 34px 0px rgba(139, 92, 246, 0.28)"
  },
  "device": {
    "light": "0px 30px 90px 0px rgba(23, 19, 31, 0.3)",
    "dark": "0px 30px 90px 0px rgba(23, 19, 31, 0.3)"
  },
  "glass-card": {
    "light": "0px 18px 46px 0px rgba(124, 58, 237, 0.08)",
    "dark": "0px 18px 46px 0px rgba(139, 92, 246, 0.08)"
  },
  "glass-dialog": {
    "light": "0px 24px 80px 0px rgba(0, 0, 0, 0.34)",
    "dark": "0px 24px 80px 0px rgba(0, 0, 0, 0.34)"
  },
  "bar-fill": {
    "light": "0px 6px 18px 0px rgba(124, 58, 237, 0.22)",
    "dark": "0px 6px 18px 0px rgba(139, 92, 246, 0.22)"
  }
} as const;

export const gradient = {
  "brand": {
    "angle": 135,
    "colors": [
      "#7c3aed",
      "#5b4be8"
    ],
    "locations": [
      0,
      1
    ]
  },
  "hero": {
    "angle": 135,
    "colors": [
      "#7c3aed",
      "#5b4be8",
      "#3f51b5"
    ],
    "locations": [
      0,
      0.58,
      1
    ]
  }
} as const;

export const glass = {
  "card": {
    "blur": 24,
    "saturate": 145,
    "background": {
      "light": "rgba(255, 255, 255, 0.74)",
      "dark": "rgba(24, 21, 40, 0.68)"
    },
    "border": {
      "light": "rgba(21, 21, 21, 0.09)",
      "dark": "rgba(248, 246, 255, 0.09)"
    },
    "borderSides": "all",
    "shadow": "glass-card"
  },
  "header": {
    "blur": 24,
    "saturate": 150,
    "background": {
      "light": "rgba(249, 248, 253, 0.722)",
      "dark": "rgba(13, 12, 19, 0.746)"
    },
    "border": {
      "light": "rgba(21, 21, 21, 0.08)",
      "dark": "rgba(248, 246, 255, 0.08)"
    },
    "borderSides": "bottom",
    "shadow": null
  },
  "dock": {
    "blur": 32,
    "saturate": 165,
    "background": {
      "light": "rgba(255, 255, 255, 0.666)",
      "dark": "rgba(24, 21, 40, 0.612)"
    },
    "border": {
      "light": "rgba(21, 21, 21, 0.12)",
      "dark": "rgba(248, 246, 255, 0.12)"
    },
    "borderSides": "all",
    "shadow": null
  },
  "dialog": {
    "blur": 28,
    "saturate": 150,
    "background": {
      "light": "rgba(255, 255, 255, 0.865)",
      "dark": "rgba(22, 19, 36, 0.883)"
    },
    "border": null,
    "borderSides": null,
    "shadow": "glass-dialog"
  }
} as const;

export const motion = {
  "fast": 150,
  "base": 250,
  "slow": 500
} as const;

export const status = {
  "approved": {
    "label": "Aprovada",
    "classes": "bg-success-soft text-success"
  },
  "confirmed": {
    "label": "Confirmada",
    "classes": "bg-success-soft text-success"
  },
  "in-progress": {
    "label": "Em andamento",
    "classes": "bg-live text-live-foreground"
  },
  "awaiting-payment": {
    "label": "Aguardando pagamento",
    "classes": "bg-live text-live-foreground"
  },
  "cancelled": {
    "label": "Cancelada",
    "classes": "bg-destructive/10 text-destructive"
  },
  "rejected": {
    "label": "Recusada",
    "classes": "bg-destructive/10 text-destructive"
  },
  "expired": {
    "label": "Expirada",
    "classes": "bg-destructive/10 text-destructive"
  },
  "completed": {
    "label": "Concluída",
    "classes": "bg-muted text-muted-foreground"
  },
  "pending": {
    "label": "Pendente",
    "classes": "bg-warning-soft text-warning"
  }
} as const;

export type StatusKey = keyof typeof status;
