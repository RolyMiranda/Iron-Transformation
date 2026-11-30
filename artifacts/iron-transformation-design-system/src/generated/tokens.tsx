/* GENERATED FROM tokens.json -- DO NOT EDIT. Run scripts/build-tokens.mjs. */
// Portable design tokens (colors as hex). Web consumes the theme via
// src/index.css; mobile (Expo) and any other platform import this object so the
// whole product shares one source of truth.
export const tokens = {
  "color": {
    "light": {
      "background": "#faf7f2",
      "foreground": "#2b2a28",
      "border": "#e5dfd5",
      "card": "#f2eee7",
      "cardForeground": "#2b2a28",
      "wholesaleSurface": "#ffffff",
      "wholesaleForeground": "#2b2a28",
      "popover": "#f2eee7",
      "popoverForeground": "#2b2a28",
      "primary": "#c6a664",
      "primaryForeground": "#211f1b",
      "secondary": "#e8e1d7",
      "secondaryForeground": "#2b2a28",
      "muted": "#e9e3d9",
      "mutedForeground": "#756f67",
      "accent": "#e5ddd2",
      "accentForeground": "#2b2a28",
      "destructive": "#c13b2f",
      "destructiveForeground": "#fff8f0",
      "input": "#e5ded3",
      "ring": "#c6a664",
      "chart1": "#c87c3e",
      "chart2": "#c6a664",
      "chart3": "#5e6e67",
      "chart4": "#8a6d31",
      "chart5": "#9b5540",
      "sidebar": "#1b1a18",
      "sidebarForeground": "#f6f0e8",
      "sidebarBorder": "#39352e",
      "sidebarPrimary": "#c6a664",
      "sidebarPrimaryForeground": "#211f1b",
      "sidebarAccent": "#2d2b27",
      "sidebarAccentForeground": "#f2eee6",
      "sidebarRing": "#e5a05e"
    },
    "dark": {
      "background": "#211f1b",
      "foreground": "#f2eee6",
      "border": "#4a4339",
      "card": "#292a26",
      "cardForeground": "#f2eee6",
      "wholesaleSurface": "#ffffff",
      "wholesaleForeground": "#2b2a28",
      "popover": "#292a26",
      "popoverForeground": "#f2eee6",
      "primary": "#e5a05e",
      "primaryForeground": "#211f1b",
      "secondary": "#3c3932",
      "secondaryForeground": "#f2eee6",
      "muted": "#34322d",
      "mutedForeground": "#c2b8a9",
      "accent": "#51483d",
      "accentForeground": "#f2eee6",
      "destructive": "#e06a5f",
      "destructiveForeground": "#211f1b",
      "input": "#5b5043",
      "ring": "#e5a05e",
      "chart1": "#e5a05e",
      "chart2": "#c6a664",
      "chart3": "#8aa39a",
      "chart4": "#e1c37d",
      "chart5": "#d77b5b",
      "sidebar": "#171614",
      "sidebarForeground": "#f2eee6",
      "sidebarBorder": "#39352e",
      "sidebarPrimary": "#e5a05e",
      "sidebarPrimaryForeground": "#211f1b",
      "sidebarAccent": "#2d2b27",
      "sidebarAccentForeground": "#f2eee6",
      "sidebarRing": "#e5a05e"
    }
  },
  "fontFamily": {
    "sans": [
      "Plus Jakarta Sans",
      "sans-serif"
    ],
    "serif": [
      "Instrument Serif",
      "Georgia",
      "serif"
    ],
    "mono": [
      "Space Mono",
      "Menlo",
      "monospace"
    ]
  },
  "radius": "0rem",
  "spacing": "0.25rem"
} as const;

export type Tokens = typeof tokens;
export default tokens;
