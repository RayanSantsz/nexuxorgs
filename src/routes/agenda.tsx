import { useState, useMemo } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  CalendarDays,
  Clock,
  Plus,
  ChevronLeft,
  ChevronRight,
  Trash2,
  Calendar as CalendarIcon,
  ExternalLink,
  RefreshCw,
  Loader2,
  Download,
} from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/store";
import { useUI } from "@/components/ui-context";
import { useGoogleCalendar } from "@/lib/google-calendar-context";
import { GoogleCalendarDialog } from "@/components/google-calendar-dialog";
import { fullDate, shortDate } from "@/lib/format";
import type { CalendarEvent } from "@/lib/types";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/agenda")({
  component: AgendaPage,
});

type AgendaView = "day" | "week" | "month";

const KIND_COLORS: Record<CalendarEvent["kind"], { bg: string; text: string }> = {
  meeting: { bg: "bg-blue-500/10 border-blue-500/30", text: "text-blue-500" },
  review: { bg: "bg-purple-500/10 border-purple-500/30", text: "text-purple-500" },
  delivery: { bg: "bg-success-soft border-success/30", text: "text-success" },
  focus: { bg: "bg-warning-soft border-warning/30", text: "text-warning" },
};

function AgendaPage() {
  const { data, deleteEvent, updateEvent } = useStore();
  const { openCreate } = useUI();
  const {
    isConnected,
    connectedEmail,
    deleteEventFromGoogle,
    syncAllEvents,
    isSyncing,
    buildWebUrl,
  } = useGoogleCalendar();

  const [calendarDialogOpen, setCalendarDialogOpen] = useState(false);
  const [view, setView] = useState<AgendaView>("day");
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());

  const clientMap = useMemo(() => {
    return new Map(data.clients.map((c) => [c.id, c]));
  }, [data.clients]);

  const projectMap = useMemo(() => {
    return new Map(data.projects.map((p) => [p.id, p]));
  }, [data.projects]);

  const handleSyncAll = async () => {
    await syncAllEvents(data.events, clientMap, projectMap, (id, gId, gLink) => {
      updateEvent(id, { googleEventId: gId, googleHtmlLink: gLink });
    });
  };

  const handleDeleteEvent = async (evt: CalendarEvent) => {
    const msg =
      isConnected && evt.googleEventId
        ? `Remover "${evt.title}" da sua agenda? Ele também será removido do seu Google Calendar.`
        : `Remover "${evt.title}" da agenda?`;
    if (!window.confirm(msg)) return;

    deleteEvent(evt.id);

    if (isConnected && evt.googleEventId) {
      try {
        const removed = await deleteEventFromGoogle(evt.googleEventId);
        if (removed) {
          toast.success("Evento removido da sua Agenda e do Google Calendar.");
        } else {
          toast.success("Evento removido da Agenda.");
        }
      } catch (err) {
        console.error("Erro ao deletar do Google Calendar:", err);
        toast.success("Evento removido da Agenda.");
      }
    } else {
      toast.success("Evento removido com sucesso.");
    }
  };

  const handleExportIcs = () => {
    if (data.events.length === 0) {
      toast.info("Nenhum evento agendado para exportar.");
      return;
    }

    const formatIcsDate = (d: Date): string => {
      const pad = (n: number) => String(n).padStart(2, "0");
      return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(
        d.getUTCHours(),
      )}${pad(d.getUTCMinutes())}00Z`;
    };

    const nowStr = formatIcsDate(new Date());

    const icsLines = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Nexus//Sistema de Gerenciamento//PT-BR",
      "CALSCALE:GREGORIAN",
      "METHOD:PUBLISH",
    ];

    for (const evt of data.events) {
      const [h, m] = (evt.time || "09:00").split(":").map(Number);
      const start = new Date(`${evt.date}T00:00:00`);
      start.setHours(h || 9, m || 0, 0, 0);
      const end = new Date(start.getTime() + (evt.durationMin || 30) * 60 * 1000);

      const client = evt.clientId ? clientMap.get(evt.clientId) : null;
      const project = evt.projectId ? projectMap.get(evt.projectId) : null;

      const desc = [
        `Tipo: ${evt.kind.toUpperCase()}`,
        client ? `Cliente: ${client.company}` : "",
        project ? `Projeto: ${project.name}` : "",
      ]
        .filter(Boolean)
        .join("\\n");

      icsLines.push("BEGIN:VEVENT");
      icsLines.push(`UID:${evt.id}@nexus.system`);
      icsLines.push(`DTSTAMP:${nowStr}`);
      icsLines.push(`DTSTART:${formatIcsDate(start)}`);
      icsLines.push(`DTEND:${formatIcsDate(end)}`);
      icsLines.push(`SUMMARY:${evt.title.replace(/\n/g, " ")}`);
      if (desc) icsLines.push(`DESCRIPTION:${desc}`);
      icsLines.push("END:VEVENT");
    }

    icsLines.push("END:VCALENDAR");

    const blob = new Blob([icsLines.join("\r\n")], {
      type: "text/calendar;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `nexus_agenda_${new Date().toISOString().slice(0, 10)}.ics`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success(
      "Agenda exportada com sucesso (.ics)! Compatível com Google Calendar, Apple e Outlook.",
    );
  };

  const selectedDateStr = selectedDate.toISOString().slice(0, 10);

  // Filter events for selected day
  const dayEvents = useMemo(() => {
    return data.events
      .filter((e) => e.date === selectedDateStr)
      .sort((a, b) => a.time.localeCompare(b.time));
  }, [data.events, selectedDateStr]);

  // Navigate dates
  const handleNav = (direction: "prev" | "next" | "today") => {
    if (direction === "today") {
      setSelectedDate(new Date());
      return;
    }
    const offset = direction === "next" ? 1 : -1;
    const newDate = new Date(selectedDate);
    if (view === "day") {
      newDate.setDate(newDate.getDate() + offset);
    } else if (view === "week") {
      newDate.setDate(newDate.getDate() + offset * 7);
    } else {
      newDate.setMonth(newDate.getMonth() + offset);
    }
    setSelectedDate(newDate);
  };

  // Week days
  const weekDays = useMemo(() => {
    const startOfWeek = new Date(selectedDate);
    const day = startOfWeek.getDay();
    startOfWeek.setDate(startOfWeek.getDate() - day);

    return Array.from({ length: 7 }).map((_, i) => {
      const d = new Date(startOfWeek);
      d.setDate(d.getDate() + i);
      const iso = d.toISOString().slice(0, 10);
      return {
        date: d,
        iso,
        events: data.events.filter((e) => e.date === iso),
      };
    });
  }, [selectedDate, data.events]);

  const VIEW_LABELS: Record<AgendaView, string> = {
    day: "Dia",
    week: "Semana",
    month: "Mês",
  };

  const KIND_LABELS: Record<CalendarEvent["kind"], string> = {
    meeting: "Reunião",
    review: "Revisão",
    delivery: "Entrega",
    focus: "Foco",
  };

  return (
    <div className="space-y-6 pb-12 animate-in fade-in-50 duration-300">
      {/* Top Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Cronograma • Calendário
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Agenda
          </h1>
          <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">
            Reuniões, marcos de projetos, entregas de clientes e blocos de foco profundo.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {/* View switcher */}
          <div className="flex items-center rounded-xl bg-surface-muted p-1 text-xs">
            {(["day", "week", "month"] as AgendaView[]).map((v) => (
              <button
                key={v}
                onClick={() => setView(v)}
                className={`rounded-lg px-3 py-1 font-medium transition-all ${
                  view === v
                    ? "bg-card text-foreground shadow-sm font-semibold"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {VIEW_LABELS[v]}
              </button>
            ))}
          </div>

          <Button
            onClick={() => openCreate("event")}
            className="rounded-full bg-ink px-4 text-xs font-semibold text-ink-foreground shadow-sm hover:opacity-90"
          >
            <Plus className="size-3.5 mr-1.5 stroke-[2.5]" />
            Novo Evento
          </Button>
        </div>
      </div>

      {/* Google Calendar Status Bar */}
      <div className="surface-card p-4 flex flex-wrap items-center justify-between gap-3 border-border">
        <div className="flex items-center gap-3">
          <div className="flex size-9 items-center justify-center rounded-xl bg-card border border-border shadow-xs text-accent">
            <CalendarIcon className="size-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-foreground">Google Calendar</span>
              {isConnected ? (
                <span className="flex items-center gap-1 rounded-full bg-success/20 px-2 py-0.5 text-[10px] font-bold text-success">
                  <span className="size-1.5 rounded-full bg-success animate-pulse" />
                  Conectado
                </span>
              ) : (
                <span className="rounded-full bg-surface-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
                  Desconectado
                </span>
              )}
            </div>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              {isConnected
                ? `Sincronizado com ${connectedEmail || "sua conta Google"} • Adicione ou remova eventos em tempo real.`
                : "Conecte sua conta do Google para refletir reuniões e entregas automaticamente no Google Calendar."}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {isConnected ? (
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleSyncAll}
                disabled={isSyncing}
                className="h-8 rounded-xl text-xs font-semibold border-border bg-card hover:bg-secondary"
              >
                {isSyncing ? (
                  <Loader2 className="size-3.5 mr-1.5 animate-spin" />
                ) : (
                  <RefreshCw className="size-3.5 mr-1.5" />
                )}
                Sincronizar Tudo
              </Button>

              <Button
                type="button"
                variant="outline"
                size="sm"
                asChild
                className="h-8 rounded-xl text-xs font-semibold border-border bg-card hover:bg-secondary"
              >
                <a href="https://calendar.google.com" target="_blank" rel="noreferrer noopener">
                  <ExternalLink className="size-3.5 mr-1.5" />
                  Abrir Google
                </a>
              </Button>

              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setCalendarDialogOpen(true)}
                className="h-8 rounded-xl text-xs text-muted-foreground hover:text-foreground"
              >
                Configurar
              </Button>
            </>
          ) : (
            <Button
              type="button"
              size="sm"
              onClick={() => setCalendarDialogOpen(true)}
              className="h-8 rounded-xl bg-ink text-ink-foreground text-xs font-semibold shadow-sm hover:opacity-90"
            >
              <CalendarIcon className="size-3.5 mr-1.5" />
              Conectar Google Calendar
            </Button>
          )}

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleExportIcs}
            className="h-8 rounded-xl text-xs font-semibold border-border bg-card hover:bg-secondary gap-1.5"
            title="Exportar agenda como arquivo iCalendar (.ics)"
          >
            <Download className="size-3.5" />
            <span className="hidden sm:inline">Exportar .ics</span>
          </Button>
        </div>
      </div>

      {/* Date Navigation Strip */}
      <div className="surface-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => handleNav("prev")}
            aria-label="Período anterior"
            className="flex size-8 items-center justify-center rounded-xl border border-border bg-card text-muted-foreground hover:text-foreground hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ChevronLeft className="size-4" />
          </button>
          <button
            type="button"
            onClick={() => handleNav("today")}
            aria-label="Ir para hoje"
            className="h-8 rounded-xl border border-border bg-card px-3 text-xs font-semibold text-foreground hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Hoje
          </button>
          <button
            type="button"
            onClick={() => handleNav("next")}
            aria-label="Próximo período"
            className="flex size-8 items-center justify-center rounded-xl border border-border bg-card text-muted-foreground hover:text-foreground hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ChevronRight className="size-4" />
          </button>

          <span className="ml-2 text-sm font-bold text-foreground capitalize">
            {view === "day"
              ? fullDate(selectedDateStr)
              : selectedDate.toLocaleDateString("pt-BR", { month: "long", year: "numeric" })}
          </span>
        </div>

        {/* Legend */}
        <div className="flex items-center gap-3 text-[11px] text-muted-foreground flex-wrap">
          <span className="flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-blue-500" /> Reunião
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-purple-500" /> Revisão
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-success" /> Entrega
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-warning" /> Foco
          </span>
        </div>
      </div>

      {/* VIEW 1: Day View */}
      {view === "day" && (
        <div className="surface-card p-4 sm:p-6">
          <h2 className="text-base font-semibold tracking-tight mb-4">
            Eventos Agendados ({dayEvents.length})
          </h2>

          {dayEvents.length === 0 ? (
            <div className="py-12 text-center text-xs text-muted-foreground">
              Nenhum evento agendado para {shortDate(selectedDateStr)}.
            </div>
          ) : (
            <div className="space-y-3">
              {dayEvents.map((evt) => {
                const client = evt.clientId ? clientMap.get(evt.clientId) : null;
                const project = evt.projectId ? projectMap.get(evt.projectId) : null;
                const color = KIND_COLORS[evt.kind];

                return (
                  <div
                    key={evt.id}
                    className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border p-4 transition-all ${color.bg}`}
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="rounded-xl bg-card border border-border/80 px-2.5 py-1.5 text-center shadow-xs shrink-0">
                        <span className="numeric text-sm font-extrabold text-foreground block">
                          {evt.time}
                        </span>
                        <span className="text-[10px] text-muted-foreground">
                          {evt.durationMin}m
                        </span>
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-bold text-foreground text-sm">{evt.title}</h3>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${color.text} bg-card`}
                          >
                            {KIND_LABELS[evt.kind]}
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground mt-0.5 truncate">
                          {client && `${client.company} • `}
                          {project && `${project.name}`}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-end sm:self-center">
                      {/* Google Calendar Link / Sync */}
                      {evt.googleHtmlLink ? (
                        <a
                          href={evt.googleHtmlLink}
                          target="_blank"
                          rel="noreferrer noopener"
                          className="flex items-center gap-1 rounded-xl border border-border bg-card px-2.5 py-1 text-[11px] font-medium text-foreground hover:bg-secondary transition-colors"
                          title="Abrir no Google Calendar"
                        >
                          <ExternalLink className="size-3 text-accent" />
                          <span className="hidden sm:inline">Google Calendar</span>
                        </a>
                      ) : (
                        <a
                          href={buildWebUrl(evt, client?.company || client?.name, project?.name)}
                          target="_blank"
                          rel="noreferrer noopener"
                          className="flex items-center gap-1 rounded-xl border border-border bg-card px-2.5 py-1 text-[11px] font-medium text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
                          title="Abrir ou adicionar no Google Calendar"
                        >
                          <CalendarIcon className="size-3 text-muted-foreground" />
                          <span className="hidden sm:inline">Abrir no Google</span>
                        </a>
                      )}

                      <button
                        onClick={() => handleDeleteEvent(evt)}
                        className="text-muted-foreground hover:text-danger p-1.5 rounded-xl hover:bg-danger-soft/20 transition-colors"
                        title={
                          isConnected && evt.googleEventId
                            ? "Remover do sistema e do Google Calendar"
                            : "Remover evento"
                        }
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* VIEW 2: Week View */}
      {view === "week" && (
        <div className="grid grid-cols-1 sm:grid-cols-7 gap-3">
          {weekDays.map((w, idx) => {
            const isSelected = w.iso === selectedDateStr;
            const isToday = w.iso === new Date().toISOString().slice(0, 10);

            return (
              <div
                key={idx}
                onClick={() => setSelectedDate(w.date)}
                className={`surface-card p-3 flex flex-col justify-between min-h-[120px] sm:min-h-[350px] cursor-pointer transition-all ${
                  isSelected ? "ring-2 ring-accent" : ""
                }`}
              >
                <div className="border-b border-border pb-2 mb-2 flex items-center justify-between">
                  <div>
                    <span className="text-[11px] font-semibold text-muted-foreground uppercase block">
                      {w.date.toLocaleDateString("pt-BR", { weekday: "short" })}
                    </span>
                    <span
                      className={`numeric font-extrabold text-sm ${
                        isToday ? "text-accent font-black" : "text-foreground"
                      }`}
                    >
                      {w.date.getDate()}
                    </span>
                  </div>
                  {w.events.length > 0 && (
                    <span className="rounded-full bg-surface-muted px-1.5 py-0.5 text-[10px] font-bold text-muted-foreground">
                      {w.events.length}
                    </span>
                  )}
                </div>

                <div className="space-y-1.5 flex-1">
                  {w.events.map((e) => {
                    const color = KIND_COLORS[e.kind];
                    return (
                      <div key={e.id} className={`rounded-xl border p-2 text-[11px] ${color.bg}`}>
                        <p className="font-bold text-foreground truncate">{e.title}</p>
                        <p className="text-[10px] text-muted-foreground">{e.time}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* VIEW 3: Month View */}
      {view === "month" && (
        <div className="surface-card p-3 sm:p-6">
          <div className="grid grid-cols-7 gap-1 sm:gap-2 text-center text-[11px] sm:text-xs font-bold text-muted-foreground mb-3">
            {["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"].map((day) => (
              <div key={day} className="py-1">
                {day}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1 sm:gap-2">
            {Array.from({ length: 35 }).map((_, i) => {
              const dayNum = (i % 31) + 1;
              const hasEvents = dayNum % 3 === 0;

              return (
                <div
                  key={i}
                  className="h-14 sm:h-20 rounded-xl sm:rounded-2xl border border-border/70 p-1.5 sm:p-2 flex flex-col justify-between hover:bg-secondary/40 transition-colors"
                >
                  <span className="text-[10px] sm:text-xs font-semibold text-muted-foreground">
                    {dayNum}
                  </span>
                  {hasEvents && (
                    <div className="flex gap-1">
                      <span className="size-1.5 rounded-full bg-accent" />
                      <span className="size-1.5 rounded-full bg-success" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Modal de Conexão com Google Calendar */}
      <GoogleCalendarDialog open={calendarDialogOpen} onOpenChange={setCalendarDialogOpen} />
    </div>
  );
}
