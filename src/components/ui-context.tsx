import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export type CreateKind =
  "project" | "task" | "client" | "transaction" | "event" | "showcase" | null;

export type ThemePreference = "light" | "dark" | "system";

interface UIValue {
  sidebarExpanded: boolean;
  toggleSidebar: () => void;
  mobileNavOpen: boolean;
  setMobileNavOpen: (v: boolean) => void;
  searchOpen: boolean;
  setSearchOpen: (v: boolean) => void;
  createKind: CreateKind;
  openCreate: (k: Exclude<CreateKind, null>) => void;
  closeCreate: () => void;
  activeTaskId: string | null;
  openTask: (id: string | null) => void;
  theme: ThemePreference;
  effectiveTheme: "light" | "dark";
  setTheme: (t: ThemePreference) => void;
  toggleTheme: () => void;
  period: string;
  setPeriod: (p: string) => void;
}

const UIContext = createContext<UIValue | null>(null);

export function UIProvider({ children }: { children: ReactNode }) {
  const [sidebarExpanded, setSidebarExpanded] = useState(true);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [createKind, setCreateKind] = useState<CreateKind>(null);
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null);
  const [period, setPeriod] = useState("Este mês");
  const [theme, setThemeState] = useState<ThemePreference>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("nexus_theme") as ThemePreference | null;
      if (saved === "light" || saved === "dark" || saved === "system") return saved;
    }
    return "light";
  });

  const [effectiveTheme, setEffectiveTheme] = useState<"light" | "dark">("light");

  const setTheme = useCallback((t: ThemePreference) => {
    setThemeState(t);
    try {
      localStorage.setItem("nexus_theme", t);
    } catch {
      // Ignore storage write failures (e.g. private mode or disabled cookies)
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme(effectiveTheme === "dark" ? "light" : "dark");
  }, [effectiveTheme, setTheme]);

  useEffect(() => {
    const root = document.documentElement;
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");

    const applyTheme = () => {
      let resolved: "light" | "dark" = "light";
      if (theme === "system") {
        resolved = mediaQuery.matches ? "dark" : "light";
      } else {
        resolved = theme;
      }
      setEffectiveTheme(resolved);

      if (resolved === "dark") {
        root.classList.add("dark");
      } else {
        root.classList.remove("dark");
      }
      root.style.colorScheme = resolved;
    };

    applyTheme();

    const listener = () => {
      if (theme === "system") applyTheme();
    };
    mediaQuery.addEventListener("change", listener);
    return () => mediaQuery.removeEventListener("change", listener);
  }, [theme]);

  const openCreate = useCallback((k: Exclude<CreateKind, null>) => setCreateKind(k), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing =
        !!target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable ||
          target.getAttribute("role") === "combobox");

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen(true);
        return;
      }
      if (e.key === "Escape") {
        setCreateKind(null);
        setActiveTaskId(null);
        setMobileNavOpen(false);
        return;
      }
      if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (k === "n") {
        e.preventDefault();
        setCreateKind("task");
      } else if (k === "p") {
        e.preventDefault();
        setCreateKind("project");
      } else if (k === "c") {
        e.preventDefault();
        setCreateKind("client");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const value = useMemo<UIValue>(
    () => ({
      sidebarExpanded,
      toggleSidebar: () => setSidebarExpanded((v) => !v),
      mobileNavOpen,
      setMobileNavOpen,
      searchOpen,
      setSearchOpen,
      createKind,
      openCreate,
      closeCreate: () => setCreateKind(null),
      activeTaskId,
      openTask: setActiveTaskId,
      theme,
      effectiveTheme,
      setTheme,
      toggleTheme,
      period,
      setPeriod,
    }),
    [
      sidebarExpanded,
      mobileNavOpen,
      searchOpen,
      createKind,
      activeTaskId,
      period,
      openCreate,
      theme,
      effectiveTheme,
      setTheme,
      toggleTheme,
    ],
  );

  return <UIContext.Provider value={value}>{children}</UIContext.Provider>;
}

export function useUI() {
  const ctx = useContext(UIContext);
  if (!ctx) throw new Error("useUI must be used inside UIProvider");
  return ctx;
}
