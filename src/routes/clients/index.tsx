import { useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowUpRight,
  BriefcaseBusiness,
  CheckCircle2,
  FolderKanban,
  Mail,
  MapPin,
  Phone,
  Search,
  Trash2,
  Upload,
  Users,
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
import { EmptyState } from "@/components/kit";
import { useAuth } from "@/lib/auth-context";
import { getGooglePlaceDetails, type GooglePlaceResult } from "@/lib/google-places";
import { useStore } from "@/lib/store";
import type { Client, Prospect } from "@/lib/types";

export const Route = createFileRoute("/clients/")({
  component: ClientsPage,
});

type ImportableClient = Omit<Client, "id" | "createdAt">;

const stageLabels: Record<Prospect["stage"], string> = {
  new: "Novo",
  researching: "Em análise",
  qualified: "Qualificado",
  contact_authorized: "Contato autorizado",
  contacted: "Contato feito",
  responded: "Respondeu",
  demo: "Demonstração",
  proposal: "Proposta",
  won: "Fechado",
  lost: "Sem fit",
};

function parseCsvLine(line: string, delimiter: string): string[] {
  const values: string[] = [];
  let value = "";
  let quoted = false;
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    if (char === '"' && line[index + 1] === '"') {
      value += '"';
      index += 1;
    } else if (char === '"') {
      quoted = !quoted;
    } else if (char === delimiter && !quoted) {
      values.push(value.trim());
      value = "";
    } else {
      value += char;
    }
  }
  values.push(value.trim());
  return values;
}

function parseClientImport(raw: string, existing: Client[]) {
  if (raw.length > 2_000_000) return { clients: [], invalid: 1, duplicates: 0 };
  const lines = raw.split(/\r?\n/).filter((line) => line.trim());
  if (lines.length === 0) return { clients: [], invalid: 0, duplicates: 0 };
  const firstLine = lines[0] || "";
  const delimiter = firstLine.includes("\t") ? "\t" : firstLine.includes(";") ? ";" : ",";
  const firstRow = parseCsvLine(firstLine, delimiter).map((value) => value.toLowerCase());
  const hasHeader = firstRow.some((value) =>
    /nome|empresa|e-mail|email|telefone|phone/.test(value),
  );
  const rows = lines.slice(hasHeader ? 1 : 0).map((line) => parseCsvLine(line, delimiter));
  const headerIndex = hasHeader
    ? {
        name: firstRow.findIndex((value) => value.includes("nome")),
        company: firstRow.findIndex(
          (value) => value.includes("empresa") || value.includes("company"),
        ),
        email: firstRow.findIndex((value) => value.includes("e-mail") || value.includes("email")),
        phone: firstRow.findIndex((value) => value.includes("telefone") || value.includes("phone")),
      }
    : { name: 0, company: 1, email: 2, phone: 3 };
  const existingEmails = new Set(
    existing
      .map((client) =>
        String(client.email || "")
          .toLowerCase()
          .trim(),
      )
      .filter(Boolean),
  );
  const existingPhones = new Set(
    existing.map((client) => String(client.phone || "").replace(/\D/g, "")).filter(Boolean),
  );
  const seen = new Set<string>();
  const clients: ImportableClient[] = [];
  let invalid = 0;
  let duplicates = 0;

  rows.slice(0, 2000).forEach((row) => {
    const read = (index: number) => (index >= 0 ? row[index] || "" : "").trim();
    const name = read(headerIndex.name).slice(0, 160);
    const company = (read(headerIndex.company) || name).slice(0, 160);
    const email = read(headerIndex.email).toLowerCase().slice(0, 254);
    const phone = read(headerIndex.phone).slice(0, 40);
    if (!name || (email && !/^\S+@\S+\.\S+$/.test(email))) {
      invalid += 1;
      return;
    }
    const phoneDigits = phone.replace(/\D/g, "");
    const identity = email || phoneDigits || `${name}|${company}`.toLowerCase();
    if (
      seen.has(identity) ||
      (email && existingEmails.has(email)) ||
      (phoneDigits && existingPhones.has(phoneDigits))
    ) {
      duplicates += 1;
      return;
    }
    seen.add(identity);
    clients.push({ name, company, email, phone });
  });
  invalid += Math.max(0, rows.length - 2000);
  return { clients, invalid, duplicates };
}

function ImportClientsDialog({
  open,
  onOpenChange,
  existing,
  onImport,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  existing: Client[];
  onImport: (clients: ImportableClient[]) => void;
}) {
  const [raw, setRaw] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const parsed = useMemo(() => parseClientImport(raw, existing), [existing, raw]);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 2_000_000) {
      toast.error("O arquivo deve ter no máximo 2 MB.");
      return;
    }
    setRaw(await file.text());
  };

  const close = () => {
    setRaw("");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Importar vários clientes</DialogTitle>
          <DialogDescription>
            Cole uma lista ou carregue um arquivo CSV. A primeira linha pode conter os títulos das
            colunas.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-border bg-surface-muted/40 p-3">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => fileInputRef.current?.click()}
            className="rounded-full text-xs"
          >
            <Upload className="size-3.5" /> Carregar CSV
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            aria-label="Carregar arquivo CSV de clientes"
            onChange={(event) => void handleFile(event.target.files?.[0])}
          />
          <span className="text-[11px] text-muted-foreground">
            Sem título: nome, empresa, e-mail, telefone
          </span>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="bulk-client-data">Dados dos clientes</Label>
          <Textarea
            id="bulk-client-data"
            value={raw}
            onChange={(event) => setRaw(event.target.value)}
            placeholder={
              "Nome,Empresa,E-mail,Telefone…\nAna Souza,Studio Aurora,ana@exemplo.com,71999999999"
            }
            className="min-h-44 resize-y font-mono text-xs"
            spellCheck={false}
          />
        </div>
        <div className="grid gap-2 sm:grid-cols-3" aria-live="polite">
          <div className="rounded-xl bg-success-soft/40 p-3">
            <p className="text-[10px] text-muted-foreground">Prontos para importar</p>
            <p className="mt-1 text-lg font-bold text-success">{parsed.clients.length}</p>
          </div>
          <div className="rounded-xl bg-warning-soft/40 p-3">
            <p className="text-[10px] text-muted-foreground">Duplicados ignorados</p>
            <p className="mt-1 text-lg font-bold text-warning">{parsed.duplicates}</p>
          </div>
          <div className="rounded-xl bg-danger-soft/30 p-3">
            <p className="text-[10px] text-muted-foreground">Linhas inválidas</p>
            <p className="mt-1 text-lg font-bold text-danger">{parsed.invalid}</p>
          </div>
        </div>
        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="outline" onClick={close}>
              Cancelar
            </Button>
          </DialogClose>
          <Button
            type="button"
            disabled={!parsed.clients.length}
            onClick={() => {
              onImport(parsed.clients);
              close();
            }}
            className="bg-ink text-xs text-ink-foreground hover:opacity-90"
          >
            <CheckCircle2 className="size-3.5" /> Importar {parsed.clients.length || "clientes"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ProspectSummary({
  prospects,
  clients,
  session,
}: {
  prospects: Prospect[];
  clients: Client[];
  session: ReturnType<typeof useAuth>["session"];
}) {
  const [places, setPlaces] = useState<Map<string, GooglePlaceResult>>(new Map());
  const knownPlaces = useMemo(() => {
    const next = new Map<string, GooglePlaceResult>();
    prospects.forEach((prospect) => {
      if (prospect.place) next.set(prospect.placeId, prospect.place);
    });
    places.forEach((place, id) => next.set(id, place));
    return next;
  }, [prospects, places]);
  useEffect(() => {
    if (!session?.access_token || prospects.length === 0) return;
    const missing = prospects
      .filter((prospect) => !prospect.place && !places.has(prospect.placeId))
      .slice(0, 8);
    if (missing.length === 0) return;
    let active = true;
    void Promise.all(
      missing.map(async (prospect) => {
        try {
          const response = await getGooglePlaceDetails({
            data: { accessToken: session.access_token, placeId: prospect.placeId },
          });
          return response.place;
        } catch {
          return null;
        }
      }),
    ).then((items) => {
      if (!active) return;
      setPlaces(
        new Map(
          items
            .filter((place): place is GooglePlaceResult => Boolean(place))
            .map((place) => [place.id, place]),
        ),
      );
    });
    return () => {
      active = false;
    };
  }, [prospects, places, session?.access_token]);

  const prospectsWithoutWebsite = useMemo(
    () =>
      prospects.filter((prospect) => {
        const place = knownPlaces.get(prospect.placeId);
        return place ? !place.website : prospect.tags.includes("sem site");
      }),
    [knownPlaces, prospects],
  );

  if (prospectsWithoutWebsite.length === 0) {
    return (
      <div className="flex min-h-52 flex-col items-center justify-center rounded-2xl border border-dashed border-border p-6 text-center">
        <BriefcaseBusiness className="size-6 text-muted-foreground/60" />
        <p className="mt-3 text-sm font-bold text-foreground">Nenhuma oportunidade sem site</p>
        <p className="mt-1 max-w-xs text-xs leading-5 text-muted-foreground">
          Pesquise negócios sem site e importe os que deseja acompanhar.
        </p>
        <Link
          to="/prospecting"
          className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-full bg-ink px-4 text-xs font-bold text-ink-foreground hover:opacity-90"
        >
          Buscar negócios <ArrowUpRight className="size-3.5" />
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {prospectsWithoutWebsite.slice(0, 8).map((prospect) => {
        const place = knownPlaces.get(prospect.placeId);
        const client = place
          ? clients.find(
              (item) =>
                String(item.company || "")
                  .trim()
                  .toLowerCase() === place.name.trim().toLowerCase(),
            )
          : undefined;
        return (
          <Link
            key={prospect.id}
            to="/prospecting"
            className="group flex items-center gap-3 rounded-xl border border-border bg-card p-3 transition-[border-color,background-color] hover:border-accent/40 hover:bg-surface-muted/40"
          >
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
              <MapPin className="size-4" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-xs font-bold text-foreground group-hover:text-accent">
                {place?.name || "Estabelecimento importado"}
              </span>
              <span className="mt-1 block truncate text-[10px] text-muted-foreground">
                {place?.address || `Local ${prospect.placeId.slice(0, 12)}…`}
              </span>
              <span className="mt-1 block truncate text-[10px] text-muted-foreground">
                Tel.: {client?.phone || place?.phone || "Não informado"}
              </span>
              <span className="block truncate text-[10px] text-muted-foreground">
                E-mail: {client?.email || "Não informado pelo Google"}
              </span>
            </span>
            <span className="shrink-0 rounded-full bg-surface-muted px-2 py-1 text-[9px] font-semibold text-muted-foreground">
              {stageLabels[prospect.stage]}
            </span>
          </Link>
        );
      })}
      {prospectsWithoutWebsite.length > 8 ? (
        <p className="pt-2 text-center text-[10px] text-muted-foreground">
          + {prospectsWithoutWebsite.length - 8} no pipeline
        </p>
      ) : null}
    </div>
  );
}

function ClientsPage() {
  const { data, addClients, deleteAllClients } = useStore();
  const { session } = useAuth();
  const [searchQuery, setSearchQuery] = useState("");
  const [importOpen, setImportOpen] = useState(false);
  const filteredClients = useMemo(() => {
    const query = searchQuery.toLowerCase().trim();
    if (!query) return data.clients;
    return data.clients.filter((client) =>
      [client.name, client.company, client.email, client.phone].some((value) =>
        String(value || "")
          .toLowerCase()
          .includes(query),
      ),
    );
  }, [data.clients, searchQuery]);

  const handleImport = (clients: ImportableClient[]) => {
    const count = addClients(clients);
    if (count)
      toast.success(`${count} ${count === 1 ? "cliente importado" : "clientes importados"}.`);
  };

  const handleDeleteAll = () => {
    const count = data.clients.length;
    if (!count) return;
    if (
      !window.confirm(
        `Apagar os ${count} clientes da base? Projetos, tarefas e lançamentos financeiros serão preservados sem o vínculo ativo com o cliente.`,
      )
    )
      return;
    deleteAllClients();
    toast.success(
      `${count} ${count === 1 ? "cliente removido" : "clientes removidos"}. O histórico foi preservado.`,
    );
  };

  return (
    <div className="space-y-6 pb-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-accent">Relacionamento</p>
          <h1 className="mt-1 text-3xl font-black tracking-tight text-foreground sm:text-4xl">
            Clientes
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
            Sua base de relacionamento, projetos e oportunidades em um só lugar.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => setImportOpen(true)}
            className="rounded-full text-xs font-semibold"
          >
            <Upload className="size-3.5" /> Importar vários
          </Button>
          {data.clients.length > 0 ? (
            <Button
              type="button"
              variant="outline"
              onClick={handleDeleteAll}
              className="rounded-full border-danger/30 text-xs font-semibold text-danger hover:bg-danger-soft"
            >
              <Trash2 className="size-3.5" /> Apagar todos ({data.clients.length})
            </Button>
          ) : null}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="surface-card p-4">
          <p className="text-xs text-muted-foreground">Clientes na base</p>
          <p className="numeric mt-2 text-2xl font-black text-foreground">{data.clients.length}</p>
        </div>
        <div className="surface-card p-4">
          <p className="text-xs text-muted-foreground">Oportunidades</p>
          <p className="numeric mt-2 text-2xl font-black text-accent">
            {data.prospects.filter((prospect) => prospect.tags.includes("sem site")).length}
          </p>
        </div>
        <div className="surface-card p-4">
          <p className="text-xs text-muted-foreground">Próximos contatos</p>
          <p className="numeric mt-2 text-2xl font-black text-warning">
            {data.prospects.filter((prospect) => prospect.nextActionAt).length}
          </p>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.45fr)_minmax(320px,0.7fr)]">
        <section className="min-w-0 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-foreground">Sua base</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                {filteredClients.length} registros encontrados
              </p>
            </div>
            <div className="relative w-full sm:w-72">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Buscar cliente…"
                aria-label="Buscar cliente"
                className="h-9 rounded-full pl-9 text-xs"
              />
            </div>
          </div>
          {filteredClients.length === 0 ? (
            <div className="surface-card p-10 text-center">
              <EmptyState
                title="Nenhum cliente encontrado"
                description="Ajuste sua busca ou adicione um novo cliente à base."
              />
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-border bg-card">
              <div className="hidden grid-cols-[minmax(180px,1.2fr)_minmax(140px,0.8fr)_120px_32px] gap-4 border-b border-border bg-surface-muted/40 px-4 py-3 text-[10px] font-bold text-muted-foreground sm:grid">
                <span>Cliente</span>
                <span>Contato</span>
                <span>Projetos</span>
                <span />
              </div>
              <div className="divide-y divide-border">
                {filteredClients.map((client) => {
                  const projectCount = data.projects.filter(
                    (project) => project.clientId === client.id,
                  ).length;
                  const name = String(client.name || "Sem nome");
                  const company = String(client.company || "");
                  const email = String(client.email || "");
                  const phone = String(client.phone || "");
                  return (
                    <Link
                      key={client.id}
                      to="/clients/$id"
                      params={{ id: client.id }}
                      className="group grid gap-3 px-4 py-4 transition-[background-color] hover:bg-surface-muted/40 sm:grid-cols-[minmax(180px,1.2fr)_minmax(140px,0.8fr)_120px_32px] sm:items-center sm:gap-4"
                    >
                      <span className="flex min-w-0 items-center gap-3">
                        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-ink text-xs font-black text-ink-foreground">
                          {name.slice(0, 2).toUpperCase()}
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-bold text-foreground group-hover:text-accent">
                            {name}
                          </span>
                          <span className="mt-1 block truncate text-xs text-muted-foreground">
                            {company || "Sem empresa"}
                          </span>
                        </span>
                      </span>
                      <span className="grid min-w-0 gap-1 text-xs text-muted-foreground">
                        <span className="flex min-w-0 items-center gap-2">
                          <Mail className="size-3 shrink-0" />
                          <span className="truncate">{email || "Sem e-mail"}</span>
                        </span>
                        <span className="flex items-center gap-2">
                          <Phone className="size-3 shrink-0" />
                          {phone || "Sem telefone"}
                        </span>
                      </span>
                      <span className="flex items-center gap-2 text-xs text-muted-foreground">
                        <FolderKanban className="size-3.5 text-accent" /> {projectCount}{" "}
                        {projectCount === 1 ? "projeto" : "projetos"}
                      </span>
                      <ArrowUpRight className="hidden size-4 text-muted-foreground group-hover:text-accent sm:block" />
                    </Link>
                  );
                })}
              </div>
            </div>
          )}
        </section>
        <section className="surface-card min-w-0 p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-foreground">Oportunidades</h2>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">
                Negócios que você decidiu acompanhar.
              </p>
            </div>
            <span className="flex size-9 items-center justify-center rounded-xl bg-accent-soft text-accent">
              <Users className="size-4" />
            </span>
          </div>
          <div className="mt-5">
            <ProspectSummary prospects={data.prospects} clients={data.clients} session={session} />
          </div>
        </section>
      </div>
      <ImportClientsDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        existing={data.clients}
        onImport={handleImport}
      />
    </div>
  );
}
