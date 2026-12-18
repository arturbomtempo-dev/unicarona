export const designTokens = {
  "meta": {
    "name": "UniCarona",
    "version": "1.0.0-draft",
    "source": "UniCarona design prototype",
    "status": "Draft until version 1 of the tokens is frozen",
    "notice": "Design tokens shared by the web and mobile apps."
  },
  "color": {
    "background": {
      "group": "Surface",
      "light": "#f9f8fd",
      "dark": "#0d0c13",
      "description": "Background of every screen."
    },
    "foreground": {
      "group": "Text",
      "light": "#151515",
      "dark": "#f8f6ff",
      "description": "Primary text over the background."
    },
    "card": {
      "group": "Surface",
      "light": "rgba(255, 255, 255, 0.74)",
      "dark": "rgba(24, 21, 40, 0.68)",
      "description": "Cards and content surfaces (translucent, base of the glass effect)."
    },
    "card-foreground": {
      "group": "Text",
      "light": "#151515",
      "dark": "#f8f6ff",
      "description": "Text over cards."
    },
    "popover": {
      "group": "Surface",
      "light": "rgba(255, 255, 255, 0.94)",
      "dark": "rgba(22, 19, 36, 0.96)",
      "description": "Menus, selects and dialogs."
    },
    "popover-foreground": {
      "group": "Text",
      "light": "#151515",
      "dark": "#f8f6ff",
      "description": "Text over menus and dialogs."
    },
    "scrim": {
      "group": "Surface",
      "light": "rgba(21, 21, 21, 0.5)",
      "dark": "rgba(0, 0, 0, 0.65)",
      "description": "Dimmed backdrop behind dialogs, sheets and selects. Dark in both modes."
    },
    "primary": {
      "group": "Brand",
      "light": "#7c3aed",
      "dark": "#8b5cf6",
      "description": "Brand color: primary button, active navigation item, text actions and highlight icons."
    },
    "primary-foreground": {
      "group": "Text",
      "light": "#ffffff",
      "dark": "#ffffff",
      "description": "Text and icons over the brand color and over the brand gradient."
    },
    "secondary": {
      "group": "Brand",
      "light": "#eee5ff",
      "dark": "#2b2445",
      "description": "Background of icon tiles and summary boxes."
    },
    "secondary-foreground": {
      "group": "Text",
      "light": "#4c1d95",
      "dark": "#e9dcff",
      "description": "Text over secondary."
    },
    "muted": {
      "group": "Surface",
      "light": "#f0eef6",
      "dark": "#24202f",
      "description": "Neutral info boxes, empty state and the Completed state."
    },
    "muted-foreground": {
      "group": "Text",
      "light": "#6f6b78",
      "dark": "#aaa4b7",
      "description": "Supporting text, captions and secondary labels."
    },
    "accent": {
      "group": "Brand",
      "light": "#e3c3ff",
      "dark": "#382d59",
      "description": "Soft brand highlight and decorative background blobs."
    },
    "accent-foreground": {
      "group": "Text",
      "light": "#4c1d95",
      "dark": "#f1eaff",
      "description": "Text over accent."
    },
    "destructive": {
      "group": "Status",
      "light": "#dc3452",
      "dark": "#e0455f",
      "description": "Error, refusal, cancellation and irreversible actions."
    },
    "destructive-foreground": {
      "group": "Text",
      "light": "#ffffff",
      "dark": "#ffffff",
      "description": "Text over destructive."
    },
    "success": {
      "group": "Status",
      "light": "#19885d",
      "dark": "#35b477",
      "description": "Approved, confirmed, verified and the route end point."
    },
    "success-foreground": {
      "group": "Text",
      "light": "#ffffff",
      "dark": "#0d0c13",
      "description": "Text over success. New proposal (not in the prototype): in the dark theme, white over success has a contrast of 2.64 and fails.",
      "proposed": true
    },
    "success-soft": {
      "group": "Status",
      "light": "#def8e9",
      "dark": "rgba(53, 180, 119, 0.15)",
      "description": "Soft success background (Approved and Confirmed badges)."
    },
    "warning": {
      "group": "Status",
      "light": "#a35c00",
      "dark": "#ffc56a",
      "description": "Pending, rating (star) and warnings."
    },
    "warning-soft": {
      "group": "Status",
      "light": "#fff1cf",
      "dark": "rgba(255, 179, 56, 0.14)",
      "description": "Soft warning background."
    },
    "live": {
      "group": "Status",
      "light": "#e6ff80",
      "dark": "#d4ff70",
      "description": "In progress and badge highlight in the hero."
    },
    "live-foreground": {
      "group": "Text",
      "light": "#253000",
      "dark": "#1d2800",
      "description": "Text over live."
    },
    "sky": {
      "group": "Status",
      "light": "#356dc8",
      "dark": "#9bbdff",
      "description": "Secondary blue tint for metrics and icons."
    },
    "sky-soft": {
      "group": "Status",
      "light": "#c3d7ff",
      "dark": "rgba(74, 119, 213, 0.2)",
      "description": "Soft background of the blue tint."
    },
    "border": {
      "group": "Border",
      "light": "rgba(92, 72, 124, 0.14)",
      "dark": "rgba(255, 255, 255, 0.1)",
      "description": "Borders of cards, dividers and boxes."
    },
    "input": {
      "group": "Border",
      "light": "rgba(92, 72, 124, 0.18)",
      "dark": "rgba(255, 255, 255, 0.13)",
      "description": "Border of form fields."
    },
    "ring": {
      "group": "Border",
      "light": "#8b5cf6",
      "dark": "#a78bfa",
      "description": "Visible focus ring."
    },
    "glass-border": {
      "group": "Border",
      "light": "rgba(255, 255, 255, 0.3)",
      "dark": "rgba(255, 255, 255, 0.3)",
      "description": "Light border of glass dialogs. Replaces the prototype's border-white/30."
    },
    "surface": {
      "group": "Surface",
      "light": "rgba(249, 248, 253, 0.88)",
      "dark": "rgba(13, 12, 19, 0.91)",
      "description": "Headers and the phone frame."
    },
    "map-road": {
      "group": "Surface",
      "light": "rgba(129, 114, 153, 0.17)",
      "dark": "rgba(211, 199, 230, 0.12)",
      "description": "Streets of the illustrated map."
    }
  },
  "font": {
    "family": "Manrope",
    "webFamily": "Manrope Variable",
    "fallback": [
      "ui-sans-serif",
      "system-ui",
      "sans-serif"
    ],
    "mobilePackage": "@expo-google-fonts/manrope",
    "weights": {
      "regular": {
        "value": 400,
        "nativeFamily": "Manrope_400Regular"
      },
      "medium": {
        "value": 500,
        "nativeFamily": "Manrope_500Medium"
      },
      "semibold": {
        "value": 600,
        "nativeFamily": "Manrope_600SemiBold"
      },
      "bold": {
        "value": 700,
        "nativeFamily": "Manrope_700Bold"
      },
      "extrabold": {
        "value": 800,
        "nativeFamily": "Manrope_800ExtraBold"
      }
    }
  },
  "text": {
    "3xs": {
      "size": 10,
      "lineHeight": 14,
      "description": "Bottom bar labels and chart axes. Was text-[10px] in the prototype."
    },
    "2xs": {
      "size": 11,
      "lineHeight": 16,
      "description": "Status badges. Was text-[11px] in the prototype."
    },
    "xs": {
      "size": 12,
      "lineHeight": 16,
      "description": "Captions and supporting text."
    },
    "sm": {
      "size": 14,
      "lineHeight": 20,
      "description": "Body and names."
    },
    "base": {
      "size": 16,
      "lineHeight": 24,
      "description": "Longer reading text."
    },
    "lg": {
      "size": 18,
      "lineHeight": 28,
      "description": "Mobile header title."
    },
    "xl": {
      "size": 20,
      "lineHeight": 28,
      "description": "Screen title, section title and metric value."
    },
    "2xl": {
      "size": 24,
      "lineHeight": 32,
      "description": "Hero and gauge title."
    },
    "3xl": {
      "size": 30,
      "lineHeight": 36,
      "description": "Hero and login title."
    },
    "4xl": {
      "size": 36,
      "lineHeight": 40,
      "description": "Largest title of the app screens."
    },
    "5xl": {
      "size": 48,
      "lineHeight": 52,
      "description": "Hero title of the home page (web, from 1024 px)."
    }
  },
  "spacing": {
    "base": 4,
    "allowed": [
      1,
      2,
      3,
      4,
      5,
      6,
      8,
      10,
      12
    ],
    "description": "Tailwind scale in multiples of 4 px. For padding, margin and spacing between elements use only the allowed steps."
  },
  "size": {
    "control-md": {
      "px": 44,
      "description": "Sidebar item and minimum touch target."
    },
    "control-lg": {
      "px": 48,
      "description": "Form fields and primary button."
    },
    "control-xl": {
      "px": 56,
      "description": "Bottom bar (dock) item."
    },
    "shell": {
      "px": 400,
      "description": "Maximum width of the phone frame on web."
    }
  },
  "radius": {
    "sm": {
      "px": 10,
      "description": "Small elements."
    },
    "md": {
      "px": 12,
      "description": "Small elements."
    },
    "lg": {
      "px": 14,
      "description": "Base radius of the design system."
    },
    "xl": {
      "px": 18,
      "description": "Medium elements."
    },
    "2xl": {
      "px": 22,
      "description": "Tiles, boxes and list items."
    },
    "3xl": {
      "px": 28,
      "description": "Cards and dialogs."
    },
    "4xl": {
      "px": 32,
      "description": "Large surfaces. Was rounded-[2rem] in the prototype."
    },
    "shell": {
      "px": 40,
      "description": "Phone frame. Was rounded-[2.5rem] in the prototype."
    },
    "full": {
      "px": 9999,
      "description": "Pill: buttons, fields, badges and navigation."
    }
  },
  "shadow": {
    "primary": {
      "x": 0,
      "y": 14,
      "blur": 34,
      "color": "primary",
      "percent": 28,
      "description": "Colored shadow of the primary button and the active item."
    },
    "device": {
      "x": 0,
      "y": 30,
      "blur": 90,
      "color": "#17131f",
      "percent": 30,
      "description": "Shadow of the phone frame (web)."
    },
    "glass-card": {
      "x": 0,
      "y": 18,
      "blur": 46,
      "color": "primary",
      "percent": 8,
      "description": "Soft shadow of the glass card."
    },
    "glass-dialog": {
      "x": 0,
      "y": 24,
      "blur": 80,
      "color": "#000000",
      "percent": 34,
      "description": "Shadow of the glass dialog."
    },
    "bar-fill": {
      "x": 0,
      "y": 6,
      "blur": 18,
      "color": "primary",
      "percent": 22,
      "description": "Shadow of the chart bars."
    }
  },
  "gradient": {
    "brand": {
      "angle": 135,
      "stops": [
        {
          "color": "#7c3aed",
          "position": 0
        },
        {
          "color": "#5b4be8",
          "position": 100
        }
      ],
      "description": "Brand gradient: primary button and active navigation item."
    },
    "hero": {
      "angle": 135,
      "stops": [
        {
          "color": "#7c3aed",
          "position": 0
        },
        {
          "color": "#5b4be8",
          "position": 58
        },
        {
          "color": "#3f51b5",
          "position": 100
        }
      ],
      "description": "Hero card of the home page."
    }
  },
  "glass": {
    "card": {
      "background": {
        "color": "card",
        "percent": 100
      },
      "border": {
        "sides": "all",
        "percent": 9
      },
      "shadow": "glass-card",
      "blur": 24,
      "saturation": 145,
      "description": "Content card."
    },
    "header": {
      "background": {
        "color": "surface",
        "percent": 82
      },
      "border": {
        "sides": "bottom",
        "percent": 8
      },
      "shadow": null,
      "blur": 24,
      "saturation": 150,
      "description": "Fixed headers."
    },
    "dock": {
      "background": {
        "color": "card",
        "percent": 90
      },
      "border": {
        "sides": "all",
        "percent": 12
      },
      "shadow": null,
      "blur": 32,
      "saturation": 165,
      "description": "Floating bottom bar."
    },
    "dialog": {
      "background": {
        "color": "popover",
        "percent": 92
      },
      "border": null,
      "shadow": "glass-dialog",
      "blur": 28,
      "saturation": 150,
      "description": "Dialogs."
    }
  },
  "motion": {
    "fast": {
      "ms": 150,
      "description": "Immediate feedback (hover, focus)."
    },
    "base": {
      "ms": 250,
      "description": "Elements entering and leaving."
    },
    "slow": {
      "ms": 500,
      "description": "Movement of the car marker on the map."
    }
  },
  "status": {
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
      "classes": "bg-live text-live-foreground",
      "todo": "In the prototype it appears as live in the status component and as warning in the home hero. Decide on a single one."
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
  }
} as const;

export type DesignTokens = typeof designTokens;
