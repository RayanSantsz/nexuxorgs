import { useEffect, useMemo, useState, type DragEvent, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowUpRight,
  BriefcaseBusiness,
  Check,
  ChevronRight,
  CircleAlert,
  Clock3,
  ExternalLink,
  Globe2,
  GripVertical,
  LayoutGrid,
  MapPin,
  Mail,
  MessageCircle,
  MessageSquareText,
  Pencil,
  Phone,
  Plus,
  Search,
  Send,
  Sparkles,
  Star,
  Trash2,
  Users,
  SlidersHorizontal,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/lib/auth-context";
import {
  getGooglePlaceDetails,
  classifyWebsiteUrl,
  placeWebsiteKind,
  placesErrorMessage,
  searchGooglePlaces,
  type GooglePlaceResult,
} from "@/lib/google-places";
import { useStore } from "@/lib/store";
import type { Client, MessageTemplate, Prospect, ProspectStage } from "@/lib/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/prospecting")({
  component: ProspectingPage,
});

type WorkspaceTab = "search" | "pipeline" | "templates";
type WebsiteFilter = "all" | "with_site" | "without_site";
type SearchRequest = {
  query: string;
  location: string;
  radiusMeters: number;
};

const DEFAULT_RADIUS_KM = 5;
const MIN_RADIUS_KM = 0.1;
const MAX_RADIUS_KM = 50;

const STAGES: Array<{ id: ProspectStage; label: string; short: string; tone: string }> = [
  { id: "new", label: "Novos", short: "Novos", tone: "bg-slate-500" },
  { id: "researching", label: "Em análise", short: "Análise", tone: "bg-blue-500" },
  { id: "contacted", label: "Contato feito", short: "Contato", tone: "bg-violet-500" },
  { id: "responded", label: "Respondeu", short: "Respondeu", tone: "bg-amber-500" },
  { id: "qualified", label: "Qualificado", short: "Qualificado", tone: "bg-cyan-500" },
  { id: "proposal", label: "Proposta", short: "Proposta", tone: "bg-orange-500" },
  { id: "won", label: "Fechado", short: "Fechado", tone: "bg-emerald-500" },
  { id: "lost", label: "Sem fit", short: "Sem fit", tone: "bg-rose-500" },
];

const DEFAULT_TEMPLATE = {
  name: "",
  body: "Olá, {empresa}! Encontrei o trabalho de vocês e acredito que posso ajudar a melhorar a presença digital. Posso te mostrar algumas ideias?",
};

function displayCategory(value: string): string {
  return value
    .split(" ")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function formatRadius(value: number): string {
  return new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 }).format(value);
}

function normalizePhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 10 || digits.length === 11) return `55${digits}`;
  return digits;
}

function whatsAppUrl(phone: string, message: string): string | null {
  const normalized = normalizePhone(phone);
  if (normalized.length < 10) return null;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}

function templateMessage(
  template: MessageTemplate | undefined,
  place: GooglePlaceResult | undefined,
) {
  if (!template || !place) return "";
  return template.body
    .replaceAll("{empresa}", place.name)
    .replaceAll("{categoria}", displayCategory(place.category))
    .replaceAll("{endereco}", place.address);
}

function shortAddress(address: string): string {
  return address.split(",").slice(0, 2).join(",");
}

function websiteLabel(place: GooglePlaceResult): string {
  const kind = placeWebsiteKind(place);
  return kind === "business" ? "Tem site" : kind === "social" ? "Rede social" : "Sem site";
}

function websiteFilterMatches(kind: ReturnType<typeof classifyWebsiteUrl>, filter: WebsiteFilter) {
  if (filter === "all") return true;
  if (filter === "with_site") return kind === "business";
  return kind !== "business";
}

function prospectWebsiteKind(
  prospect: Prospect,
  places: Map<string, GooglePlaceResult>,
): ReturnType<typeof classifyWebsiteUrl> {
  const place = places.get(prospect.placeId);
  if (place) return placeWebsiteKind(place);
  return prospect.tags.includes("tem site") ? "business" : "none";
}

function PlaceMeta({ place }: { place: GooglePlaceResult }) {
  return (
    <div className="space-y-2 text-xs text-muted-foreground">
      <div className="flex items-start gap-2">
        <MapPin className="mt-0.5 size-3.5 shrink-0 text-accent" />
        <span className="min-w-0 break-words line-clamp-2">{shortAddress(place.address)}</span>
      </div>
      {place.phone ? (
        <div className="flex items-center gap-2">
          <Phone className="size-3.5 shrink-0 text-accent" />
          <span className="min-w-0 break-words">{place.phone}</span>
        </div>
      ) : null}
    </div>
  );
}

function PlaceCard({
  place,
  imported,
  selected,
  onToggle,
  onImport,
  onView,
}: {
  place: GooglePlaceResult;
  imported: boolean;
  selected: boolean;
  onToggle: () => void;
  onImport: () => void;
  onView: () => void;
}) {
  return (
    <article
      className={cn(
        "surface-card group flex w-full min-w-0 min-h-[272px] flex-col justify-between p-5 transition-colors hover:border-accent/40",
        selected && "border-accent ring-1 ring-accent/40",
      )}
    >
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <input
              type="checkbox"
              checked={selected}
              disabled={imported}
              onChange={onToggle}
              aria-label={`Selecionar ${place.name} para importação`}
              className="size-4 shrink-0 accent-[hsl(var(--accent))]"
            />
            <div className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-accent-soft text-accent">
              <BriefcaseBusiness className="size-5" />
            </div>
            <div className="min-w-0">
              <h3 className="truncate text-sm font-bold text-foreground" title={place.name}>
                {place.name}
              </h3>
              <p className="truncate text-xs capitalize text-muted-foreground">
                {displayCategory(place.category)}
              </p>
            </div>
          </div>
          {place.rating ? (
            <span className="flex shrink-0 items-center gap-1 rounded-full bg-warning/10 px-2 py-1 text-[10px] font-bold text-warning">
              <Star className="size-3 fill-current" /> {place.rating.toFixed(1)}
            </span>
          ) : null}
        </div>
        <div className="mt-5">
          <PlaceMeta place={place} />
          <div className="mt-4 flex flex-wrap gap-1.5">
            <span className="rounded-full bg-surface-muted px-2 py-1 text-[10px] font-semibold text-muted-foreground">
              {websiteLabel(place)}
            </span>
            {place.reviewCount ? (
              <span className="rounded-full bg-surface-muted px-2 py-1 text-[10px] font-semibold text-muted-foreground">
                {place.reviewCount} avaliações
              </span>
            ) : null}
          </div>
        </div>
      </div>
      <div className="mt-5 flex items-center gap-2 border-t border-border pt-4">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onView}
          className="h-9 min-w-0 flex-1 rounded-full text-xs font-semibold"
        >
          Visualizar <ChevronRight className="ml-1 size-3.5" />
        </Button>
        <Button
          type="button"
          size="sm"
          onClick={onImport}
          disabled={imported}
          className={cn(
            "h-9 rounded-full px-3 text-xs font-semibold",
            imported
              ? "bg-success/10 text-success hover:bg-success/10"
              : "bg-ink text-ink-foreground hover:opacity-90",
          )}
        >
          {imported ? <Check className="size-3.5" /> : <Plus className="size-3.5" />}
          <span className="sr-only">{imported ? "Importado" : "Importar"}</span>
        </Button>
      </div>
    </article>
  );
}

function PlaceDetailsDialog({
  place,
  open,
  onOpenChange,
  onImport,
  imported,
  templates,
}: {
  place: GooglePlaceResult | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onImport: () => void;
  imported: boolean;
  templates: MessageTemplate[];
}) {
  const [selectedTemplateId, setSelectedTemplateId] = useState(templates[0]?.id || "");
  const template = templates.find((item) => item.id === selectedTemplateId) || templates[0];
  const message = templateMessage(template, place || undefined);

  useEffect(() => {
    if (open) setSelectedTemplateId(templates[0]?.id || "");
  }, [open, templates]);

  if (!place) return null;
  const whatsapp = whatsAppUrl(place.phone, message);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-1rem)] max-w-2xl gap-0 overflow-y-auto p-0">
        <div className="border-b border-border bg-surface-muted/35 p-6 sm:p-7">
          <div className="flex items-start justify-between gap-4 pr-5">
            <div className="flex min-w-0 items-start gap-3">
              <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-accent-soft text-accent">
                <MapPin className="size-5" />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-accent">
                  Google Maps
                </p>
                <DialogTitle className="mt-1 truncate text-xl font-black tracking-tight">
                  {place.name}
                </DialogTitle>
                <DialogDescription className="mt-1 capitalize">
                  {displayCategory(place.category)}
                </DialogDescription>
              </div>
            </div>
          </div>
        </div>
        <div className="grid gap-6 p-6 sm:grid-cols-[1fr_0.85fr] sm:p-7">
          <div className="space-y-5">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl bg-surface-muted/60 p-3.5">
                <MapPin className="size-4 text-accent" />
                <p className="mt-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Endereço
                </p>
                <p className="mt-1 text-xs leading-5 text-foreground">{place.address}</p>
              </div>
              <div className="rounded-2xl bg-surface-muted/60 p-3.5">
                <Phone className="size-4 text-accent" />
                <p className="mt-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Telefone
                </p>
                <p className="mt-1 text-xs leading-5 text-foreground">
                  {place.phone || "Não informado"}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {place.rating ? (
                <span className="rounded-full bg-warning/10 px-2.5 py-1 text-[11px] font-semibold text-warning">
                  <Star className="mr-1 inline size-3 fill-current" />
                  {place.rating.toFixed(1)} de 5
                </span>
              ) : null}
              {place.reviewCount ? (
                <span className="rounded-full bg-surface-muted px-2.5 py-1 text-[11px] font-semibold text-muted-foreground">
                  {place.reviewCount} avaliações
                </span>
              ) : null}
              <span className="rounded-full bg-surface-muted px-2.5 py-1 text-[11px] font-semibold text-muted-foreground">
                {placeWebsiteKind(place) === "business"
                  ? "Website encontrado"
                  : placeWebsiteKind(place) === "social"
                    ? "Rede social"
                    : "Sem website"}
              </span>
            </div>
            {place.openingHours.length > 0 ? (
              <div>
                <p className="mb-2 flex items-center gap-2 text-xs font-bold text-foreground">
                  <Clock3 className="size-3.5 text-accent" /> Horário de funcionamento
                </p>
                <div className="space-y-1 text-xs text-muted-foreground">
                  {place.openingHours.map((hour) => (
                    <p key={hour}>{hour}</p>
                  ))}
                </div>
              </div>
            ) : null}
            <div className="flex flex-wrap gap-2">
              <a
                href={place.mapsUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border px-3 text-xs font-semibold text-foreground transition-colors hover:bg-secondary"
              >
                Abrir no Google Maps <ExternalLink className="size-3.5" />
              </a>
              {placeWebsiteKind(place) !== "none" ? (
                <a
                  href={place.website}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border px-3 text-xs font-semibold text-foreground transition-colors hover:bg-secondary"
                >
                  <Globe2 className="size-3.5" />
                  {placeWebsiteKind(place) === "social" ? "Perfil social" : "Site"}{" "}
                  <ExternalLink className="size-3.5" />
                </a>
              ) : null}
            </div>
          </div>
          <div className="rounded-2xl border border-border bg-surface-muted/35 p-4">
            <div className="flex items-center gap-2">
              <MessageCircle className="size-4 text-success" />
              <p className="text-xs font-bold text-foreground">Contato rápido</p>
            </div>
            <p className="mt-2 text-xs leading-5 text-muted-foreground">
              Use um modelo editável para iniciar a conversa pelo WhatsApp.
            </p>
            <Label className="mt-4 block text-[11px]">Modelo de mensagem</Label>
            <select
              value={selectedTemplateId}
              onChange={(event) => setSelectedTemplateId(event.target.value)}
              className="mt-1.5 h-9 w-full rounded-xl border border-border bg-background px-3 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
            >
              {templates.length === 0 ? (
                <option value="">Nenhum modelo criado</option>
              ) : (
                templates.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))
              )}
            </select>
            <div className="mt-3 min-h-28 rounded-xl border border-border bg-background p-3 text-xs leading-5 text-muted-foreground">
              {message || "Crie um modelo na aba Mensagens para gerar o texto automaticamente."}
            </div>
            <div className="mt-3 flex gap-2">
              {whatsapp ? (
                <a
                  href={whatsapp}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full bg-[#25D366] px-3 text-xs font-bold text-white hover:brightness-95"
                >
                  <Send className="size-3.5" /> WhatsApp
                </a>
              ) : (
                <span className="flex h-9 flex-1 items-center justify-center rounded-full bg-secondary px-3 text-center text-[11px] font-semibold text-muted-foreground">
                  Telefone não disponível
                </span>
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onImport}
                disabled={imported}
                className="h-9 rounded-full text-xs"
              >
                {imported ? (
                  <Check className="size-3.5 text-success" />
                ) : (
                  <>
                    <Plus className="size-3.5" /> Importar
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 border-t border-border px-6 py-3.5 text-[10px] text-muted-foreground sm:px-7">
          <MapPin className="size-3 shrink-0" /> Google Maps
        </div>
      </DialogContent>
    </Dialog>
  );
}

function ProspectEditorDialog({
  prospect,
  place,
  client,
  open,
  onOpenChange,
  onSave,
  onUpdateClient,
  onDelete,
  onWhatsApp,
  onMarkContacted,
}: {
  prospect: Prospect | null;
  place: GooglePlaceResult | undefined;
  client: Client | undefined;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (patch: Partial<Prospect>) => void;
  onUpdateClient: (id: string, patch: Partial<Client>) => void;
  onDelete: () => void;
  onWhatsApp: () => void;
  onMarkContacted: () => void;
}) {
  const [stage, setStage] = useState<ProspectStage>("new");
  const [notes, setNotes] = useState("");
  const [tags, setTags] = useState("");
  const [nextActionAt, setNextActionAt] = useState("");
  const [email, setEmail] = useState("");

  useEffect(() => {
    if (!prospect) return;
    setStage(prospect.stage);
    setNotes(prospect.notes);
    setTags(prospect.tags.join(", "));
    setNextActionAt(prospect.nextActionAt?.slice(0, 10) || "");
    setEmail(client?.email || "");
  }, [client, prospect, open]);

  if (!prospect) return null;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (client) onUpdateClient(client.id, { email: email.trim() });
    onSave({
      stage,
      notes: notes.trim(),
      tags: tags
        .split(",")
        .map((tag) => tag.trim())
        .filter(Boolean)
        .slice(0, 8),
      nextActionAt: nextActionAt ? new Date(`${nextActionAt}T09:00:00`).toISOString() : undefined,
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Controle do prospect</DialogTitle>
          <DialogDescription>
            Atualize a etapa, o próximo passo e as anotações deste estabelecimento.
          </DialogDescription>
        </DialogHeader>
        <div className="rounded-2xl border border-border bg-surface-muted/40 p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-foreground">
                {place?.name || "Estabelecimento importado"}
              </p>
              <p className="mt-1 truncate text-xs text-muted-foreground">
                {place?.address || `ID do local: ${prospect.placeId}`}
              </p>
              <div className="mt-2 grid gap-1 text-xs text-muted-foreground">
                {place?.phone || client?.phone ? (
                  <span className="flex items-center gap-1.5">
                    <Phone className="size-3.5" /> {place?.phone || client?.phone}
                  </span>
                ) : null}
                {client?.email ? (
                  <span className="flex items-center gap-1.5 truncate">
                    <Mail className="size-3.5 shrink-0" /> {client.email}
                  </span>
                ) : null}
                {place && placeWebsiteKind(place) !== "none" ? (
                  <a
                    href={place.website}
                    target="_blank"
                    rel="noreferrer"
                    className="flex min-w-0 items-center gap-1.5 truncate text-accent hover:underline"
                  >
                    <Globe2 className="size-3.5 shrink-0" />
                    <span className="truncate">{place.website}</span>
                  </a>
                ) : null}
              </div>
            </div>
            {place?.phone ? (
              <Button
                type="button"
                size="sm"
                onClick={onWhatsApp}
                className="shrink-0 rounded-full bg-[#25D366] text-xs font-bold text-white hover:brightness-95"
              >
                <MessageCircle className="size-3.5" /> WhatsApp
              </Button>
            ) : null}
          </div>
        </div>
        <form onSubmit={submit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="prospect-stage">Etapa</Label>
              <select
                id="prospect-stage"
                value={stage}
                onChange={(event) => setStage(event.target.value as ProspectStage)}
                className="flex h-10 w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              >
                {STAGES.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="prospect-next-action">Próximo contato</Label>
              <Input
                id="prospect-next-action"
                type="date"
                value={nextActionAt}
                onChange={(event) => setNextActionAt(event.target.value)}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="prospect-email">E-mail do estabelecimento</Label>
            <Input
              id="prospect-email"
              name="prospect-email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="contato@empresa.com"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="prospect-tags">Etiquetas</Label>
            <Input
              id="prospect-tags"
              value={tags}
              onChange={(event) => setTags(event.target.value)}
              placeholder="Ex.: sem site, alta prioridade, restaurante"
            />
            <p className="text-[10px] text-muted-foreground">Separe as etiquetas por vírgula.</p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="prospect-notes">Notas internas</Label>
            <Textarea
              id="prospect-notes"
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="Registre contexto, objeções e próximos passos…"
              className="min-h-28 resize-y"
            />
          </div>
          <DialogFooter className="flex-col-reverse gap-2 sm:flex-row sm:justify-between">
            <Button
              type="button"
              variant="ghost"
              onClick={onDelete}
              className="justify-start text-xs text-danger hover:bg-danger-soft hover:text-danger sm:mr-auto"
            >
              <Trash2 className="size-3.5" /> Excluir oportunidade
            </Button>
            <div className="flex gap-2">
              {prospect.stage !== "contacted" ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={onMarkContacted}
                  className="text-xs"
                >
                  Marcar como contatado
                </Button>
              ) : null}
              <DialogClose asChild>
                <Button type="button" variant="outline">
                  Cancelar
                </Button>
              </DialogClose>
              <Button type="submit" className="bg-ink text-ink-foreground hover:opacity-90">
                Salvar alterações
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ProspectCard({
  prospect,
  place,
  client,
  draggable = true,
  onView,
  onMove,
  onWhatsApp,
  onDelete,
}: {
  prospect: Prospect;
  place: GooglePlaceResult | undefined;
  client: Client | undefined;
  draggable?: boolean;
  onView: () => void;
  onMove: (stage: ProspectStage) => void;
  onWhatsApp: () => void;
  onDelete: () => void;
}) {
  return (
    <article
      draggable={draggable}
      onDragStart={
        draggable ? (event) => event.dataTransfer.setData("text/plain", prospect.id) : undefined
      }
      className="group rounded-2xl border border-border bg-card p-3.5 shadow-sm transition-colors hover:border-accent/40"
    >
      <div className="flex items-start gap-2">
        <GripVertical className="mt-0.5 hidden size-4 shrink-0 cursor-grab text-muted-foreground/50 md:block" />
        <button type="button" onClick={onView} className="min-w-0 flex-1 text-left">
          <p className="truncate text-xs font-bold text-foreground group-hover:text-accent">
            {place?.name || "Carregando estabelecimento…"}
          </p>
          <p className="mt-1 truncate text-[10px] text-muted-foreground">
            {place ? shortAddress(place.address) : `ID ${prospect.placeId.slice(0, 10)}…`}
          </p>
          <div className="mt-2 grid min-w-0 gap-1 text-[10px] text-muted-foreground">
            {place?.phone || client?.phone ? (
              <span className="flex min-w-0 items-center gap-1.5">
                <Phone className="size-3 shrink-0" />
                <span className="truncate">{place?.phone || client?.phone}</span>
              </span>
            ) : null}
            {client?.email ? (
              <span className="flex min-w-0 items-center gap-1.5">
                <Mail className="size-3 shrink-0" />
                <span className="truncate">{client.email}</span>
              </span>
            ) : null}
          </div>
        </button>
        <button
          type="button"
          onClick={onView}
          aria-label="Visualizar prospect"
          className="rounded-lg p-1 text-muted-foreground hover:bg-secondary hover:text-foreground"
        >
          <ArrowUpRight className="size-3.5" />
        </button>
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onDelete();
          }}
          aria-label="Excluir oportunidade do Kanban"
          className="rounded-lg p-1 text-muted-foreground hover:bg-danger-soft hover:text-danger"
        >
          <Trash2 className="size-3.5" />
        </button>
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {prospect.tags.map((tag) => (
          <span
            key={tag}
            className="rounded-full bg-accent-soft px-2 py-0.5 text-[9px] font-semibold text-accent"
          >
            {tag}
          </span>
        ))}
        {place && placeWebsiteKind(place) !== "business" ? (
          <span className="rounded-full bg-warning/10 px-2 py-0.5 text-[9px] font-semibold text-warning">
            {websiteLabel(place)}
          </span>
        ) : null}
      </div>
      {place && placeWebsiteKind(place) !== "none" ? (
        <a
          href={place.website}
          target="_blank"
          rel="noreferrer"
          onClick={(event) => event.stopPropagation()}
          className="mt-2 flex min-w-0 items-center gap-1.5 truncate text-[10px] text-accent hover:underline"
        >
          <Globe2 className="size-3 shrink-0" />
          <span className="truncate">{place.website}</span>
        </a>
      ) : null}
      {prospect.notes ? (
        <p className="mt-3 line-clamp-2 text-[11px] leading-4 text-muted-foreground">
          {prospect.notes}
        </p>
      ) : null}
      <div className="mt-3 flex items-center gap-1.5 border-t border-border pt-3">
        <select
          value={prospect.stage}
          onChange={(event) => onMove(event.target.value as ProspectStage)}
          aria-label="Mover etapa do prospect"
          className="h-7 min-w-0 flex-1 rounded-lg border border-border bg-background px-2 text-[10px] font-semibold text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
        >
          {STAGES.map((stage) => (
            <option key={stage.id} value={stage.id}>
              {stage.short}
            </option>
          ))}
        </select>
        {place?.phone ? (
          <button
            type="button"
            onClick={onWhatsApp}
            aria-label="Abrir WhatsApp"
            className="flex size-7 items-center justify-center rounded-lg bg-success/10 text-success hover:bg-success/20"
          >
            <MessageCircle className="size-3.5" />
          </button>
        ) : null}
      </div>
    </article>
  );
}

function TemplateEditorDialog({
  open,
  onOpenChange,
  template,
  onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  template: Partial<MessageTemplate> | null;
  onSave: (name: string, body: string) => void;
}) {
  const [name, setName] = useState("");
  const [body, setBody] = useState("");
  useEffect(() => {
    setName(template?.name || "");
    setBody(template?.body || DEFAULT_TEMPLATE.body);
  }, [template, open]);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim() || !body.trim()) return;
    onSave(name.trim(), body.trim());
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{template?.id ? "Editar modelo" : "Novo modelo de mensagem"}</DialogTitle>
          <DialogDescription>
            Use {"{empresa}"}, {"{categoria}"} e {"{endereco}"} para personalizar automaticamente.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="template-name">Nome do modelo</Label>
            <Input
              id="template-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Ex.: Primeiro contato"
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="template-body">Texto da mensagem</Label>
            <Textarea
              id="template-body"
              value={body}
              onChange={(event) => setBody(event.target.value)}
              className="min-h-36 resize-y"
              required
            />
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline">
                Cancelar
              </Button>
            </DialogClose>
            <Button type="submit" className="bg-ink text-ink-foreground hover:opacity-90">
              Salvar modelo
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function SearchPanel({
  results,
  loading,
  error,
  importedPlaceIds,
  nextPageToken,
  searchNotice,
  radiusKm,
  onSearch,
  onLoadMore,
  onRadiusChange,
  onImport,
  onImportMany,
  onView,
}: {
  results: GooglePlaceResult[];
  loading: boolean;
  error: string | null;
  importedPlaceIds: Set<string>;
  nextPageToken: string | null;
  searchNotice: string | null;
  radiusKm: number;
  onSearch: (request: SearchRequest) => void;
  onLoadMore: () => void;
  onRadiusChange: (value: number) => void;
  onImport: (place: GooglePlaceResult) => void;
  onImportMany: (places: GooglePlaceResult[]) => void;
  onView: (place: GooglePlaceResult) => void;
}) {
  const [category, setCategory] = useState("");
  const [location, setLocation] = useState("");
  const [websiteFilter, setWebsiteFilter] = useState<WebsiteFilter>("all");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const filteredResults = useMemo(
    () => results.filter((place) => websiteFilterMatches(placeWebsiteKind(place), websiteFilter)),
    [results, websiteFilter],
  );
  const selectedPlaces = filteredResults.filter(
    (place) => selectedIds.has(place.id) && !importedPlaceIds.has(place.id),
  );

  useEffect(() => {
    const visibleIds = new Set(filteredResults.map((place) => place.id));
    setSelectedIds((current) => {
      const next = new Set([...current].filter((id) => visibleIds.has(id)));
      return next.size === current.size ? current : next;
    });
  }, [filteredResults]);

  const toggleSelected = (placeId: string) => {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(placeId)) next.delete(placeId);
      else next.add(placeId);
      return next;
    });
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const query = category.trim();
    if (query.length < 2) return;
    onSearch({
      query,
      location: location.trim(),
      radiusMeters: Math.round(radiusKm * 1_000),
    });
  };
  return (
    <div className="space-y-6">
      <div className="surface-card relative overflow-hidden border-accent/20 bg-accent-soft/10 p-5 sm:p-7">
        <div className="pointer-events-none absolute -right-20 -top-20 size-56 rounded-full bg-accent/10 blur-3xl" />
        <div className="relative">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.18em] text-accent">
                <Sparkles className="size-3.5" /> Pesquisa ao vivo
              </p>
              <h2 className="mt-2 max-w-xl text-xl font-black tracking-tight text-foreground sm:text-2xl">
                Encontre negócios que precisam do seu próximo projeto.
              </h2>
              <p className="mt-2 max-w-2xl text-xs leading-5 text-muted-foreground sm:text-sm">
                Pesquise por segmento e região. Veja site, telefone, endereço e avaliações antes de
                decidir quem entra no seu pipeline.
              </p>
            </div>
            <div className="hidden size-12 items-center justify-center rounded-2xl border border-accent/20 bg-background/50 text-accent sm:flex">
              <Search className="size-5" />
            </div>
          </div>
          <form onSubmit={submit} className="mt-6 grid gap-2 sm:grid-cols-[1.15fr_1fr_100px_auto]">
            <div className="relative">
              <BriefcaseBusiness className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={category}
                onChange={(event) => setCategory(event.target.value)}
                placeholder="Tipo de estabelecimento"
                aria-label="Tipo de estabelecimento"
                className="h-11 rounded-xl bg-background pl-9"
              />
            </div>
            <div className="relative">
              <MapPin className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={location}
                onChange={(event) => setLocation(event.target.value)}
                placeholder="Cidade, bairro ou endereço"
                aria-label="Cidade, bairro ou endereço"
                className="h-11 rounded-xl bg-background pl-9"
              />
            </div>
            <div className="relative">
              <Input
                type="number"
                min={MIN_RADIUS_KM}
                max={MAX_RADIUS_KM}
                step="0.1"
                value={radiusKm}
                onChange={(event) => {
                  const value = Number(event.target.value);
                  if (!Number.isFinite(value)) return;
                  onRadiusChange(Math.min(MAX_RADIUS_KM, Math.max(MIN_RADIUS_KM, value)));
                }}
                aria-label="Raio da busca em quilômetros"
                className="h-11 rounded-xl bg-background pr-9 text-center"
              />
              <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] text-muted-foreground">
                km
              </span>
            </div>
            <Button
              type="submit"
              disabled={loading || !category.trim()}
              className="h-11 rounded-xl bg-ink px-5 text-xs font-bold text-ink-foreground hover:opacity-90"
            >
              {loading ? (
                <>
                  <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />{" "}
                  Buscando
                </>
              ) : (
                <>
                  <Search className="size-4" /> Buscar no Maps
                </>
              )}
            </Button>
          </form>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="flex items-center gap-1.5 text-[10px] font-semibold text-muted-foreground">
              <SlidersHorizontal className="size-3.5" /> Filtrar resultados:
            </span>
            <div
              className="flex max-w-full overflow-x-auto rounded-xl border border-border bg-background p-1"
              role="group"
              aria-label="Filtrar estabelecimentos por site"
            >
              {(
                [
                  ["all", "Todos"],
                  ["with_site", "Com site"],
                  ["without_site", "Sem site"],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setWebsiteFilter(value)}
                  aria-pressed={websiteFilter === value}
                  className={cn(
                    "h-8 shrink-0 rounded-lg px-3 text-[10px] font-semibold transition-colors",
                    websiteFilter === value
                      ? "bg-ink text-ink-foreground"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
            <span
              className="text-[10px] text-muted-foreground"
              role={searchNotice ? "status" : undefined}
            >
              {searchNotice || "O raio é aplicado quando um local é informado."}
            </span>
          </div>
          {error ? (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2 rounded-xl border border-danger/25 bg-danger-soft/20 p-3 text-xs text-danger"
            >
              <CircleAlert className="mt-0.5 size-4 shrink-0" />
              <span>{error}</span>
            </div>
          ) : null}
        </div>
      </div>
      {results.length > 0 ? (
        <div>
          <div className="mb-3 flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-foreground">Resultados encontrados</p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                {filteredResults.length} de {results.length} estabelecimentos · confira os dados
                antes do contato
              </p>
            </div>
            <span className="flex items-center gap-1 text-[10px] font-semibold text-muted-foreground">
              <MapPin className="size-3" /> Google Maps
            </span>
          </div>
          {filteredResults.length > 0 ? (
            <>
              {selectedPlaces.length > 0 ? (
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-accent/25 bg-accent-soft/10 p-3">
                  <p className="text-xs font-semibold text-foreground">
                    {selectedPlaces.length} selecionado(s) para importar
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => {
                      onImportMany(selectedPlaces);
                      setSelectedIds(new Set());
                    }}
                    className="h-9 rounded-full bg-ink text-xs font-semibold text-ink-foreground hover:opacity-90"
                  >
                    <Plus className="size-3.5" /> Importar selecionados
                  </Button>
                </div>
              ) : null}
              <div className="grid min-w-0 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {filteredResults.map((place) => (
                  <PlaceCard
                    key={place.id}
                    place={place}
                    imported={importedPlaceIds.has(place.id)}
                    selected={selectedIds.has(place.id)}
                    onToggle={() => toggleSelected(place.id)}
                    onImport={() => onImport(place)}
                    onView={() => onView(place)}
                  />
                ))}
              </div>
            </>
          ) : (
            <div className="surface-card border-dashed p-8 text-center">
              <p className="text-sm font-semibold text-foreground">
                Nenhum estabelecimento corresponde ao filtro.
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Escolha outra opção para visualizar os resultados encontrados.
              </p>
            </div>
          )}
          {nextPageToken ? (
            <div className="mt-5 flex justify-center">
              <Button
                type="button"
                variant="outline"
                onClick={onLoadMore}
                disabled={loading}
                className="rounded-full text-xs"
              >
                {loading ? "Carregando resultados…" : "Carregar mais resultados"}
              </Button>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function PipelineBoard({
  prospects,
  placeDetails,
  clients,
  onView,
  onMove,
  onWhatsApp,
  onDelete,
}: {
  prospects: Prospect[];
  placeDetails: Map<string, GooglePlaceResult>;
  clients: Map<string, Client>;
  onView: (prospect: Prospect) => void;
  onMove: (id: string, stage: ProspectStage) => void;
  onWhatsApp: (prospect: Prospect) => void;
  onDelete: (prospect: Prospect) => void;
}) {
  const [dragOver, setDragOver] = useState<ProspectStage | null>(null);
  const handleDrop = (event: DragEvent<HTMLDivElement>, stage: ProspectStage) => {
    event.preventDefault();
    const id = event.dataTransfer.getData("text/plain");
    if (id) onMove(id, stage);
    setDragOver(null);
  };
  return (
    <div className="hidden overflow-x-auto pb-3 md:block">
      <div className="flex min-w-max gap-3">
        {STAGES.map((stage) => {
          const items = prospects.filter((prospect) => prospect.stage === stage.id);
          return (
            <div
              key={stage.id}
              onDragOver={(event) => {
                event.preventDefault();
                setDragOver(stage.id);
              }}
              onDragLeave={() => setDragOver(null)}
              onDrop={(event) => handleDrop(event, stage.id)}
              className={cn(
                "w-[264px] rounded-2xl border border-border bg-surface-muted/30 p-3 transition-colors",
                dragOver === stage.id && "border-accent bg-accent-soft/30",
              )}
            >
              <div className="flex items-center justify-between px-1 pb-3">
                <div className="flex items-center gap-2">
                  <span className={cn("size-2 rounded-full", stage.tone)} />
                  <h3 className="text-xs font-bold text-foreground">{stage.label}</h3>
                </div>
                <span className="flex size-6 items-center justify-center rounded-full bg-background text-[10px] font-bold text-muted-foreground">
                  {items.length}
                </span>
              </div>
              <div className="space-y-2">
                {items.length === 0 ? (
                  <div className="flex min-h-28 flex-col items-center justify-center rounded-xl border border-dashed border-border px-4 text-center">
                    <LayoutGrid className="size-4 text-muted-foreground/50" />
                    <p className="mt-2 text-[10px] leading-4 text-muted-foreground">
                      Arraste um prospect para cá
                    </p>
                  </div>
                ) : (
                  items.map((prospect) => (
                    <ProspectCard
                      key={prospect.id}
                      prospect={prospect}
                      place={placeDetails.get(prospect.placeId)}
                      client={prospect.clientId ? clients.get(prospect.clientId) : undefined}
                      onView={() => onView(prospect)}
                      onMove={(next) => onMove(prospect.id, next)}
                      onWhatsApp={() => onWhatsApp(prospect)}
                      onDelete={() => onDelete(prospect)}
                    />
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function MobilePipeline({
  prospects,
  placeDetails,
  clients,
  onView,
  onMove,
  onWhatsApp,
  onDelete,
}: {
  prospects: Prospect[];
  placeDetails: Map<string, GooglePlaceResult>;
  clients: Map<string, Client>;
  onView: (prospect: Prospect) => void;
  onMove: (id: string, stage: ProspectStage) => void;
  onWhatsApp: (prospect: Prospect) => void;
  onDelete: (prospect: Prospect) => void;
}) {
  const [stage, setStage] = useState<ProspectStage>("new");
  const visible = prospects.filter((prospect) => prospect.stage === stage);
  return (
    <section className="min-w-0 space-y-3 md:hidden" aria-label="Oportunidades por etapa">
      <div className="rounded-2xl border border-border bg-surface-muted/30 p-3">
        <Label htmlFor="mobile-prospect-stage" className="mb-2 block text-xs font-semibold">
          Etapa do pipeline
        </Label>
        <select
          id="mobile-prospect-stage"
          value={stage}
          onChange={(event) => setStage(event.target.value as ProspectStage)}
          className="h-11 w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {STAGES.map((item) => (
            <option key={item.id} value={item.id}>
              {item.label} ({prospects.filter((prospect) => prospect.stage === item.id).length})
            </option>
          ))}
        </select>
      </div>
      {visible.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
          Nenhuma oportunidade nesta etapa.
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map((prospect) => (
            <ProspectCard
              key={prospect.id}
              prospect={prospect}
              place={placeDetails.get(prospect.placeId)}
              client={prospect.clientId ? clients.get(prospect.clientId) : undefined}
              draggable={false}
              onView={() => onView(prospect)}
              onMove={(next) => onMove(prospect.id, next)}
              onWhatsApp={() => onWhatsApp(prospect)}
              onDelete={() => onDelete(prospect)}
            />
          ))}
        </div>
      )}
    </section>
  );
}

function TemplatesPanel({
  templates,
  onNew,
  onEdit,
  onDelete,
}: {
  templates: MessageTemplate[];
  onNew: () => void;
  onEdit: (template: MessageTemplate) => void;
  onDelete: (template: MessageTemplate) => void;
}) {
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold text-foreground">Modelos para iniciar conversas</p>
          <p className="mt-1 max-w-xl text-xs leading-5 text-muted-foreground">
            Crie textos com contexto e personalize automaticamente cada abordagem pelo WhatsApp.
          </p>
        </div>
        <Button
          type="button"
          onClick={onNew}
          className="rounded-full bg-ink text-xs font-semibold text-ink-foreground hover:opacity-90"
        >
          <Plus className="size-3.5" /> Novo modelo
        </Button>
      </div>
      {templates.length === 0 ? (
        <div className="surface-card flex min-h-48 flex-col items-center justify-center p-8 text-center">
          <MessageSquareText className="size-7 text-accent" />
          <p className="mt-3 text-sm font-bold text-foreground">
            Comece sua biblioteca de mensagens
          </p>
          <p className="mt-1 max-w-sm text-xs leading-5 text-muted-foreground">
            Salve uma abordagem para não reescrever o mesmo texto em cada prospecção.
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onNew}
            className="mt-4 rounded-full text-xs"
          >
            Criar primeiro modelo
          </Button>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {templates.map((template) => (
            <article key={template.id} className="surface-card p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-2">
                  <div className="flex size-9 items-center justify-center rounded-xl bg-accent-soft text-accent">
                    <MessageSquareText className="size-4" />
                  </div>
                  <h3 className="truncate text-sm font-bold text-foreground">{template.name}</h3>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onEdit(template)}
                    aria-label={`Editar modelo ${template.name}`}
                    className="rounded-lg p-2 text-muted-foreground hover:bg-secondary hover:text-foreground"
                  >
                    <Pencil className="size-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(template)}
                    aria-label={`Excluir modelo ${template.name}`}
                    className="rounded-lg p-2 text-muted-foreground hover:bg-danger-soft hover:text-danger"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              </div>
              <p className="mt-4 whitespace-pre-wrap text-xs leading-5 text-muted-foreground">
                {template.body}
              </p>
              <div className="mt-4 flex flex-wrap gap-1.5 border-t border-border pt-3">
                {["{empresa}", "{categoria}", "{endereco}"].map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full bg-surface-muted px-2 py-1 font-mono text-[9px] text-muted-foreground"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

function ProspectingPage() {
  const { session, user } = useAuth();
  const {
    data,
    importProspects,
    updateClient,
    updateProspect,
    moveProspect,
    deleteProspect,
    addMessageTemplate,
    updateMessageTemplate,
    deleteMessageTemplate,
  } = useStore();
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("search");
  const [results, setResults] = useState<GooglePlaceResult[]>([]);
  const [nextPageToken, setNextPageToken] = useState<string | null>(null);
  const [pagesLoaded, setPagesLoaded] = useState(0);
  const [lastSearch, setLastSearch] = useState<SearchRequest | null>(null);
  const [placeDetails, setPlaceDetails] = useState<Map<string, GooglePlaceResult>>(new Map());
  const knownPlaces = useMemo(() => {
    const places = new Map<string, GooglePlaceResult>();
    data.prospects.forEach((prospect) => {
      if (prospect.place) places.set(prospect.placeId, prospect.place);
    });
    placeDetails.forEach((place, id) => places.set(id, place));
    return places;
  }, [data.prospects, placeDetails]);
  const [isSearching, setIsSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchNotice, setSearchNotice] = useState<string | null>(null);
  const [selectedPlace, setSelectedPlace] = useState<GooglePlaceResult | null>(null);
  const [selectedProspect, setSelectedProspect] = useState<Prospect | null>(null);
  const [templateDialogOpen, setTemplateDialogOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<Partial<MessageTemplate> | null>(null);
  const [pipelineSearch, setPipelineSearch] = useState("");
  const [pipelineWebsiteFilter, setPipelineWebsiteFilter] = useState<WebsiteFilter>("all");
  const [radiusKm, setRadiusKm] = useState(DEFAULT_RADIUS_KM);
  const [radiusLoaded, setRadiusLoaded] = useState(false);
  const radiusStorageKey = user?.id ? `nexus_prospecting_radius_v1_${user.id}` : null;

  useEffect(() => {
    setRadiusLoaded(false);
    if (!radiusStorageKey) return;
    try {
      const raw = window.localStorage.getItem(radiusStorageKey);
      const stored = raw === null ? Number.NaN : Number(raw);
      if (Number.isFinite(stored)) {
        setRadiusKm(Math.min(MAX_RADIUS_KM, Math.max(MIN_RADIUS_KM, stored)));
      }
    } catch {
      // A blocked localStorage must not prevent searching.
    } finally {
      setRadiusLoaded(true);
    }
  }, [radiusStorageKey]);

  useEffect(() => {
    if (!radiusStorageKey || !radiusLoaded) return;
    try {
      window.localStorage.setItem(radiusStorageKey, String(radiusKm));
    } catch {
      // A blocked localStorage must not prevent searching.
    }
  }, [radiusKm, radiusLoaded, radiusStorageKey]);

  const importedPlaceIds = useMemo(
    () => new Set(data.prospects.map((prospect) => prospect.placeId)),
    [data.prospects],
  );
  const clientMap = useMemo(
    () => new Map(data.clients.map((client) => [client.id, client])),
    [data.clients],
  );
  const activeProspect = selectedProspect
    ? data.prospects.find((prospect) => prospect.id === selectedProspect.id) || selectedProspect
    : null;
  const noWebsiteProspects = useMemo(
    () =>
      data.prospects.filter(
        (prospect) => prospectWebsiteKind(prospect, knownPlaces) !== "business",
      ),
    [data.prospects, knownPlaces],
  );
  const filteredProspects = useMemo(() => {
    const query = pipelineSearch.toLowerCase().trim();
    return data.prospects.filter((prospect) => {
      const kind = prospectWebsiteKind(prospect, knownPlaces);
      if (!websiteFilterMatches(kind, pipelineWebsiteFilter)) return false;
      const place = knownPlaces.get(prospect.placeId);
      return (
        !query ||
        place?.name.toLowerCase().includes(query) ||
        place?.address.toLowerCase().includes(query) ||
        prospect.tags.some((tag) => tag.toLowerCase().includes(query))
      );
    });
  }, [data.prospects, pipelineSearch, pipelineWebsiteFilter, knownPlaces]);

  useEffect(() => {
    const token = session?.access_token;
    if (!token || data.prospects.length === 0) return;
    const missing = data.prospects
      .filter((prospect) => !knownPlaces.has(prospect.placeId))
      .slice(0, 12);
    if (missing.length === 0) return;
    let active = true;
    void Promise.all(
      missing.map(async (prospect) => {
        try {
          const response = await getGooglePlaceDetails({
            data: { accessToken: token, placeId: prospect.placeId },
          });
          return { prospect, place: response.place };
        } catch {
          return null;
        }
      }),
    ).then((items) => {
      if (!active) return;
      setPlaceDetails((current) => {
        const next = new Map(current);
        items.forEach((item) => {
          if (item?.place) next.set(item.place.id, item.place);
        });
        return next;
      });
      items.forEach((item) => {
        if (item?.place) updateProspect(item.prospect.id, { place: item.place });
      });
    });
    return () => {
      active = false;
    };
  }, [data.prospects, knownPlaces, session?.access_token, updateProspect]);

  const handleSearch = async (request: SearchRequest, append = false) => {
    if (!session?.access_token) {
      setError("Entre no sistema para pesquisar estabelecimentos.");
      return;
    }
    setIsSearching(true);
    setError(null);
    setSearchNotice(null);
    try {
      const response = await searchGooglePlaces({
        data: {
          accessToken: session.access_token,
          query: request.query,
          location: request.location || undefined,
          radiusMeters: request.radiusMeters,
          pageSize: 20,
          pageToken: append ? nextPageToken || undefined : undefined,
        },
      });
      setResults((current) => {
        const merged = append ? [...current, ...response.places] : response.places;
        return Array.from(new Map(merged.map((place) => [place.id, place])).values());
      });
      setLastSearch(request);
      const nextPage = append ? pagesLoaded + 1 : 1;
      setPagesLoaded(nextPage);
      setNextPageToken(nextPage < 3 ? response.nextPageToken || null : null);
      setSearchNotice(
        request.location && response.radiusApplied
          ? `Resultados limitados a ${formatRadius(request.radiusMeters / 1_000)} km de ${request.location}.`
          : null,
      );
      setPlaceDetails(
        (current) =>
          new Map([...current, ...response.places.map((place) => [place.id, place] as const)]),
      );
      if (response.places.length === 0)
        toast.info("Nenhum estabelecimento encontrado para essa busca.");
    } catch (searchError) {
      setError(placesErrorMessage(searchError));
    } finally {
      setIsSearching(false);
    }
  };

  const handleLoadMore = () => {
    if (!lastSearch || !nextPageToken || isSearching) return;
    void handleSearch(lastSearch, true);
  };

  const handleImport = (place: GooglePlaceResult) => {
    const summary = importProspects([place]);
    setPlaceDetails((current) => new Map(current).set(place.id, place));
    toast.success(
      summary.imported > 0
        ? "Cliente e oportunidade adicionados."
        : "Este estabelecimento já está na sua base e no pipeline.",
    );
  };

  const handleImportMany = (places: GooglePlaceResult[]) => {
    const summary = importProspects(places);
    setPlaceDetails((current) => {
      const next = new Map(current);
      places.forEach((place) => next.set(place.id, place));
      return next;
    });
    toast.success(
      summary.imported > 0
        ? `${summary.imported} estabelecimento(s) importado(s) para a base e o pipeline.`
        : "Os estabelecimentos selecionados já estão na base e no pipeline.",
    );
  };

  const handleViewProspect = (prospect: Prospect) => {
    setSelectedProspect(prospect);
  };

  const handleWhatsApp = (prospect: Prospect) => {
    const place = knownPlaces.get(prospect.placeId);
    const template = data.messageTemplates[0];
    const url = place && whatsAppUrl(place.phone, templateMessage(template, place));
    if (!url) {
      toast.error("Este estabelecimento não possui telefone disponível.");
      return;
    }
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const handleMarkContacted = (prospect: Prospect) => {
    moveProspect(prospect.id, "contacted");
    setSelectedProspect(null);
    toast.success("Oportunidade marcada como contatada.");
  };

  const handleDeleteProspect = (prospect: Prospect) => {
    const place = knownPlaces.get(prospect.placeId);
    const name = place?.name || "esta oportunidade";
    if (!window.confirm(`Excluir a oportunidade de ${name}? O cliente da base não será removido.`))
      return;
    deleteProspect(prospect.id);
    if (selectedProspect?.id === prospect.id) setSelectedProspect(null);
    toast.success("Oportunidade removida.");
  };

  const saveTemplate = (name: string, body: string) => {
    if (editingTemplate?.id) updateMessageTemplate(editingTemplate.id, { name, body });
    else addMessageTemplate({ name, body });
    setTemplateDialogOpen(false);
    setEditingTemplate(null);
    toast.success("Modelo de mensagem salvo.");
  };

  const openNewTemplate = () => {
    setEditingTemplate(DEFAULT_TEMPLATE);
    setTemplateDialogOpen(true);
  };
  const openEditTemplate = (template: MessageTemplate) => {
    setEditingTemplate(template);
    setTemplateDialogOpen(true);
  };

  return (
    <div className="space-y-6 pb-12 animate-in fade-in-50 duration-300">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-accent">
            <Users className="size-3.5" /> Prospecção
          </p>
          <h1 className="mt-1 text-2xl font-black tracking-tight text-foreground sm:text-3xl">
            Descubra. Conecte. Converta.
          </h1>
          <p className="mt-1 max-w-2xl text-xs leading-5 text-muted-foreground sm:text-sm">
            Uma central para encontrar negócios no Google Maps e conduzir cada oportunidade até o
            próximo contato.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="flex items-center gap-2 rounded-full border border-border bg-card px-3 py-2 text-[10px] font-semibold text-muted-foreground">
            <span className="size-1.5 rounded-full bg-success" /> {noWebsiteProspects.length}{" "}
            oportunidades sem site
          </span>
          <Link
            to="/clients"
            className="inline-flex items-center gap-1.5 rounded-full bg-ink px-3 py-2 text-[10px] font-bold text-ink-foreground transition-opacity hover:opacity-90"
          >
            Ver clientes <ArrowUpRight className="size-3.5" />
          </Link>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-1 rounded-2xl border border-border bg-surface-muted/40 p-1.5 sm:flex sm:w-fit">
        {(
          [
            { id: "search", label: "Buscar negócios", icon: Search },
            { id: "pipeline", label: "Pipeline Kanban", icon: LayoutGrid },
            { id: "templates", label: "Mensagens prontas", icon: MessageSquareText },
          ] as const
        ).map((tabItem) => {
          const Icon = tabItem.icon;
          return (
            <button
              key={tabItem.id}
              type="button"
              onClick={() => setActiveTab(tabItem.id)}
              className={cn(
                "flex min-h-11 min-w-0 items-center justify-center gap-1 rounded-xl px-1 text-center text-[10px] font-semibold leading-tight transition-colors sm:h-9 sm:min-h-0 sm:gap-2 sm:px-3 sm:text-xs",
                activeTab === tabItem.id
                  ? "bg-ink text-ink-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Icon className="size-3.5" />
              {tabItem.label}
            </button>
          );
        })}
      </div>
      {activeTab === "search" ? (
        <SearchPanel
          results={results}
          loading={isSearching}
          error={error}
          importedPlaceIds={importedPlaceIds}
          nextPageToken={nextPageToken}
          searchNotice={searchNotice}
          radiusKm={radiusKm}
          onSearch={handleSearch}
          onLoadMore={handleLoadMore}
          onRadiusChange={setRadiusKm}
          onImport={handleImport}
          onImportMany={handleImportMany}
          onView={setSelectedPlace}
        />
      ) : null}
      {activeTab === "pipeline" ? (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold text-foreground">Oportunidades importadas</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Organize todos os estabelecimentos importados por etapa comercial.
              </p>
            </div>
            <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={pipelineSearch}
                  onChange={(event) => setPipelineSearch(event.target.value)}
                  placeholder="Filtrar pipeline…"
                  aria-label="Filtrar pipeline"
                  className="h-9 w-full rounded-full pl-9 text-xs"
                />
              </div>
              <select
                value={pipelineWebsiteFilter}
                onChange={(event) => setPipelineWebsiteFilter(event.target.value as WebsiteFilter)}
                aria-label="Filtrar oportunidades por presença de site"
                className="h-9 w-full rounded-full border border-border bg-card px-3 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:w-36"
              >
                <option value="all">Todos</option>
                <option value="with_site">Com site</option>
                <option value="without_site">Sem site</option>
              </select>
            </div>
          </div>
          <PipelineBoard
            prospects={filteredProspects}
            placeDetails={knownPlaces}
            clients={clientMap}
            onView={handleViewProspect}
            onMove={(id, stage) => moveProspect(id, stage)}
            onWhatsApp={handleWhatsApp}
            onDelete={handleDeleteProspect}
          />
          <MobilePipeline
            prospects={filteredProspects}
            placeDetails={knownPlaces}
            clients={clientMap}
            onView={handleViewProspect}
            onMove={(id, stage) => moveProspect(id, stage)}
            onWhatsApp={handleWhatsApp}
            onDelete={handleDeleteProspect}
          />
        </div>
      ) : null}
      {activeTab === "templates" ? (
        <TemplatesPanel
          templates={data.messageTemplates}
          onNew={openNewTemplate}
          onEdit={openEditTemplate}
          onDelete={(template) => {
            deleteMessageTemplate(template.id);
            toast.success("Modelo removido.");
          }}
        />
      ) : null}
      <PlaceDetailsDialog
        place={selectedPlace}
        open={Boolean(selectedPlace)}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedPlace(null);
            setSelectedProspect(null);
          }
        }}
        onImport={() => {
          if (selectedPlace) handleImport(selectedPlace);
        }}
        imported={Boolean(selectedPlace && importedPlaceIds.has(selectedPlace.id))}
        templates={data.messageTemplates}
      />
      <ProspectEditorDialog
        prospect={activeProspect}
        place={activeProspect ? knownPlaces.get(activeProspect.placeId) : undefined}
        client={activeProspect?.clientId ? clientMap.get(activeProspect.clientId) : undefined}
        open={Boolean(activeProspect)}
        onOpenChange={(open) => {
          if (!open) setSelectedProspect(null);
        }}
        onSave={(patch) => {
          if (!selectedProspect) return;
          updateProspect(selectedProspect.id, patch);
          setSelectedProspect(null);
          toast.success("Prospect atualizado.");
        }}
        onUpdateClient={updateClient}
        onDelete={() => {
          if (!selectedProspect) return;
          handleDeleteProspect(selectedProspect);
        }}
        onWhatsApp={() => {
          if (selectedProspect) handleWhatsApp(selectedProspect);
        }}
        onMarkContacted={() => {
          if (selectedProspect) handleMarkContacted(selectedProspect);
        }}
      />
      <TemplateEditorDialog
        open={templateDialogOpen}
        onOpenChange={(open) => {
          setTemplateDialogOpen(open);
          if (!open) setEditingTemplate(null);
        }}
        template={editingTemplate}
        onSave={saveTemplate}
      />
    </div>
  );
}
