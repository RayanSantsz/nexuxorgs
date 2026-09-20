import { useState } from "react";
import {
  Download,
  Smartphone,
  Laptop,
  Check,
  Share,
  PlusSquare,
  ArrowUpRight,
  X,
} from "lucide-react";
import { usePWA } from "@/lib/pwa-context";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

interface PWAInstallDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function PWAInstallDialog({ open, onOpenChange }: PWAInstallDialogProps) {
  const { canInstall, isInstalled, isIOS, installApp } = usePWA();
  const [installing, setInstalling] = useState(false);

  const handleInstall = async () => {
    setInstalling(true);
    try {
      const success = await installApp();
      if (success) {
        onOpenChange(false);
      }
    } finally {
      setInstalling(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md border-border bg-card/95 backdrop-blur-xl p-6">
        <DialogHeader className="text-left space-y-2">
          <div className="flex items-center gap-3">
            <div className="size-11 rounded-2xl bg-gradient-to-tr from-cyan-500/20 via-blue-500/20 to-violet-500/20 border border-blue-500/30 flex items-center justify-center p-2 shadow-inner">
              <img
                src="/icons/icon-192.png"
                alt="Nexus OS"
                className="size-full object-contain"
                width="44"
                height="44"
              />
            </div>
            <div>
              <DialogTitle className="text-lg font-bold tracking-tight text-foreground">
                Nexus Sistema de Gerenciamento
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                Instale como aplicativo nativo no seu dispositivo
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {isInstalled ? (
          <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs text-foreground space-y-2">
            <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 font-semibold">
              <Check className="size-4" />
              Aplicativo Já Instalado
            </div>
            <p className="text-muted-foreground text-[11px] leading-relaxed">
              O Nexus Sistema de Gerenciamento já está configurado e pronto na sua tela inicial ou
              barra de tarefas com suporte a uso offline integral.
            </p>
          </div>
        ) : isIOS ? (
          /* iOS Instructions */
          <div className="space-y-4 text-xs">
            <div className="rounded-2xl border border-border bg-background/50 p-4 space-y-3">
              <p className="font-semibold text-foreground flex items-center gap-2">
                <Smartphone className="size-4 text-primary" />
                Como instalar no iPhone / iPad:
              </p>
              <ol className="space-y-2 text-[11px] text-muted-foreground list-decimal list-inside leading-relaxed">
                <li>
                  Toque no botão <strong className="text-foreground">Compartilhar</strong> (ícone de
                  quadrado com seta para cima na barra do Safari).
                </li>
                <li>
                  Role as opções e toque em{" "}
                  <strong className="text-foreground">Adicionar à Tela de Início</strong>.
                </li>
                <li>
                  Toque em <strong className="text-foreground">Adicionar</strong> no canto superior
                  direito para confirmar.
                </li>
              </ol>
            </div>

            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <div className="rounded-xl border border-border p-2.5 bg-secondary/30">
                <p className="font-medium text-foreground">⚡ Acesso Instantâneo</p>
                <p className="text-muted-foreground text-[10px] mt-0.5">
                  Sem barra de URL do navegador
                </p>
              </div>
              <div className="rounded-xl border border-border p-2.5 bg-secondary/30">
                <p className="font-medium text-foreground">🛡️ 100% Offline</p>
                <p className="text-muted-foreground text-[10px] mt-0.5">Funciona mesmo sem sinal</p>
              </div>
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={() => onOpenChange(false)}
              className="w-full rounded-xl text-xs font-semibold"
            >
              Entendido
            </Button>
          </div>
        ) : (
          /* Android, Chrome, Edge, Desktop Install */
          <div className="space-y-4 text-xs">
            <div className="space-y-2.5">
              <div className="flex items-start gap-2.5 rounded-xl border border-border/80 bg-background/40 p-3">
                <div className="size-6 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0 mt-0.5">
                  <Smartphone className="size-3.5" />
                </div>
                <div>
                  <p className="font-semibold text-foreground text-xs">Experiência de App Nativo</p>
                  <p className="text-muted-foreground text-[11px] mt-0.5 leading-relaxed">
                    Executa em tela cheia, com inicialização ultra rápida e fluidez incomparável.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5 rounded-xl border border-border/80 bg-background/40 p-3">
                <div className="size-6 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0 mt-0.5">
                  <Laptop className="size-3.5" />
                </div>
                <div>
                  <p className="font-semibold text-foreground text-xs">
                    Resiliência e Cache Offline
                  </p>
                  <p className="text-muted-foreground text-[11px] mt-0.5 leading-relaxed">
                    Acesse projetos, tarefas e finanças mesmo em viagens ou sem rede celular.
                  </p>
                </div>
              </div>
            </div>

            <div className="flex gap-2 pt-1">
              <Button
                variant="outline"
                size="sm"
                onClick={() => onOpenChange(false)}
                className="flex-1 rounded-xl text-xs font-semibold"
              >
                Agora não
              </Button>
              <Button
                size="sm"
                onClick={handleInstall}
                disabled={installing || !canInstall}
                className="flex-1 rounded-xl bg-primary text-primary-foreground text-xs font-semibold shadow-sm hover:opacity-90 flex items-center justify-center gap-1.5"
              >
                <Download className="size-3.5" />
                {installing ? "Instalando..." : "Instalar Agora"}
              </Button>
            </div>

            {!canInstall && (
              <p className="text-center text-[10px] text-muted-foreground">
                Se o botão não disparar, use o menu do navegador (⋮ ou ⚙️) e selecione "Instalar
                Nexus Sistema de Gerenciamento".
              </p>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
