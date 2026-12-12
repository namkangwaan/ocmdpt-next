import { create } from "zustand";

interface ThemeState {
  theme: "light";
  toggleTheme: () => void;
  setTheme: (theme: "light") => void;
}

/**
 * Forced Light Theme Store
 * This application strictly follows the Crystal Institutional (Light) design guidelines.
 * Dark mode is disabled at the architectural level.
 */
export const useThemeStore = create<ThemeState>((set) => ({
  theme: "light",
  toggleTheme: () => {
    // No-op: Toggle disabled
  },
  setTheme: () => {
    // No-op: Always light
    if (typeof document !== "undefined") {
      document.documentElement.classList.remove("dark");
      localStorage.setItem("theme", "light");
    }
    set({ theme: "light" });
  },
}));
