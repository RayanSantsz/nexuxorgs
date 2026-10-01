import { useState, useMemo } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  Globe,
  Plus,
  Search,
  ExternalLink,
  Github,
  Trash2,
  Edit,
  DollarSign,
  Layers,
  Calendar,
  Code2,
  Image as ImageIcon,
  CheckCircle2,
  Upload,
} from "lucide-react";
import { useStore } from "@/lib/store";
import { brl, shortDate } from "@/lib/format";
import { safePublicHttpUrl, safeUrl, safeImageUrl } from "@/lib/utils";
import type { ShowcaseProject } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { FinancialValue } from "@/components/financial-value";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";

export const Route = createFileRoute("/portfolio")({
  component: PortfolioPage,
});

const CATEGORIES = [
  "Todos",
  "SaaS",
  "E-commerce",
  "Landing Page",
  "Web App",
  "Mobile",
  "API & Backend",
] as const;

export function PortfolioPage() {
  const { data, addShowcaseProject, updateShowcaseProject, deleteShowcaseProject } = useStore();

  const [activeCategory, setActiveCategory] = useState<string>("Todos");
  const [searchQuery, setSearchQuery] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<ShowcaseProject | null>(null);
  const [projectId, setProjectId] = useState("");

  // Form states
  const [name, setName] = useState("");
  const [category, setCategory] = useState("SaaS");
  const [price, setPrice] = useState("12000");
  const [liveUrl, setLiveUrl] = useState("");
  const [repoUrl, setRepoUrl] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [techInput, setTechInput] = useState("React, Tailwind CSS, Node.js");
  const [completedAt, setCompletedAt] = useState(() => new Date().toISOString().slice(0, 10));
  const [description, setDescription] = useState("");

  const openNewModal = () => {
    setEditingProject(null);
    setProjectId("");
    setName("");
    setCategory("SaaS");
    setPrice("12000");
    setLiveUrl("");
    setRepoUrl("");
    setImageUrl("");
    setTechInput("React, Tailwind CSS, Node.js");
    setCompletedAt(new Date().toISOString().slice(0, 10));
    setDescription("");
    setModalOpen(true);
  };

  const openEditModal = (proj: ShowcaseProject) => {
    setEditingProject(proj);
    setProjectId(proj.projectId || "");
    setName(proj.name);
    setCategory(proj.category);
    setPrice(String(proj.price || 0));
    setLiveUrl(proj.liveUrl || "");
    setRepoUrl(proj.repoUrl || "");
    setImageUrl(proj.imageUrl || "");
    setTechInput((proj.technologies || []).join(", "));
    setCompletedAt(proj.completedAt || new Date().toISOString().slice(0, 10));
    setDescription(proj.description || "");
    setModalOpen(true);
  };

  // Image file upload handler (converts to base64 Data URL)
  const handleImageFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      alert("A imagem selecionada deve ter no máximo 5MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = (event) => {
      const result = event.target?.result as string;
      if (result) setImageUrl(result);
    };
    reader.readAsDataURL(file);
  };

  // Auto screenshot from live URL
  const handleAutoScreenshot = () => {
    if (!liveUrl.trim()) {
      alert("Insira primeiro o link do site publicado para capturar a tela.");
      return;
    }
    const sanitized = safePublicHttpUrl(liveUrl);
    if (sanitized) {
      const capture = `https://image.thum.io/get/width/800/crop/600/${sanitized}`;
      setImageUrl(capture);
    } else {
      alert("Informe um endereço público válido para capturar a tela.");
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const techs = techInput
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);

    const payload = {
      name: name.trim(),
      category: category.trim() || "Web App",
      price: Math.max(0, Number(price) || 0),
      liveUrl: liveUrl.trim() || undefined,
      repoUrl: repoUrl.trim() || undefined,
      imageUrl: imageUrl.trim() || undefined,
      technologies: techs.length > 0 ? techs : ["Full Stack"],
      completedAt: completedAt || new Date().toISOString().slice(0, 10),
      description: description.trim(),
      projectId: projectId || undefined,
    };

    if (editingProject) {
      updateShowcaseProject(editingProject.id, payload);
    } else {
      addShowcaseProject(payload);
    }

    setModalOpen(false);
  };

  const handleDelete = (id: string, projName: string) => {
    if (confirm(`Tem certeza de que deseja remover o projeto "${projName}" do portfólio?`)) {
      deleteShowcaseProject(id);
    }
  };

  const linkedProjects = data.projects;

  // Filtered showcase list
  const showcaseList = useMemo(() => {
    const list = data.showcase || [];
    return list.filter((item) => {
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.technologies.some((t) => t.toLowerCase().includes(q)) ||
        item.category.toLowerCase().includes(q);

      const matchesCat = activeCategory === "Todos" || item.category === activeCategory;

      return matchesSearch && matchesCat;
    });
  }, [data.showcase, searchQuery, activeCategory]);

  // High-level statistics
  const totalValue = (data.showcase || []).reduce((acc, p) => acc + (p.price || 0), 0);
  const totalCount = (data.showcase || []).length;
  const avgTicket = totalCount > 0 ? totalValue / totalCount : 0;

  const allTechs = Array.from(
    new Set((data.showcase || []).flatMap((p) => p.technologies || [])),
  ).slice(0, 6);

  return (
    <div className="space-y-6 pb-12 animate-in fade-in-50 duration-300">
      {/* Top Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Vitrine Comercial • Sistemas Desenvolvidos
            </span>
            <span className="inline-flex size-2 rounded-full bg-accent" />
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Projetos Desenvolvidos
          </h1>
          <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">
            Vitrine com miniaturas visuais, links de produção, código-fonte no Git e valores
            cobrados.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            onClick={openNewModal}
            className="rounded-full bg-ink px-4 text-xs font-semibold text-ink-foreground shadow-sm hover:opacity-90 active:scale-95 transition-all"
          >
            <Plus className="size-3.5 mr-1.5 stroke-[2.5]" />
            Adicionar Projeto
          </Button>
        </div>
      </div>

      {/* KPI Metric Summary Strip */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="surface-card p-4">
          <span className="metadata block">Valor Total do Portfólio</span>
          <p className="numeric mt-1 text-2xl font-extrabold text-foreground"><FinancialValue value={brl(totalValue)} /></p>
          <p className="text-[10px] text-muted-foreground mt-0.5">Soma dos orçamentos cobrados</p>
        </div>

        <div className="surface-card p-4">
          <span className="metadata block">Sistemas Concluídos</span>
          <p className="numeric mt-1 text-2xl font-extrabold text-foreground">{totalCount}</p>
          <p className="text-[10px] text-accent mt-0.5">Projetos em produção ou entregues</p>
        </div>

        <div className="surface-card p-4">
          <span className="metadata block">Ticket Médio</span>
          <p className="numeric mt-1 text-2xl font-extrabold text-foreground"><FinancialValue value={brl(avgTicket)} /></p>
          <p className="text-[10px] text-muted-foreground mt-0.5">Média por sistema desenvolvido</p>
        </div>

        <div className="surface-card p-4">
          <span className="metadata block">Stack Tecnológica</span>
          <p className="numeric mt-1 text-2xl font-extrabold text-foreground">
            {allTechs.length > 0 ? `${allTechs.length}+` : "0"}
          </p>
          <p className="text-[10px] text-muted-foreground mt-0.5 truncate">
            {allTechs.length > 0 ? allTechs.slice(0, 3).join(", ") : "Nenhuma tecnologia"}
          </p>
        </div>
      </div>

      {/* Search & Category Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Search */}
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar por nome, stack ou categoria…"
            aria-label="Buscar projetos por nome, stack ou categoria"
            className="h-9 w-full rounded-full border border-border bg-card pl-9 pr-4 text-xs text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>

        {/* Category Pills */}
        <div className="flex items-center gap-1 overflow-x-auto max-w-full pb-1 rounded-2xl bg-surface-muted p-1 text-xs">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => setActiveCategory(cat)}
              className={`rounded-xl px-3 py-1 font-medium transition-all shrink-0 ${
                activeCategory === cat
                  ? "bg-card text-foreground shadow-sm font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Grid of Showcase Projects */}
      {showcaseList.length === 0 ? (
        <div className="surface-card p-12 text-center rounded-3xl space-y-4">
          <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-surface-muted text-muted-foreground">
            <Globe className="size-6 stroke-[1.5]" />
          </div>
          <div>
            <h3 className="text-base font-bold text-foreground">
              Nenhum projeto no portfólio ainda
            </h3>
            <p className="text-xs text-muted-foreground max-w-md mx-auto mt-1">
              Cadastre os sites, sistemas e aplicativos que você já desenvolveu para exibir suas
              telas em miniatura, links públicos, repositórios Git e valores cobrados.
            </p>
          </div>
          <div className="flex items-center justify-center gap-3 pt-2">
            <Button
              size="sm"
              onClick={openNewModal}
              className="rounded-full bg-ink text-xs font-semibold text-ink-foreground shadow-sm hover:opacity-90"
            >
              <Plus className="size-3 mr-1.5" /> Adicionar Primeiro Projeto
            </Button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {showcaseList.map((item) => {
            const live = safeUrl(item.liveUrl);
            const repo = safeUrl(item.repoUrl);
            const image = safeImageUrl(item.imageUrl);

            // Fallback screenshot thumbnail if no direct image provided
            const thumbnailSrc =
              image || (live ? `https://image.thum.io/get/width/800/crop/600/${live}` : null);

            return (
              <div
                key={item.id}
                className="group surface-card card-hover overflow-hidden rounded-3xl flex flex-col justify-between border border-border/80 hover:border-border-strong transition-all duration-300 shadow-xs hover:shadow-soft"
              >
                <div>
                  {/* Thumbnail / Screenshot Header Frame */}
                  <div className="relative aspect-video w-full overflow-hidden bg-surface-muted border-b border-border/70 flex items-center justify-center">
                    {thumbnailSrc ? (
                      <img
                        src={thumbnailSrc}
                        alt={item.name}
                        loading="lazy"
                        onError={(e) => {
                          // If remote image fails, replace with sleek browser mockup
                          (e.currentTarget as HTMLImageElement).style.display = "none";
                        }}
                        className="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-105"
                      />
                    ) : (
                      /* Sleek Minimalist Browser Frame Placeholder */
                      <div className="flex flex-col items-center justify-center p-6 text-center space-y-2 select-none w-full h-full bg-gradient-to-br from-surface-muted to-secondary/60">
                        <div className="flex size-12 items-center justify-center rounded-2xl bg-card border border-border text-accent shadow-xs">
                          <Globe className="size-6" />
                        </div>
                        <span className="text-xs font-bold tracking-tight text-foreground">
                          {item.name}
                        </span>
                        <span className="text-[10px] text-muted-foreground">
                          {item.category} • {shortDate(item.completedAt)}
                        </span>
                      </div>
                    )}

                    {/* Top Floating Badges: Category & Price */}
                    <div className="absolute top-3 left-3 right-3 flex items-center justify-between pointer-events-none">
                      <span className="rounded-full bg-background/90 backdrop-blur-md px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-foreground shadow-xs border border-border/60">
                        {item.category}
                      </span>

                      <span className="numeric rounded-full bg-ink px-3 py-1 text-xs font-extrabold text-ink-foreground shadow-sm">
                        <FinancialValue value={brl(item.price)} />
                      </span>
                    </div>

                    {/* Live Dot Indicator */}
                    {live && (
                      <div className="absolute bottom-3 left-3 flex items-center gap-1.5 rounded-full bg-background/90 backdrop-blur-md px-2 py-0.5 text-[10px] font-semibold text-success shadow-xs border border-border/60">
                        <span className="size-1.5 rounded-full bg-success animate-pulse" />
                        Online
                      </div>
                    )}
                  </div>

                  {/* Card Details Body */}
                  <div className="p-5 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-base font-bold tracking-tight text-foreground group-hover:text-accent transition-colors">
                          {item.name}
                        </h3>
                        <p className="text-[11px] text-muted-foreground flex items-center gap-1 mt-0.5">
                          <Calendar className="size-3" /> Concluído em {shortDate(item.completedAt)}
                        </p>
                      </div>
                    </div>

                    {item.description && (
                      <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
                        {item.description}
                      </p>
                    )}

                    {/* Technologies Pills */}
                    {item.technologies && item.technologies.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {item.technologies.map((tech) => (
                          <span
                            key={tech}
                            className="rounded-md border border-border bg-surface-muted/60 px-2 py-0.5 text-[10px] font-medium text-foreground"
                          >
                            {tech}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Card Footer Actions */}
                <div className="border-t border-border p-4 bg-surface-muted/30 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {live ? (
                      <a
                        href={live}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-xl bg-card border border-border px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-secondary transition-colors"
                      >
                        <ExternalLink className="size-3 text-accent" />
                        Visitar
                      </a>
                    ) : (
                      <span className="text-[11px] text-muted-foreground italic">Sem link web</span>
                    )}

                    {repo && (
                      <a
                        href={repo}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-xl bg-card border border-border px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-secondary transition-colors"
                        title="Abrir repositório Git"
                      >
                        <Github className="size-3 text-muted-foreground" />
                        Código
                      </a>
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => openEditModal(item)}
                      className="rounded-lg p-1.5 text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
                      title="Editar projeto"
                    >
                      <Edit className="size-3.5" />
                    </button>
                    <button
                      onClick={() => handleDelete(item.id, item.name)}
                      className="rounded-lg p-1.5 text-muted-foreground hover:text-danger hover:bg-danger-soft transition-colors"
                      title="Excluir projeto"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal: Adicionar / Editar Projeto Desenvolvido */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-xl rounded-3xl border border-border bg-card p-6 shadow-lift max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold tracking-tight">
              {editingProject ? "Editar Projeto Desenvolvido" : "Adicionar Projeto Desenvolvido"}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4 pt-2">
            {/* Nome do Projeto */}
            <div>
              <label className="text-xs font-semibold text-muted-foreground">
                Nome do Projeto *
              </label>
              <input
                required
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="ex: Plataforma SaaS Nexus"
                className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
              />
            </div>

            {/* Categoria e Valor */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-muted-foreground">Categoria</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium text-foreground focus:outline-none"
                >
                  <option value="SaaS">SaaS</option>
                  <option value="E-commerce">E-commerce</option>
                  <option value="Landing Page">Landing Page</option>
                  <option value="Web App">Web App</option>
                  <option value="Mobile">Mobile App</option>
                  <option value="API & Backend">API & Backend</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-muted-foreground">
                  Valor Cobrado / Preço (R$) *
                </label>
                <input
                  required
                  type="number"
                  step="100"
                  min="0"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="ex: 15000"
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium text-foreground focus:outline-none"
                />
              </div>
            </div>

            {!editingProject ? (
              <div>
                <label className="text-xs font-semibold text-muted-foreground" htmlFor="portfolio-project">
                  Projeto relacionado
                </label>
                <select
                  id="portfolio-project"
                  value={projectId}
                  onChange={(event) => setProjectId(event.target.value)}
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium text-foreground focus:outline-none"
                >
                  <option value="">Criar projeto concluído automaticamente</option>
                  {linkedProjects.map((project) => (
                    <option key={project.id} value={project.id}>
                      {project.name}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-[10px] text-muted-foreground">
                  O preço gera uma receita prevista no financeiro; confirme o recebimento ao pagar.
                </p>
              </div>
            ) : editingProject.projectId ? (
              <p className="text-[10px] text-muted-foreground">
                Vinculado ao projeto {linkedProjects.find((project) => project.id === editingProject.projectId)?.name || "preservado no histórico"}.
                O preço atualiza apenas a receita ainda não recebida.
              </p>
            ) : (
              <p className="text-[10px] text-muted-foreground">
                Este item antigo permanece sem vínculo financeiro automático.
              </p>
            )}

            {/* Links: Live URL & Repo URL */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-muted-foreground">
                  Link do Site / Sistema
                </label>
                <input
                  type="text"
                  value={liveUrl}
                  onChange={(e) => setLiveUrl(e.target.value)}
                  placeholder="https://meuprojeto.com"
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium text-foreground focus:outline-none"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-muted-foreground">
                  Link do Repositório Git
                </label>
                <input
                  type="text"
                  value={repoUrl}
                  onChange={(e) => setRepoUrl(e.target.value)}
                  placeholder="https://github.com/usuario/repo"
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium text-foreground focus:outline-none"
                />
              </div>
            </div>

            {/* Foto em Miniatura / Screenshot */}
            <div className="space-y-2 rounded-2xl border border-border bg-surface-muted/50 p-3.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                  <ImageIcon className="size-3.5 text-accent" /> Foto em Miniatura da Tela Inicial
                </label>
                {liveUrl && (
                  <button
                    type="button"
                    onClick={handleAutoScreenshot}
                    className="text-[11px] font-semibold text-accent hover:underline"
                  >
                    Capturar do Link
                  </button>
                )}
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-3">
                <input
                  type="text"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="Cole o link da imagem (URL) ou use o upload abaixo..."
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium text-foreground focus:outline-none"
                />

                <label className="cursor-pointer shrink-0 inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-2 text-xs font-semibold text-foreground hover:bg-secondary">
                  <Upload className="size-3.5" />
                  <span>Upload</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageFile}
                    className="hidden"
                  />
                </label>
              </div>

              {/* Preview da Miniatura */}
              {imageUrl && (
                <div className="relative aspect-video w-full max-h-36 overflow-hidden rounded-xl border border-border bg-black/5 mt-2">
                  <img
                    src={imageUrl}
                    alt="Preview miniatura"
                    className="h-full w-full object-cover object-top"
                  />
                  <button
                    type="button"
                    onClick={() => setImageUrl("")}
                    className="absolute top-2 right-2 rounded-full bg-background/80 p-1 text-xs text-danger hover:bg-background"
                  >
                    Remover
                  </button>
                </div>
              )}
            </div>

            {/* Tecnologias & Data de Conclusão */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-muted-foreground">
                  Tecnologias (separadas por vírgula)
                </label>
                <input
                  type="text"
                  value={techInput}
                  onChange={(e) => setTechInput(e.target.value)}
                  placeholder="React, Tailwind, Node.js, PostgreSQL"
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium text-foreground focus:outline-none"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-muted-foreground">
                  Data de Conclusão
                </label>
                <input
                  type="date"
                  value={completedAt}
                  onChange={(e) => setCompletedAt(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium text-foreground focus:outline-none"
                />
              </div>
            </div>

            {/* Descrição */}
            <div>
              <label className="text-xs font-semibold text-muted-foreground">
                Descrição / Destaques
              </label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Breve resumo da arquitetura, funcionalidades entregues e impacto comercial..."
                className="mt-1 w-full rounded-xl border border-border bg-background p-3 text-xs font-medium text-foreground focus:outline-none"
              />
            </div>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setModalOpen(false)}
                className="rounded-xl text-xs"
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                className="rounded-xl bg-ink text-xs font-semibold text-ink-foreground shadow-sm hover:opacity-90"
              >
                {editingProject ? "Salvar Alterações" : "Adicionar ao Portfólio"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
