"use client";

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useLayoutEffect,
  useCallback,
  useMemo,
  type ReactNode,
} from "react";
import {
  BRAND_THEMES,
  STORAGE_KEYS,
  type BrandTheme,
} from "@/lib/settings/types";

type Theme = "light" | "dark";

interface ThemeContextValue {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
  brandTheme: BrandTheme;
  setBrandTheme: (brand: BrandTheme) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

const STORAGE_KEY = STORAGE_KEYS.theme;
const BRAND_STORAGE_KEY = STORAGE_KEYS.brandTheme;

function getInitialTheme(): Theme {
  if (typeof window === "undefined") return "light";

  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored === "light" || stored === "dark") return stored;

  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function getInitialBrandTheme(): BrandTheme {
  if (typeof window === "undefined") return "classic";

  const stored = localStorage.getItem(BRAND_STORAGE_KEY);
  if (stored && (BRAND_THEMES as readonly string[]).includes(stored)) {
    return stored as BrandTheme;
  }
  return "classic";
}

function applyTheme(theme: Theme): void {
  if (typeof document === "undefined") return;
  document.documentElement.classList.toggle("dark", theme === "dark");
}

function applyBrandTheme(brand: BrandTheme): void {
  if (typeof document === "undefined") return;
  if (brand === "classic") {
    delete document.documentElement.dataset.brand;
  } else {
    document.documentElement.dataset.brand = brand;
  }
}

interface ThemeProviderProps {
  children: ReactNode;
}

/**
 * Theme provider that manages global dark/light mode and brand theme.
 * Persists to localStorage and falls back to system preference.
 */
export function ThemeProvider({ children }: ThemeProviderProps): ReactNode {
  const [theme, setTheme] = useState<Theme>(getInitialTheme);
  const [brandTheme, setBrandTheme] =
    useState<BrandTheme>(getInitialBrandTheme);

  useLayoutEffect(() => {
    applyTheme(theme);
  }, [theme]);

  useLayoutEffect(() => {
    applyBrandTheme(brandTheme);
  }, [brandTheme]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem(BRAND_STORAGE_KEY, brandTheme);
  }, [brandTheme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === "light" ? "dark" : "light"));
  }, []);

  const value = useMemo(
    () => ({ theme, setTheme, toggleTheme, brandTheme, setBrandTheme }),
    [theme, toggleTheme, brandTheme]
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return context;
}
