import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from "react";
import { toast } from "sonner";
import type { CalendarEvent, Client, Project } from "./types";
import {
  getGoogleCalendarSession,
  saveGoogleCalendarSession,
  clearGoogleCalendarSession,
  getGoogleClientId,
  isGoogleClientIdValid,
  setGoogleClientId as persistGoogleClientId,
  requestGoogleCalendarToken,
  createGoogleCalendarEvent,
  deleteGoogleCalendarEvent,
  buildGoogleCalendarWebUrl,
} from "./google-calendar";

export interface GoogleCalendarContextType {
  isConnected: boolean;
  connectedEmail: string | null;
  clientId: string;
  hasConfiguredClientId: boolean;
  setClientId: (id: string) => void;
  isSyncing: boolean;
  connect: (clientIdOverride?: string) => Promise<{ success: boolean; error?: string }>;
  disconnect: () => void;
  syncEventToGoogle: (
    event: CalendarEvent,
    clientName?: string,
    projectName?: string,
  ) => Promise<{ googleEventId: string; googleHtmlLink: string } | null>;
  deleteEventFromGoogle: (googleEventId: string) => Promise<boolean>;
  syncAllEvents: (
    events: CalendarEvent[],
    clientMap?: Map<string, Client>,
    projectMap?: Map<string, Project>,
    onEventSynced?: (id: string, googleEventId: string, googleHtmlLink: string) => void,
  ) => Promise<{ synced: number; failed: number }>;
  buildWebUrl: (event: CalendarEvent, clientName?: string, projectName?: string) => string;
}

const GoogleCalendarContext = createContext<GoogleCalendarContextType | null>(null);

export function GoogleCalendarProvider({ children }: { children: ReactNode }) {
  const [isConnected, setIsConnected] = useState<boolean>(false);
  const [connectedEmail, setConnectedEmail] = useState<string | null>(null);
  const [clientId, setClientIdState] = useState<string>("");
  const [isSyncing, setIsSyncing] = useState<boolean>(false);

  // Inicializa as configurações locais e mantém o token apenas em memória.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const cid = getGoogleClientId();
    setClientIdState(cid);

    const session = getGoogleCalendarSession();
    if (session) {
      setIsConnected(true);
      setConnectedEmail(session.email || "Conta Google Conectada");
    } else {
      setIsConnected(false);
      setConnectedEmail(null);
    }
  }, []);

  const setClientId = useCallback((id: string) => {
    setClientIdState(id);
    persistGoogleClientId(id);
  }, []);

  const connect = useCallback(
    async (clientIdOverride?: string): Promise<{ success: boolean; error?: string }> => {
      try {
        const idToUse = clientIdOverride || clientId || getGoogleClientId();
        const res = await requestGoogleCalendarToken(idToUse);
        setIsConnected(true);
        setConnectedEmail(res.email || "Conta Google Conectada");
        toast.success(
          res.email
            ? `Google Calendar conectado com sucesso (${res.email})!`
            : "Google Calendar conectado com sucesso!",
        );
        return { success: true };
      } catch (err) {
        const message = err instanceof Error ? err.message : "Falha ao autenticar com Google";
        console.error("Erro na autenticação do Google Calendar:", err);
        toast.error(`Não foi possível conectar ao Google Calendar: ${message}`);
        return { success: false, error: message };
      }
    },
    [clientId],
  );

  const disconnect = useCallback(() => {
    clearGoogleCalendarSession();
    setIsConnected(false);
    setConnectedEmail(null);
    toast.info("Google Calendar desconectado.");
  }, []);

  const syncEventToGoogle = useCallback(
    async (
      event: CalendarEvent,
      clientName?: string,
      projectName?: string,
    ): Promise<{ googleEventId: string; googleHtmlLink: string } | null> => {
      if (!isConnected) return null;

      try {
        const result = await createGoogleCalendarEvent(event, { clientName, projectName });
        return result;
      } catch (err) {
        console.error("Erro ao sincronizar evento com o Google Calendar:", err);
        const msg = err instanceof Error ? err.message : "Erro desconhecido";
        if (msg.includes("expirou")) {
          setIsConnected(false);
          setConnectedEmail(null);
          toast.error(
            "Sua sessão do Google Calendar expirou. Reconecte para manter a sincronização.",
          );
        }
        return null;
      }
    },
    [isConnected],
  );

  const deleteEventFromGoogle = useCallback(async (googleEventId: string): Promise<boolean> => {
    if (!googleEventId) return true;
    try {
      return await deleteGoogleCalendarEvent(googleEventId);
    } catch (err) {
      console.error("Erro ao remover evento do Google Calendar:", err);
      return false;
    }
  }, []);

  const syncAllEvents = useCallback(
    async (
      events: CalendarEvent[],
      clientMap?: Map<string, Client>,
      projectMap?: Map<string, Project>,
      onEventSynced?: (id: string, googleEventId: string, googleHtmlLink: string) => void,
    ): Promise<{ synced: number; failed: number }> => {
      if (!isConnected) {
        toast.error("Conecte sua conta do Google Calendar primeiro.");
        return { synced: 0, failed: 0 };
      }

      setIsSyncing(true);
      let synced = 0;
      let failed = 0;

      for (const evt of events) {
        // Se já está sincronizado, pula
        if (evt.googleEventId) continue;

        try {
          const client = evt.clientId && clientMap ? clientMap.get(evt.clientId) : undefined;
          const project = evt.projectId && projectMap ? projectMap.get(evt.projectId) : undefined;

          const res = await createGoogleCalendarEvent(evt, {
            clientName: client?.company || client?.name,
            projectName: project?.name,
          });

          if (res?.googleEventId) {
            synced++;
            if (onEventSynced) {
              onEventSynced(evt.id, res.googleEventId, res.googleHtmlLink);
            }
          }
        } catch (err) {
          failed++;
          console.error(`Erro ao sincronizar evento ${evt.title}:`, err);
        }
      }

      setIsSyncing(false);

      if (synced > 0) {
        toast.success(`${synced} evento(s) sincronizado(s) com o Google Calendar com sucesso!`);
      } else if (failed > 0) {
        toast.error(`Falha ao sincronizar ${failed} evento(s).`);
      } else {
        toast.info("Todos os eventos já estão sincronizados com o Google Calendar.");
      }

      return { synced, failed };
    },
    [isConnected],
  );

  const buildWebUrl = useCallback(
    (event: CalendarEvent, clientName?: string, projectName?: string): string => {
      return buildGoogleCalendarWebUrl(event, { clientName, projectName });
    },
    [],
  );

  return (
    <GoogleCalendarContext.Provider
      value={{
        isConnected,
        connectedEmail,
        clientId,
        hasConfiguredClientId: isGoogleClientIdValid(clientId),
        setClientId,
        isSyncing,
        connect,
        disconnect,
        syncEventToGoogle,
        deleteEventFromGoogle,
        syncAllEvents,
        buildWebUrl,
      }}
    >
      {children}
    </GoogleCalendarContext.Provider>
  );
}

export function useGoogleCalendar() {
  const ctx = useContext(GoogleCalendarContext);
  if (!ctx) {
    throw new Error("useGoogleCalendar deve ser utilizado dentro de um GoogleCalendarProvider");
  }
  return ctx;
}
