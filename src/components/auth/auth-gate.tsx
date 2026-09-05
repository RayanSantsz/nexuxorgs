import { type ReactNode } from "react";
import { ShieldCheck, Loader2 } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { AuthScreen } from "./auth-screen";

export function AuthGate({ children }: { children: ReactNode }) {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="flex min-h-screen w-full flex-col items-center justify-center bg-background px-4 text-foreground selection:bg-accent/20">
        <div className="flex flex-col items-center space-y-4 animate-pulse">
          <div className="flex size-14 items-center justify-center rounded-2xl border border-border bg-card shadow-lift">
            <ShieldCheck className="size-7 text-accent" />
          </div>
          <div className="text-center space-y-1">
            <h2 className="text-lg font-bold tracking-tight">Nexus Sistema de Gerenciamento</h2>
            <p className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
              <Loader2 className="size-3.5 animate-spin text-accent" />
              Verificando credenciais de acesso seguro...
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  return <>{children}</>;
}
