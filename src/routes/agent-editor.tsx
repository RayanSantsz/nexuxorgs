import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Copy, Plus, RotateCcw, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { PageHeader, Pill } from "@/components/kit";
import { AgentAvatar } from "@/components/agents/agent-avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useStore } from "@/lib/store";
import { AGENT_BY_ID, AGENT_CATALOG, AGENT_TOOLS } from "@/lib/agents/catalog";
import { configuredAgents } from "@/lib/agents/definitions";
import { cn } from "@/lib/utils";
import {
  ACCESSORIES,
  COMMUNICATION_LABELS,
  DEFAULT_COMMUNICATION_STYLE,
  FACE_SHAPES,
  HAIR_COLORS,
  HAIR_STYLES,
  OUTFITS,
  OUTFIT_COLORS,
  SKIN_TONES,
  defaultAppearanceFor,
  normalizeAppearance,
} from "@/lib/agents/appearance";
import {
  AGENT_PROFILE_STATUS_LABELS,
  AGENT_ROOM_LABELS,
  type AgentDefinition,
  type AgentLevel,
  type AgentRoom,
  type AgentToolId,
} from "@/lib/agents/model";

interface AgentEditorSearch {
  agent?: string | undefined;
}

export const Route = createFileRoute("/agent-editor")({
  validateSearch: (search: Record<string, unknown>): AgentEditorSearch => ({
    agent: typeof search["agent"] === "string" ? search["agent"].slice(0, 120) : undefined,
  }),
  component: AgentEditorPage,
});

function AgentEditorPage() {
  const { data, saveAgentDefinition, deleteAgentDefinition } = useStore();
  const search = Route.useSearch();
  const profiles = useMemo(() => configuredAgents(data.agentDefinitions), [data.agentDefinitions]);
  const [selectedId, setSelectedId] = useState(search.agent || AGENT_CATALOG[0]?.id || "");
  const [draft, setDraft] = useState<AgentDefinition | null>(null);
  useEffect(() => {
    if (search.agent) {
      setSelectedId(search.agent);
      setDraft(null);
    }
  }, [search.agent]);
  const selected = draft || profiles.find((agent) => agent.id === selectedId) || profiles[0];
  const isCustom = Boolean(selected && !AGENT_BY_ID.has(selected.id));
  const template = selected
    ? AGENT_BY_ID.get(selected.templateId || selected.id) || AGENT_CATALOG[0]
    : undefined;

  const choose = (id: string) => {
    setSelectedId(id);
    setDraft(null);
  };
  const edit = (patch: Partial<AgentDefinition>) => {
    if (selected) setDraft({ ...selected, ...patch });
  };
  const updateAppearance = (patch: Partial<NonNullable<AgentDefinition["appearance"]>>) => {
    if (!selected) return;
    const current = selected.appearance || defaultAppearanceFor(selected.id);
    edit({
      appearance: normalizeAppearance({ ...current, ...patch }, defaultAppearanceFor(selected.id)),
    });
  };
  const updateCommunication = (
    patch: Partial<NonNullable<AgentDefinition["communicationStyle"]>>,
  ) => {
    if (!selected) return;
    edit({
      communicationStyle: {
        ...(selected.communicationStyle || DEFAULT_COMMUNICATION_STYLE),
        ...patch,
      },
    });
  };
  const duplicate = () => {
    if (!selected) return;
    const id = `custom-${crypto.randomUUID()}`;
    setSelectedId(id);
    setDraft({
      ...selected,
      id,
      templateId: selected.templateId || selected.id,
      active: false,
      status: "draft",
      name: `${selected.name} (cópia)`,
      prompt: {
        ...selected.prompt,
        id: `agent.${id}.system`,
        version: "custom.1",
      },
    });
  };
  const hierarchyHasCycle = (agentId: string, managerId: string | null): boolean => {
    if (!managerId) return false;
    if (managerId === agentId) return true;
    const byId = new Map(profiles.map((agent) => [agent.id, agent]));
    let cursor = managerId;
    const visited = new Set<string>();
    while (cursor) {
      if (cursor === agentId) return true;
      if (visited.has(cursor)) return true;
      visited.add(cursor);
      cursor = byId.get(cursor)?.reportsTo || "";
    }
    return false;
  };
  const save = () => {
    if (!selected || !template) return;
    if (selected.name.trim().length < 2 || selected.prompt.system.trim().length < 20) {
      toast.error("Informe nome e instruções com pelo menos 20 caracteres.");
      return;
    }
    if (selected.reportsTo === selected.id) {
      toast.error("O agente não pode responder a si próprio.");
      return;
    }
    if (hierarchyHasCycle(selected.id, selected.reportsTo)) {
      toast.error("A hierarquia não pode formar um ciclo.");
      return;
    }
    saveAgentDefinition(selected);
    setDraft(null);
    toast.success(isCustom ? "Perfil de agente salvo como rascunho." : "Perfil do agente salvo.");
  };
  const remove = () => {
    if (!selected) return;
    if (
      !window.confirm(isCustom ? "Excluir este perfil de agente?" : "Restaurar o perfil original?")
    )
      return;
    deleteAgentDefinition(selected.id);
    choose(AGENT_CATALOG[0]?.id || "");
    toast.success(isCustom ? "Perfil excluído." : "Perfil original restaurado.");
  };

  return (
    <div className="space-y-6 pb-12">
      <PageHeader
        eyebrow="AGENTES / CONFIGURAÇÃO"
        title="Editor de agentes"
        description="Crie perfis, ajuste a hierarquia, as instruções e as ferramentas disponíveis. As alterações ficam no seu workspace."
        action={
          <Link
            to="/agent-creator"
            className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-ink px-4 text-xs font-semibold text-ink-foreground transition-opacity hover:opacity-90"
          >
            <Plus className="size-4" /> Criar agente
          </Link>
        }
      />
      <div className="grid gap-5 lg:grid-cols-[280px_minmax(0,1fr)]">
        <section className="surface-card p-3" aria-label="Lista de agentes">
          <div className="max-h-[700px] space-y-1 overflow-y-auto">
            {profiles.map((agent) => (
              <button
                key={agent.id}
                type="button"
                onClick={() => choose(agent.id)}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left ${selected?.id === agent.id ? "bg-accent-soft text-accent" : "text-foreground hover:bg-surface-muted"}`}
              >
                <AgentAvatar agent={agent} size={26} decorative />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-bold">{agent.name}</span>
                  <span className="block truncate text-[10px] text-muted-foreground">
                    {agent.role}
                  </span>
                </span>
                {!AGENT_BY_ID.has(agent.id) ? (
                  <span className="text-[9px] text-warning">Rascunho</span>
                ) : null}
              </button>
            ))}
            {isCustom && draft && !profiles.some((agent) => agent.id === draft.id) ? (
              <div className="rounded-xl bg-accent-soft px-3 py-2 text-xs font-bold text-accent">
                {draft.name} · novo
              </div>
            ) : null}
          </div>
        </section>
        {selected && template ? (
          <section className="surface-card space-y-5 p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="flex size-14 shrink-0 items-end justify-center overflow-hidden rounded-2xl border border-border bg-surface-muted/40">
                  <AgentAvatar agent={selected} size={48} decorative />
                </span>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-accent">
                    Perfil e capacidade
                  </p>
                  <h2 className="mt-1 text-lg font-bold text-foreground">{selected.name}</h2>
                  <p className="mt-1 text-[10px] text-muted-foreground">
                    Versão {selected.revision || 1}
                    {selected.updatedBy ? ` · editado por ${selected.updatedBy}` : ""}
                    {selected.updatedAt
                      ? ` · ${new Date(selected.updatedAt).toLocaleString("pt-BR")}`
                      : ""}
                  </p>
                </div>
              </div>
              <Pill
                tone={
                  selected.status === "active" || (!isCustom && !selected.status)
                    ? "success"
                    : selected.status === "blocked"
                      ? "danger"
                      : "warning"
                }
              >
                {AGENT_PROFILE_STATUS_LABELS[selected.status || (isCustom ? "draft" : "active")]}
              </Pill>
            </div>
            {isCustom ? (
              <p className="rounded-xl border border-warning/30 bg-warning-soft/10 p-3 text-xs leading-5 text-warning">
                Novo perfil salvo no workspace. Ele ainda não recebe tarefas automáticas: isso exige
                ligar o cargo a um fluxo de execução e testar suas ferramentas.
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">
                Este cargo já participa da orquestração. O executor atual usa regras e ferramentas
                versionadas; editar o prompt aqui prepara a configuração para a futura execução por
                modelo.
              </p>
            )}
            {isCustom ? (
              <div className="space-y-1.5">
                <label htmlFor="agent-template">Capacidade base</label>
                <select
                  id="agent-template"
                  value={selected.templateId || template.id}
                  onChange={(event) => {
                    const base = AGENT_BY_ID.get(event.target.value);
                    if (base)
                      edit({
                        templateId: base.id,
                        allowedTools: base.allowedTools,
                        permissions: base.permissions,
                        reviews: base.reviews,
                      });
                  }}
                  className="flex h-10 w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground"
                >
                  {AGENT_CATALOG.map((agent) => (
                    <option key={agent.id} value={agent.id}>
                      {agent.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="agent-name">Nome</label>
                <Input
                  id="agent-name"
                  value={selected.name}
                  onChange={(event) => edit({ name: event.target.value })}
                  maxLength={80}
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="agent-role">Cargo</label>
                <Input
                  id="agent-role"
                  value={selected.role}
                  onChange={(event) => edit({ role: event.target.value })}
                  maxLength={120}
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="agent-level">Nível</label>
                <select
                  id="agent-level"
                  value={selected.level}
                  onChange={(event) => edit({ level: event.target.value as AgentLevel })}
                  className="flex h-10 w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground"
                >
                  <option value="coordinator">Coordenação</option>
                  <option value="leader">Liderança</option>
                  <option value="specialist">Especialista</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="agent-manager">Responde a</label>
                <select
                  id="agent-manager"
                  value={selected.reportsTo || ""}
                  onChange={(event) => edit({ reportsTo: event.target.value || null })}
                  className="flex h-10 w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground"
                >
                  <option value="">Proprietário</option>
                  {profiles
                    .filter((agent) => agent.id !== selected.id)
                    .map((agent) => (
                      <option key={agent.id} value={agent.id}>
                        {agent.name}
                      </option>
                    ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="agent-room">Sala no escritório</label>
                <select
                  id="agent-room"
                  value={selected.room || "command"}
                  onChange={(event) => edit({ room: event.target.value as AgentRoom })}
                  className="flex h-10 w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground"
                >
                  {Object.entries(AGENT_ROOM_LABELS).map(([roomId, label]) => (
                    <option key={roomId} value={roomId}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="agent-specialty">Especialidade</label>
              <Input
                id="agent-specialty"
                value={selected.specialty}
                onChange={(event) => edit({ specialty: event.target.value })}
                maxLength={180}
              />
            </div>
            <details className="rounded-xl border border-border bg-surface-muted/20 p-3">
              <summary className="cursor-pointer text-[11px] font-semibold text-foreground">
                Aparência do personagem
              </summary>
              {(() => {
                const appearance = selected.appearance || defaultAppearanceFor(selected.id);
                return (
                  <div className="mt-3 grid gap-4 sm:grid-cols-[110px_minmax(0,1fr)]">
                    <div className="flex min-h-36 items-end justify-center overflow-hidden rounded-xl border border-border bg-background/50">
                      <AgentAvatar agent={selected} size={92} decorative />
                    </div>
                    <div className="space-y-3">
                      <div className="grid gap-2 sm:grid-cols-3">
                        <label className="space-y-1 text-[10px] text-muted-foreground">
                          Cabelo
                          <select
                            value={appearance.hairStyle}
                            onChange={(event) =>
                              updateAppearance({ hairStyle: event.target.value })
                            }
                            className="mt-1 h-8 w-full rounded-lg border border-border bg-background px-2 text-[10px] text-foreground"
                          >
                            {HAIR_STYLES.map((style) => (
                              <option key={style} value={style}>
                                {style}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="space-y-1 text-[10px] text-muted-foreground">
                          Rosto
                          <select
                            value={appearance.face}
                            onChange={(event) => updateAppearance({ face: event.target.value })}
                            className="mt-1 h-8 w-full rounded-lg border border-border bg-background px-2 text-[10px] text-foreground"
                          >
                            {FACE_SHAPES.map((face) => (
                              <option key={face} value={face}>
                                {face}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="space-y-1 text-[10px] text-muted-foreground">
                          Roupa
                          <select
                            value={appearance.outfit}
                            onChange={(event) => updateAppearance({ outfit: event.target.value })}
                            className="mt-1 h-8 w-full rounded-lg border border-border bg-background px-2 text-[10px] text-foreground"
                          >
                            {OUTFITS.map((outfit) => (
                              <option key={outfit} value={outfit}>
                                {outfit}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="space-y-1 text-[10px] text-muted-foreground">
                          Acessório
                          <select
                            value={appearance.accessory}
                            onChange={(event) =>
                              updateAppearance({ accessory: event.target.value })
                            }
                            className="mt-1 h-8 w-full rounded-lg border border-border bg-background px-2 text-[10px] text-foreground"
                          >
                            {ACCESSORIES.map((accessory) => (
                              <option key={accessory} value={accessory}>
                                {accessory}
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-[10px] text-muted-foreground">
                        <span className="flex items-center gap-1">
                          Pele:
                          <span className="flex gap-1">
                            {SKIN_TONES.map((tone) => (
                              <button
                                key={tone}
                                type="button"
                                aria-label={`Pele ${tone}`}
                                onClick={() => updateAppearance({ skinTone: tone })}
                                className={cn(
                                  "size-5 rounded-md border-2",
                                  appearance.skinTone === tone
                                    ? "border-accent"
                                    : "border-transparent",
                                )}
                                style={{ background: tone }}
                              />
                            ))}
                          </span>
                        </span>
                        <span className="flex items-center gap-1">
                          Cabelo:
                          <span className="flex gap-1">
                            {HAIR_COLORS.map((color) => (
                              <button
                                key={color}
                                type="button"
                                aria-label={`Cabelo ${color}`}
                                onClick={() => updateAppearance({ hairColor: color })}
                                className={cn(
                                  "size-5 rounded-md border-2",
                                  appearance.hairColor === color
                                    ? "border-accent"
                                    : "border-transparent",
                                )}
                                style={{ background: color }}
                              />
                            ))}
                          </span>
                        </span>
                        <span className="flex items-center gap-1">
                          Roupa:
                          <span className="flex gap-1">
                            {OUTFIT_COLORS.map((color) => (
                              <button
                                key={color}
                                type="button"
                                aria-label={`Roupa ${color}`}
                                onClick={() => updateAppearance({ outfitColor: color })}
                                className={cn(
                                  "size-5 rounded-md border-2",
                                  appearance.outfitColor === color
                                    ? "border-accent"
                                    : "border-transparent",
                                )}
                                style={{ background: color }}
                              />
                            ))}
                          </span>
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })()}
            </details>
            <div className="grid gap-3 sm:grid-cols-4">
              {(["formality", "concision", "initiative", "tone"] as const).map((field) => (
                <label key={field} className="space-y-1 text-[10px] text-muted-foreground">
                  {field === "formality"
                    ? "Formalidade"
                    : field === "concision"
                      ? "Concisão"
                      : field === "initiative"
                        ? "Iniciativa"
                        : "Tom"}
                  <select
                    value={(selected.communicationStyle || DEFAULT_COMMUNICATION_STYLE)[field]}
                    onChange={(event) => updateCommunication({ [field]: event.target.value })}
                    className="mt-1 h-8 w-full rounded-lg border border-border bg-background px-2 text-[10px] text-foreground"
                  >
                    {Object.entries(COMMUNICATION_LABELS[field]).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
            <div className="space-y-1.5">
              <label htmlFor="agent-prompt">Instruções do agente</label>
              <Textarea
                id="agent-prompt"
                value={selected.prompt.system}
                onChange={(event) =>
                  edit({
                    prompt: {
                      ...selected.prompt,
                      system: event.target.value,
                      version: `custom.${new Date().toISOString().slice(0, 10)}`,
                    },
                  })
                }
                className="min-h-56 font-mono text-xs"
                maxLength={10000}
              />
            </div>
            <div>
              <p className="text-xs font-bold text-foreground">Ferramentas permitidas</p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                Só é possível retirar ferramentas da capacidade base.
              </p>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {template.allowedTools.map((toolId: AgentToolId) => (
                  <label
                    key={toolId}
                    className="flex items-start gap-2 rounded-xl border border-border bg-surface-muted/20 p-2.5 text-[11px]"
                  >
                    <input
                      type="checkbox"
                      checked={selected.allowedTools.includes(toolId)}
                      onChange={(event) =>
                        edit({
                          allowedTools: event.target.checked
                            ? [...selected.allowedTools, toolId]
                            : selected.allowedTools.filter((id) => id !== toolId),
                        })
                      }
                      className="mt-0.5 size-4"
                    />
                    <span>
                      <strong className="block text-foreground">{AGENT_TOOLS[toolId].label}</strong>
                      <span className="text-muted-foreground">
                        {AGENT_TOOLS[toolId].description}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <label htmlFor="agent-timeout-editor">Tempo (segundos)</label>
                <Input
                  id="agent-timeout-editor"
                  type="number"
                  min={5}
                  max={900}
                  value={Math.round(selected.limits.timeoutMs / 1000)}
                  onChange={(event) =>
                    edit({
                      limits: { ...selected.limits, timeoutMs: Number(event.target.value) * 1000 },
                    })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="agent-attempts-editor">Tentativas</label>
                <Input
                  id="agent-attempts-editor"
                  type="number"
                  min={1}
                  max={5}
                  value={selected.limits.maxAttempts}
                  onChange={(event) =>
                    edit({
                      limits: { ...selected.limits, maxAttempts: Number(event.target.value) },
                    })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="agent-cost-editor">Custo máximo (R$)</label>
                <Input
                  id="agent-cost-editor"
                  type="number"
                  min={0}
                  step="0.01"
                  value={selected.limits.maxCostBrl}
                  onChange={(event) =>
                    edit({ limits: { ...selected.limits, maxCostBrl: Number(event.target.value) } })
                  }
                />
              </div>
            </div>
            <details className="rounded-xl border border-border bg-surface-muted/20 p-3">
              <summary className="cursor-pointer text-[11px] font-semibold text-foreground">
                Histórico de versões ({selected.changeLog?.length || 0})
              </summary>
              <div className="mt-3 space-y-2">
                {selected.changeLog?.length ? (
                  selected.changeLog.map((change, index) => (
                    <div
                      key={`${change.at}-${index}`}
                      className="rounded-lg bg-background/60 px-3 py-2 text-[10px]"
                    >
                      <p className="text-foreground">{change.summary}</p>
                      <p className="mt-1 text-muted-foreground">
                        {change.by} · {new Date(change.at).toLocaleString("pt-BR")}
                      </p>
                    </div>
                  ))
                ) : (
                  <p className="text-[10px] text-muted-foreground">
                    Nenhuma alteração registrada neste workspace. O perfil original veio do catálogo
                    versionado.
                  </p>
                )}
              </div>
            </details>
            <div className="flex flex-wrap gap-2 border-t border-border pt-4">
              <Button
                type="button"
                onClick={save}
                className="rounded-full bg-ink text-ink-foreground hover:opacity-90"
              >
                <Save className="mr-1.5 size-4" /> Salvar agente
              </Button>
              <Button type="button" variant="outline" onClick={duplicate} className="rounded-full">
                <Copy className="mr-1.5 size-4" /> Duplicar
              </Button>
              <Button type="button" variant="outline" onClick={remove} className="rounded-full">
                {isCustom ? (
                  <Trash2 className="mr-1.5 size-4" />
                ) : (
                  <RotateCcw className="mr-1.5 size-4" />
                )}
                {isCustom ? "Excluir perfil" : "Restaurar original"}
              </Button>
            </div>
          </section>
        ) : null}
      </div>
    </div>
  );
}
