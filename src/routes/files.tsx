import { useState, useMemo } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  FileText,
  Upload,
  Search,
  FolderKanban,
  Download,
  Trash2,
  FileCode,
  FileSpreadsheet,
  Palette,
  Paperclip,
  Plus,
} from "lucide-react";
import { useStore } from "@/lib/store";
import { shortDate } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/kit";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";

export const Route = createFileRoute("/files")({
  component: FilesPage,
});

type FileFilter = "all" | "pdf" | "design" | "code" | "sheet";

const KIND_ICONS: Record<string, { icon: typeof FileText; color: string; bg: string }> = {
  pdf: { icon: FileText, color: "text-red-500", bg: "bg-red-500/10" },
  design: { icon: Palette, color: "text-purple-500", bg: "bg-purple-500/10" },
  code: { icon: FileCode, color: "text-blue-500", bg: "bg-blue-500/10" },
  sheet: { icon: FileSpreadsheet, color: "text-emerald-500", bg: "bg-emerald-500/10" },
};

const DEFAULT_KIND_CONF = { icon: FileText, color: "text-red-500", bg: "bg-red-500/10" };

function FilesPage() {
  const { data, addFile, deleteFile } = useStore();

  const [activeFilter, setActiveFilter] = useState<FileFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedProject, setSelectedProject] = useState("all");
  const [uploadOpen, setUploadOpen] = useState(false);

  // Upload modal state
  const [fileName, setFileName] = useState("");
  const [fileSize, setFileSize] = useState("1.5 MB");
  const [fileKind, setFileKind] = useState("pdf");
  const [fileProjId, setFileProjId] = useState("");

  const projectMap = useMemo(() => {
    return new Map(data.projects.map((p) => [p.id, p]));
  }, [data.projects]);

  const filteredFiles = useMemo(() => {
    return data.files.filter((f) => {
      const q = searchQuery.toLowerCase().trim();
      const proj = projectMap.get(f.projectId || "");
      const matchesSearch =
        !q || f.name.toLowerCase().includes(q) || (proj?.name.toLowerCase().includes(q) ?? false);

      const matchesKind = activeFilter === "all" || f.kind === activeFilter;
      const matchesProject = selectedProject === "all" || f.projectId === selectedProject;

      return matchesSearch && matchesKind && matchesProject;
    });
  }, [data.files, searchQuery, activeFilter, selectedProject, projectMap]);

  const handleUploadSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fileName.trim()) return;
    addFile({
      name: fileName.trim(),
      size: fileSize.trim() || "1.2 MB",
      kind: fileKind,
      projectId: fileProjId || undefined,
    });
    setFileName("");
    setUploadOpen(false);
  };

  return (
    <div className="space-y-6 pb-12 animate-in fade-in-50 duration-300">
      {/* Top Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Repositório • Ativos
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Arquivos
          </h1>
          <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">
            Contratos, especificações técnicas, entregáveis de design e arquivos de projeto.
          </p>
        </div>

        <Button
          onClick={() => setUploadOpen(true)}
          className="rounded-full bg-ink px-4 text-xs font-semibold text-ink-foreground shadow-sm hover:opacity-90"
        >
          <Upload className="size-3.5 mr-1.5 stroke-[2.5]" />
          Enviar Arquivo
        </Button>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Search */}
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar arquivos…"
            aria-label="Filtrar arquivos por nome ou projeto"
            className="h-9 w-full rounded-full border border-border bg-card pl-9 pr-4 text-xs text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>

        <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap overflow-x-auto max-w-full pb-1">
          {/* File Kind Tabs */}
          <div className="flex items-center rounded-2xl bg-surface-muted p-1 text-xs shrink-0">
            {(
              [
                { id: "all", label: "Todos" },
                { id: "pdf", label: "PDF" },
                { id: "design", label: "Design" },
                { id: "code", label: "Código" },
                { id: "sheet", label: "Planilhas" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveFilter(tab.id)}
                className={`rounded-xl px-3 py-1 font-medium capitalize transition-all shrink-0 ${
                  activeFilter === tab.id
                    ? "bg-card text-foreground shadow-sm font-semibold"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Project Filter */}
          <select
            value={selectedProject}
            onChange={(e) => setSelectedProject(e.target.value)}
            aria-label="Filtrar arquivos por projeto"
            className="h-9 rounded-xl border border-border bg-card px-3 text-xs font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring w-full sm:w-auto shrink-0"
          >
            <option value="all">Todos os Projetos</option>
            {data.projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Files Grid */}
      {filteredFiles.length === 0 ? (
        <div className="surface-card p-12 text-center">
          <EmptyState
            title="Nenhum arquivo encontrado"
            description="Nenhum ativo ou documento corresponde aos filtros aplicados."
            action={
              <Button
                size="sm"
                onClick={() => setUploadOpen(true)}
                className="rounded-full bg-ink px-4 text-xs font-semibold text-ink-foreground"
              >
                <Plus className="size-3.5 mr-1" /> Enviar Arquivo
              </Button>
            }
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredFiles.map((file) => {
            const proj = file.projectId ? projectMap.get(file.projectId) : null;
            const conf = KIND_ICONS[file.kind] || DEFAULT_KIND_CONF;
            const Icon = conf.icon;

            return (
              <div
                key={file.id}
                className="group surface-card card-hover p-5 flex flex-col justify-between space-y-4"
              >
                <div>
                  <div className="flex items-start justify-between">
                    <div
                      className={`flex size-11 items-center justify-center rounded-2xl ${conf.bg} ${conf.color}`}
                    >
                      <Icon className="size-5" />
                    </div>

                    <span className="rounded-md border border-border bg-surface-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground uppercase">
                      {file.kind}
                    </span>
                  </div>

                  <div className="mt-4">
                    <h3 className="font-bold text-foreground text-sm group-hover:text-accent transition-colors truncate">
                      {file.name}
                    </h3>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      {file.size} • Enviado em {shortDate(file.uploadedAt)}
                    </p>
                    {proj && (
                      <span className="mt-2 inline-block rounded-md bg-secondary px-2 py-0.5 text-[10px] font-medium text-secondary-foreground truncate max-w-full">
                        {proj.name}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-border pt-3 text-xs">
                  <button
                    onClick={() => alert(`Baixando arquivo: ${file.name}`)}
                    className="flex items-center gap-1.5 font-semibold text-accent hover:underline"
                  >
                    <Download className="size-3.5" /> Baixar
                  </button>

                  <button
                    onClick={() => deleteFile(file.id)}
                    className="text-muted-foreground hover:text-danger p-1"
                    title="Excluir arquivo"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Upload File Modal */}
      <Dialog open={uploadOpen} onOpenChange={setUploadOpen}>
        <DialogContent className="max-w-md rounded-3xl border border-border bg-card p-6 shadow-lift">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold tracking-tight">
              Enviar Novo Arquivo
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleUploadSubmit} className="space-y-4 pt-2">
            <div>
              <label className="text-xs font-semibold text-muted-foreground">Nome do Arquivo</label>
              <input
                required
                type="text"
                value={fileName}
                onChange={(e) => setFileName(e.target.value)}
                placeholder="ex: Contrato-Prestacao-Servicos.pdf"
                className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium text-foreground focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-muted-foreground">
                  Tipo de Arquivo
                </label>
                <select
                  value={fileKind}
                  onChange={(e) => setFileKind(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium text-foreground focus:outline-none"
                >
                  <option value="pdf">Documento PDF</option>
                  <option value="design">Design / Figma</option>
                  <option value="code">Código / YAML</option>
                  <option value="sheet">Planilha / Dados</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-muted-foreground">
                  Tamanho do Arquivo
                </label>
                <input
                  type="text"
                  value={fileSize}
                  onChange={(e) => setFileSize(e.target.value)}
                  placeholder="ex: 2.4 MB"
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium text-foreground focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-muted-foreground">
                Projeto Vinculado
              </label>
              <select
                value={fileProjId}
                onChange={(e) => setFileProjId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium text-foreground focus:outline-none"
              >
                <option value="">Nenhum (Geral do Espaço de Trabalho)</option>
                {data.projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setUploadOpen(false)}
                className="rounded-xl text-xs"
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                className="rounded-xl bg-ink text-xs font-semibold text-ink-foreground"
              >
                Salvar Arquivo
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
