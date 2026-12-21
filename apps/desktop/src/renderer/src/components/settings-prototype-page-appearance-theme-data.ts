// PROTOTYPE — throwaway (#1739).
export type ThemeAppearance = "light" | "dark";
export type ThemeMode = ThemeAppearance | "system";

export interface ThemePreviewColors {
  readonly sidebar: string;
  readonly canvas: string;
  readonly surface: string;
  readonly accentSurface: string;
  readonly accent: string;
  readonly messageSurface: string;
  readonly messageAction: string;
}

export interface ThemeCard {
  readonly id: string;
  readonly label: string;
  readonly colors: Readonly<Record<ThemeAppearance, ThemePreviewColors>>;
}

export const standardThemeId = "default";

export const standardThemeCard: ThemeCard = {
  id: standardThemeId,
  label: "Cogwork",
  colors: {
    light: {
      sidebar: "#fafafa",
      canvas: "#fcfcfc",
      surface: "#ffffff",
      accentSurface: "#f4f4f5",
      accent: "#f4f4f5",
      messageSurface: "#e4e4e7",
      messageAction: "#4f46e5",
    },
    dark: {
      sidebar: "#0f0f10",
      canvas: "#0a0a0a",
      surface: "#121212",
      accentSurface: "#27272a",
      accent: "#1c1c1f",
      messageSurface: "#27272a",
      messageAction: "#8b9cff",
    },
  },
};

export const themeCards: ReadonlyArray<ThemeCard> = [
  standardThemeCard,
  {
    id: "t3-chat",
    label: "T3 Chat",
    colors: {
      light: {
        sidebar: "oklch(0.928886 0.031178 322.592)",
        canvas: "oklch(0.982446 0.010114 325.653)",
        surface: "oklch(0.971835 0.012884 321.894)",
        accentSurface: "oklch(0.939552 0.024286 321.664)",
        accent: "oklch(0.591646 0.217985 0.584)",
        messageSurface: "oklch(0.926746 0.037898 332.6)",
        messageAction: "oklch(0.591646 0.217985 0.584)",
      },
      dark: {
        sidebar: "oklch(0.185778 0.019368 322.159)",
        canvas: "oklch(0.22813 0.020366 307.469)",
        surface: "oklch(0.267101 0.02016 311.799)",
        accentSurface: "oklch(0.364912 0.050794 308.491)",
        accent: "oklch(0.460685 0.185347 4.099)",
        messageSurface: "oklch(0.273791 0.025541 309.079)",
        messageAction: "oklch(0.460685 0.185347 4.099)",
      },
    },
  },
  {
    id: "grove",
    label: "Grove",
    colors: {
      light: {
        sidebar: "oklch(0.936464 0.014601 163.554)",
        canvas: "oklch(0.972369 0.005497 157.15)",
        surface: "oklch(0.972369 0.005497 157.15)",
        accentSurface: "oklch(0.909438 0.021521 164.612)",
        accent: "oklch(0.523295 0.112292 158.089)",
        messageSurface: "oklch(0.891377 0.026164 164.929)",
        messageAction: "oklch(0.535028 0.106403 77.549)",
      },
      dark: {
        sidebar: "oklch(0.309925 0.032827 160.944)",
        canvas: "oklch(0.260865 0.02152 162.75)",
        surface: "oklch(0.260865 0.02152 162.75)",
        accentSurface: "oklch(0.437021 0.060312 158.962)",
        accent: "oklch(0.796228 0.133058 157.319)",
        messageSurface: "oklch(0.470111 0.067221 158.676)",
        messageAction: "oklch(0.791603 0.129713 83.299)",
      },
    },
  },
  {
    id: "ocean",
    label: "Ocean",
    colors: {
      light: {
        sidebar: "oklch(0.939254 0.01193 241.729)",
        canvas: "oklch(0.974199 0.002856 241.597)",
        surface: "oklch(0.974199 0.002856 241.597)",
        accentSurface: "oklch(0.91295 0.018827 241.836)",
        accent: "oklch(0.536684 0.120219 247.01)",
        messageSurface: "oklch(0.895373 0.023469 241.913)",
        messageAction: "oklch(0.493961 0.08175 201.584)",
      },
      dark: {
        sidebar: "oklch(0.290387 0.032043 247.274)",
        canvas: "oklch(0.242641 0.024125 250.573)",
        surface: "oklch(0.242641 0.024125 250.573)",
        accentSurface: "oklch(0.413315 0.051874 243.855)",
        accent: "oklch(0.758933 0.105833 241.548)",
        messageSurface: "oklch(0.445224 0.056936 243.413)",
        messageAction: "oklch(0.793363 0.105022 199.893)",
      },
    },
  },
  {
    id: "ember",
    label: "Ember",
    colors: {
      light: {
        sidebar: "oklch(0.942267 0.01151 50.785)",
        canvas: "oklch(0.976527 0.002685 60.725)",
        surface: "oklch(0.976527 0.002685 60.725)",
        accentSurface: "oklch(0.916502 0.01832 49.597)",
        accent: "oklch(0.552831 0.129438 44.656)",
        messageSurface: "oklch(0.899296 0.022939 49.163)",
        messageAction: "oklch(0.516323 0.161628 24.82)",
      },
      dark: {
        sidebar: "oklch(0.293349 0.029554 46.882)",
        canvas: "oklch(0.245899 0.019144 42.044)",
        surface: "oklch(0.245899 0.019144 42.044)",
        accentSurface: "oklch(0.416048 0.055354 50.484)",
        accent: "oklch(0.762174 0.124117 52.082)",
        messageSurface: "oklch(0.447961 0.061874 50.849)",
        messageAction: "oklch(0.747955 0.135578 29.432)",
      },
    },
  },
  {
    id: "iris",
    label: "Iris",
    colors: {
      light: {
        sidebar: "oklch(0.941387 0.014687 300.474)",
        canvas: "oklch(0.976531 0.003855 303.226)",
        surface: "oklch(0.976531 0.003855 303.226)",
        accentSurface: "oklch(0.914882 0.022965 299.986)",
        accent: "oklch(0.525348 0.15373 294.176)",
        messageSurface: "oklch(0.897143 0.028558 299.758)",
        messageAction: "oklch(0.516084 0.185229 340.776)",
      },
      dark: {
        sidebar: "oklch(0.266743 0.044689 294.138)",
        canvas: "oklch(0.225975 0.031062 293.741)",
        surface: "oklch(0.225975 0.031062 293.741)",
        accentSurface: "oklch(0.372436 0.07841 294.204)",
        accent: "oklch(0.671712 0.169136 293.929)",
        messageSurface: "oklch(0.399975 0.086965 294.177)",
        messageAction: "oklch(0.789904 0.130063 337.621)",
      },
    },
  },
];

export const themeCardOf = (id: string) => themeCards.find((card) => card.id === id) ?? standardThemeCard;

interface ThemePreviewRenderSpec {
  readonly baseTarget: string;
  readonly accentPosition: string;
  readonly accentMiddleOpacity: number;
  readonly actionPosition: string;
  readonly edgeShadow: string;
}

export const themePreviewRenderSpecs: Readonly<Record<ThemeAppearance, ThemePreviewRenderSpec>> = {
  light: {
    baseTarget: "#ffffff",
    accentPosition: "72% 22%",
    accentMiddleOpacity: 72,
    actionPosition: "18% 82%",
    edgeShadow: "inset 0 0 0 1px rgb(0 0 0 / 0.10), 0 1px 2px rgb(0 0 0 / 0.08)",
  },
  dark: {
    baseTarget: "#09090b",
    accentPosition: "28% 78%",
    accentMiddleOpacity: 62,
    actionPosition: "82% 18%",
    edgeShadow: "inset 0 0 0 1px rgb(255 255 255 / 0.14), 0 1px 2px rgb(0 0 0 / 0.18)",
  },
};
