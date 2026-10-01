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

export type ThemePreference = "dark";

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
  effectiveTheme: "dark";
  setTheme: (t?: ThemePreference) => void;
  toggleTheme: () => void;
  period: string;
  setPeriod: (p: string) => void;
  hideFinancialValues: boolean;
  toggleFinancialValues: () => void;
}

const UIContext = createContext<UIValue | null>(null);

export function UIProvider({ children }: { children: ReactNode }) {
  const [sidebarExpanded, setSidebarExpanded] = useState(true);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [createKind, setCreateKind] = useState<CreateKind>(null);
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null);
  const [period, setPeriod] = useState("Este mês");
  const [hideFinancialValues, setHideFinancialValues] = useState(() => {
    try {
      return localStorage.getItem("nexus_hide_financial_values_v1") === "1";
    } catch {
      return false;
    }
  });
  const theme = "dark" as const;
  const effectiveTheme = "dark" as const;

  const setTheme = useCallback(() => {
    try {
      localStorage.setItem("nexus_theme", "dark");
    } catch {
      // Ignore storage errors
    }
  }, []);

  const toggleTheme = useCallback(() => {
    // Sistema opera exclusivamente em tema escuro
  }, []);

  const toggleFinancialValues = useCallback(() => {
    setHideFinancialValues((current) => {
      const next = !current;
      try {
        localStorage.setItem("nexus_hide_financial_values_v1", next ? "1" : "0");
      } catch {
        // Ignore storage errors; the control still works for the current session.
      }
      return next;
    });
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.add("dark");
    root.style.colorScheme = "dark";
    try {
      localStorage.setItem("nexus_theme", "dark");
    } catch {
      // Ignore storage errors
    }
  }, []);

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
      hideFinancialValues,
      toggleFinancialValues,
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
      hideFinancialValues,
      toggleFinancialValues,
    ],
  );

  return <UIContext.Provider value={value}>{children}</UIContext.Provider>;
}

export function useUI() {
  const ctx = useContext(UIContext);
  if (!ctx) throw new Error("useUI must be used inside UIProvider");
  return ctx;
}
