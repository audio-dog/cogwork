import React from "react";

export type Theme = "dark" | "light" | "system";
type ResolvedTheme = "dark" | "light";

type ThemeProviderProps = {
  children: React.ReactNode;
  defaultTheme?: Theme;
  storageKey?: string;
  disableTransitionOnChange?: boolean;
};

type ThemeProviderState = {
  theme: Theme;
  setTheme: (theme: Theme) => void;
};

const COLOR_SCHEME_QUERY = "(prefers-color-scheme: dark)";
const THEME_VALUES: Theme[] = ["dark", "light", "system"];

const ThemeProviderContext = React.createContext<ThemeProviderState | undefined>(undefined);

function isTheme(value: string | null): value is Theme {
  if (value === null) {
    return false;
  }

  return THEME_VALUES.some((theme) => theme === value);
}

function getSystemTheme(): ResolvedTheme {
  if (window.matchMedia(COLOR_SCHEME_QUERY).matches) {
    return "dark";
  }

  return "light";
}

function disableTransitionsTemporarily() {
  const style = document.createElement("style");
  style.appendChild(
    document.createTextNode(
      "*,*::before,*::after{-webkit-transition:none!important;transition:none!important}",
    ),
  );
  document.head.appendChild(style);

  return () => {
    window.getComputedStyle(document.body);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        style.remove();
      });
    });
  };
}

function isEditableTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) {
    return false;
  }

  if (target.isContentEditable) {
    return true;
  }

  const editableParent = target.closest("input, textarea, select, [contenteditable='true']");
  if (editableParent) {
    return true;
  }

  return false;
}

function storedThemeOr(storageKey: string, defaultTheme: Theme) {
  const storedTheme = localStorage.getItem(storageKey);
  return isTheme(storedTheme) ? storedTheme : defaultTheme;
}

function isThemeShortcut(event: KeyboardEvent) {
  const modified = event.metaKey || event.ctrlKey || event.altKey;
  return !event.repeat && !modified && !isEditableTarget(event.target) && event.key.toLowerCase() === "d";
}

function listenToWindow<Type extends keyof WindowEventMap>(
  type: Type,
  listener: (event: WindowEventMap[Type]) => void,
) {
  window.addEventListener(type, listener);

  return () => {
    window.removeEventListener(type, listener);
  };
}

function followTheme(theme: Theme, applyTheme: (theme: Theme) => void) {
  applyTheme(theme);

  if (theme !== "system") {
    return undefined;
  }

  const mediaQuery = window.matchMedia(COLOR_SCHEME_QUERY);
  const handleChange = () => {
    applyTheme("system");
  };

  mediaQuery.addEventListener("change", handleChange);

  return () => {
    mediaQuery.removeEventListener("change", handleChange);
  };
}

export function ThemeProvider({
  children,
  defaultTheme = "system",
  storageKey = "theme",
  disableTransitionOnChange = true,
  ...props
}: ThemeProviderProps) {
  const [theme, setThemeState] = React.useState<Theme>(() => storedThemeOr(storageKey, defaultTheme));

  const setTheme = React.useCallback(
    (nextTheme: Theme) => {
      localStorage.setItem(storageKey, nextTheme);
      setThemeState(nextTheme);
    },
    [storageKey],
  );

  const applyTheme = React.useCallback(
    (nextTheme: Theme) => {
      const root = document.documentElement;
      const resolvedTheme = nextTheme === "system" ? getSystemTheme() : nextTheme;
      const restoreTransitions = disableTransitionOnChange ? disableTransitionsTemporarily() : null;

      root.classList.remove("light", "dark");
      root.classList.add(resolvedTheme);

      if (restoreTransitions) {
        restoreTransitions();
      }
    },
    [disableTransitionOnChange],
  );

  // oxlint-disable-next-line no-restricted-properties -- syncs theme to the DOM and OS color-scheme changes
  React.useEffect(() => followTheme(theme, applyTheme), [theme, applyTheme]);

  const toggleTheme = React.useEffectEvent(() => {
    const resolvedTheme = theme === "system" ? getSystemTheme() : theme;
    setTheme(resolvedTheme === "dark" ? "light" : "dark");
  });

  // oxlint-disable-next-line no-restricted-properties -- registers a global keyboard shortcut listener
  React.useEffect(
    () =>
      listenToWindow("keydown", (event) => {
        if (isThemeShortcut(event)) {
          toggleTheme();
        }
      }),
    [],
  );

  // oxlint-disable-next-line no-restricted-properties -- syncs theme across tabs via the storage event
  React.useEffect(
    () =>
      listenToWindow("storage", (event) => {
        if (event.storageArea === localStorage && event.key === storageKey) {
          setThemeState(isTheme(event.newValue) ? event.newValue : defaultTheme);
        }
      }),
    [defaultTheme, storageKey],
  );

  const value = React.useMemo(
    () => ({
      theme,
      setTheme,
    }),
    [theme, setTheme],
  );

  return (
    <ThemeProviderContext.Provider {...props} value={value}>
      {children}
    </ThemeProviderContext.Provider>
  );
}

export const useTheme = () => {
  const context = React.use(ThemeProviderContext);

  if (context === undefined) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }

  return context;
};
