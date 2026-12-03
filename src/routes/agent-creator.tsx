import { useEffect, useMemo, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronRight,
  Palette,
  RotateCcw,
  Save,
  Sparkles,
  Star,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Pill } from "@/components/kit";
import { AgentAvatar } from "@/components/agents/agent-avatar";
import { useStore } from "@/lib/store";
import { AGENT_BY_ID, AGENT_CATALOG, AGENT_TOOLS, AGENT_ROOM_BY_ID } from "@/lib/agents/catalog";
import { configuredAgents } from "@/lib/agents/definitions";
import {
  ACCESSORIES,
  APPEARANCE_PRESETS,
  COMMUNICATION_LABELS,
  DEFAULT_COMMUNICATION_STYLE,
  FACE_SHAPES,
  HAIR_COLORS,
  HAIR_STYLES,
  OUTFITS,
  OUTFIT_COLORS,
  SKIN_TONES,
  communicationInstruction,
  defaultAppearanceFor,
  SPRITE_VERSION,
} from "@/lib/agents/appearance";
import {
  AGENT_ROOM_LABELS,
  type AgentAppearance,
  type AgentAvatarPose,
  type AgentCommunicationStyle,
  type AgentDefinition,
  type AgentLevel,
  type AgentRoom,
  type AgentToolId,
} from "@/lib/agents/model";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/agent-creator")({ component: AgentCreatorPage });

type Step = 1 | 2 | 3 | 4;

interface SavedAppearance {
  id: string;
  name: string;
  appearance: AgentAppearance;
}

const SAVED_APPEARANCE_KEY = "nexus_agent_appearance_favorites_v1";

const STEP_LABELS = ["Modelo", "Aparência", "Função", "Revisão"];

const POSE_OPTIONS: Array<{ id: AgentAvatarPose; label: string }> = [
  { id: "idle", label: "Parado" },
  { id: "work", label: "Trabalhando" },
  { id: "meet", label: "Reunião" },
  { id: "rest", label: "Descanso" },
];

const MODEL_ROOM_EXAMPLE: Record<string, string> = {
  strategist: "Comando central",
  creative: "Estúdio",
  analyst: "Qualidade",
  specialist: "Estúdio",
};

function appearanceFromPreset(presetId: string): AgentAppearance {
  const preset = APPEARANCE_PRESETS.find((item) => item.id === presetId);
  if (!preset) return defaultAppearanceFor("custom-preview");
  return {
    presetId: preset.id,
    spriteVersion: SPRITE_VERSION,
    ...preset.appearance,
    name: preset.name,
  };
}

function AgentCreatorPage() {
  const { data, saveAgentDefinition } = useStore();
  const navigate = useNavigate();
  const profiles = useMemo(() => configuredAgents(data.agentDefinitions), [data.agentDefinitions]);
  const [step, setStep] = useState<Step>(1);
  const [presetId, setPresetId] = useState(APPEARANCE_PRESETS[0]?.id || "strategist");
  const [appearance, setAppearance] = useState<AgentAppearance>(() =>
    appearanceFromPreset(APPEARANCE_PRESETS[0]?.id || "strategist"),
  );
  const [pose, setPose] = useState<AgentAvatarPose>("idle");
  const [functionTemplateId, setFunctionTemplateId] = useState("prospecting-lead");
  const functionTemplate =
    AGENT_BY_ID.get(functionTemplateId) || AGENT_BY_ID.get("prospecting-lead") || AGENT_CATALOG[0]!;
  const [name, setName] = useState("");
  const [role, setRole] = useState(functionTemplate.role);
  const [level, setLevel] = useState<AgentLevel>(functionTemplate.level);
  const [reportsTo, setReportsTo] = useState<string | null>(functionTemplate.reportsTo);
  const [room, setRoom] = useState<AgentRoom>(
    functionTemplate.room || AGENT_ROOM_BY_ID[functionTemplate.id] || "command",
  );
  const [specialty, setSpecialty] = useState(functionTemplate.specialty);
  const [promptSystem, setPromptSystem] = useState(functionTemplate.prompt.system);
  const [communicationStyle, setCommunicationStyle] = useState<AgentCommunicationStyle>(
    DEFAULT_COMMUNICATION_STYLE,
  );
  const [allowedTools, setAllowedTools] = useState<AgentToolId[]>(functionTemplate.allowedTools);
  const [limits, setLimits] = useState({ ...functionTemplate.limits });
  const [appearanceName, setAppearanceName] = useState(appearance.name || "Minha aparência");
  const [favorites, setFavorites] = useState<SavedAppearance[]>([]);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(SAVED_APPEARANCE_KEY);
      const parsed: unknown = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed)) {
        setFavorites(
          parsed
            .filter(
              (item): item is SavedAppearance =>
                Boolean(item) &&
                typeof item === "object" &&
                typeof (item as SavedAppearance).id === "string" &&
                typeof (item as SavedAppearance).name === "string" &&
                Boolean((item as SavedAppearance).appearance),
            )
            .slice(0, 8),
        );
      }
    } catch {
      setFavorites([]);
    }
  }, []);

  const saveFavorite = () => {
    const favorite: SavedAppearance = {
      id: crypto.randomUUID(),
      name: appearanceName.trim() || "Visual sem nome",
      appearance: { ...appearance, name: appearanceName.trim() || "Minha aparência" },
    };
    const next = [...favorites, favorite].slice(-8);
    setFavorites(next);
    try {
      window.localStorage.setItem(SAVED_APPEARANCE_KEY, JSON.stringify(next));
      toast.success("Visual salvo nos favoritos deste aparelho.");
    } catch {
      toast.error("Não foi possível salvar o visual neste aparelho.");
    }
  };

  const previewAgent: Pick<AgentDefinition, "id" | "appearance"> = {
    id: "custom-preview",
    appearance: { ...appearance, name: appearanceName },
  };
  const canContinueFunction = name.trim().length >= 2 && promptSystem.trim().length >= 20;

  const choosePreset = (preset: (typeof APPEARANCE_PRESETS)[number]) => {
    setPresetId(preset.id);
    setAppearance(appearanceFromPreset(preset.id));
    setAppearanceName(preset.name);
  };

  const applyFunctionTemplate = (templateId: string) => {
    const template = AGENT_BY_ID.get(templateId);
    if (!template) return;
    setFunctionTemplateId(templateId);
    setRole(template.role);
    setLevel(template.level);
    setReportsTo(template.reportsTo);
    setRoom(template.room || AGENT_ROOM_BY_ID[template.id] || "command");
    setSpecialty(template.specialty);
    setPromptSystem(template.prompt.system);
    setAllowedTools(template.allowedTools);
    setLimits({ ...template.limits });
  };

  const updateAppearance = (patch: Partial<AgentAppearance>) => {
    setAppearance((current) => ({ ...current, ...patch }));
  };

  const resetAppearance = () => {
    setAppearance(appearanceFromPreset(presetId));
    setAppearanceName(
      APPEARANCE_PRESETS.find((preset) => preset.id === presetId)?.name || "Minha aparência",
    );
  };

  const goNext = () => {
    if (step === 3 && !canContinueFunction) {
      toast.error("Informe um nome e instruções com pelo menos 20 caracteres.");
      return;
    }
    setStep((current) => Math.min(4, current + 1) as Step);
  };

  const saveDraft = () => {
    if (!canContinueFunction) {
      setStep(3);
      toast.error("Complete o nome e as instruções antes de salvar.");
      return;
    }
    const id = `custom-${crypto.randomUUID()}`;
    const now = new Date().toISOString();
    const finalPrompt = `${promptSystem.trim()}\n\n## Estilo de comunicação configurado\n${communicationInstruction(communicationStyle)}`;
    const draft: AgentDefinition = {
      ...functionTemplate,
      id,
      templateId: functionTemplate.id,
      active: false,
      status: "draft",
      revision: 1,
      updatedAt: now,
      updatedBy: "Proprietário",
      name: name.trim(),
      role: role.trim() || functionTemplate.role,
      level,
      reportsTo,
      room,
      specialty: specialty.trim() || functionTemplate.specialty,
      prompt: {
        id: `agent.${id}.system`,
        version: `custom.${now.slice(0, 10)}`,
        system: finalPrompt,
      },
      allowedTools,
      communicationStyle,
      appearance: { ...appearance, name: appearanceName.trim() || "Minha aparência" },
      limits,
      changeLog: [],
    };
    saveAgentDefinition(draft);
    toast.success("Rascunho de agente criado. Ative somente depois de testar o fluxo.");
    void navigate({ to: "/agent-editor", search: { agent: id } });
  };

  return (
    <div className="nexus-team-page">
      <header className="nexus-team-header">
        <div>
          <p className="nexus-office-eyebrow">
            <span className="nexus-status-dot live" /> NEXUS / AGENTES / CRIAR AGENTE
          </p>
          <h1>Dê vida ao seu próximo agente.</h1>
          <p>
            Personalize a aparência, defina a identidade e prepare um agente único para sua equipe.
            Aparência e função são modelos editáveis; nenhum perfil novo executa tarefas antes de
            handler e testes estarem ligados.
          </p>
        </div>
        <div className="nexus-team-header-actions">
          <Pill tone="warning">Rascunho ao salvar</Pill>
        </div>
      </header>

      <nav className="agent-creator-steps" aria-label="Etapas do criador de agentes">
        {STEP_LABELS.map((label, index) => {
          const value = (index + 1) as Step;
          return (
            <button
              key={label}
              type="button"
              onClick={() => setStep(value)}
              className={cn(
                "agent-creator-step",
                step === value && "is-active",
                step > value && "is-done",
              )}
              aria-current={step === value ? "step" : undefined}
            >
              <span>{step > value ? <Check className="size-3.5" /> : value}</span>
              {label}
              {index < STEP_LABELS.length - 1 ? (
                <span className="agent-creator-step-line" aria-hidden="true" />
              ) : null}
            </button>
          );
        })}
      </nav>

      {step === 1 ? (
        <section className="agent-creator-layout">
          <div className="agent-creator-panel">
            <div className="agent-creator-panel-head">
              <div>
                <p>MODELO VISUAL</p>
                <h2>Escolha um modelo de aparência</h2>
              </div>
              <Palette className="size-4 text-muted-foreground" />
            </div>
            <p className="agent-creator-help">
              Comece por um visual base original. Você poderá personalizar todos os detalhes na
              próxima etapa. O visual não define permissões.
            </p>
            <div className="agent-creator-models">
              {APPEARANCE_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => choosePreset(preset)}
                  className={cn("agent-creator-model", presetId === preset.id && "is-selected")}
                  aria-pressed={presetId === preset.id}
                >
                  <span className="agent-creator-model-art">
                    <AgentAvatar
                      agent={{ id: preset.id, appearance: appearanceFromPreset(preset.id) }}
                      size={116}
                      decorative
                    />
                  </span>
                  <span className="agent-creator-model-copy">
                    <strong>{preset.name}</strong>
                    <small>{preset.description}</small>
                    <span>{preset.traits.join(" · ")}</span>
                    <span>Sala sugerida: {MODEL_ROOM_EXAMPLE[preset.id] || "Comando central"}</span>
                  </span>
                  {presetId === preset.id ? <Check className="agent-creator-check size-4" /> : null}
                </button>
              ))}
            </div>
          </div>
          <aside className="agent-creator-side">
            <div className="agent-creator-side-head">
              <Sparkles className="size-4 text-accent" />
              <div>
                <p>PRÉVIA</p>
                <h2>Seu agente no escritório</h2>
              </div>
            </div>
            <div className="agent-creator-preview">
              <AgentAvatar agent={previewAgent} size={170} decorative />
            </div>
            <p className="agent-creator-help">
              O modelo visual é uma base editável. A sala e a função vêm de dados reais da equipe.
            </p>
            <Button
              type="button"
              onClick={() => setStep(2)}
              className="nexus-office-primary w-full"
            >
              Personalizar aparência <ArrowRight className="size-4" />
            </Button>
          </aside>
        </section>
      ) : null}

      {step === 2 ? (
        <section className="agent-creator-appearance">
          <div className="agent-creator-preview-column">
            <div className="agent-creator-panel">
              <div className="agent-creator-panel-head">
                <div>
                  <p>APARÊNCIA</p>
                  <h2>{appearance.name || "Sua aparência"}</h2>
                </div>
                <Button type="button" size="sm" variant="outline" onClick={resetAppearance}>
                  <RotateCcw className="mr-1.5 size-3.5" /> Redefinir
                </Button>
              </div>
              <div className="agent-creator-preview">
                <span className="agent-creator-room-label">{AGENT_ROOM_LABELS[room]}</span>
                <AgentAvatar agent={previewAgent} size={210} pose={pose} />
              </div>
              <div className="agent-creator-views">
                {(["front", "side", "back"] as const).map((view) => (
                  <div key={view} className="agent-creator-view">
                    <AgentAvatar agent={previewAgent} size={92} view={view} decorative />
                    <small>
                      {view === "front" ? "Frente" : view === "side" ? "Lado" : "Costas"}
                    </small>
                  </div>
                ))}
              </div>
              <div className="agent-creator-pose-row">
                <span>Prévia de estado:</span>
                {POSE_OPTIONS.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setPose(option.id)}
                    className={cn("agent-creator-option", pose === option.id && "is-selected")}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <aside className="agent-creator-panel agent-creator-controls">
            <div className="agent-creator-panel-head">
              <div>
                <p>PERSONALIZAÇÃO</p>
                <h2>Ajuste cada detalhe</h2>
              </div>
              <Palette className="size-4 text-muted-foreground" />
            </div>
            <div className="agent-creator-field">
              <Label htmlFor="appearance-source">Partir da aparência de</Label>
              <select
                id="appearance-source"
                className="agent-creator-select"
                value=""
                onChange={(event) => {
                  const source = profiles.find((profile) => profile.id === event.target.value);
                  if (!source?.appearance) return;
                  setAppearance(source.appearance);
                  setAppearanceName(source.appearance.name || `${source.name} (aparência)`);
                }}
              >
                <option value="">Escolher um agente existente</option>
                {profiles
                  .filter((profile) => Boolean(profile.appearance))
                  .map((profile) => (
                    <option key={profile.id} value={profile.id}>
                      {profile.name} · {profile.role}
                    </option>
                  ))}
              </select>
              <small>
                Copia apenas o visual. Cargo, permissões e ferramentas não são copiados.
              </small>
            </div>
            <div className="agent-creator-field">
              <Label htmlFor="appearance-name">Nome da aparência</Label>
              <Input
                id="appearance-name"
                value={appearanceName}
                onChange={(event) => setAppearanceName(event.target.value)}
                maxLength={60}
              />
            </div>
            <div className="agent-creator-field">
              <div className="flex items-center justify-between gap-2">
                <Label>Visuais favoritos</Label>
                <Button type="button" size="sm" variant="outline" onClick={saveFavorite}>
                  <Star className="mr-1.5 size-3.5" /> Salvar favorito
                </Button>
              </div>
              {favorites.length === 0 ? (
                <small>Nenhum favorito neste aparelho.</small>
              ) : (
                <div className="agent-creator-options">
                  {favorites.map((favorite) => (
                    <button
                      key={favorite.id}
                      type="button"
                      className="agent-creator-option"
                      onClick={() => {
                        setAppearance(favorite.appearance);
                        setAppearanceName(favorite.name);
                      }}
                    >
                      {favorite.name}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="agent-creator-field">
              <Label>Tom de pele</Label>
              <div className="agent-creator-swatches">
                {SKIN_TONES.map((tone) => (
                  <button
                    key={tone}
                    type="button"
                    aria-label={`Tom de pele ${tone}`}
                    onClick={() => updateAppearance({ skinTone: tone })}
                    className={cn(
                      "agent-creator-swatch",
                      appearance.skinTone === tone && "is-selected",
                    )}
                    style={{ background: tone }}
                  />
                ))}
              </div>
            </div>
            <div className="agent-creator-field">
              <Label>Cabelo</Label>
              <div className="agent-creator-options">
                {HAIR_STYLES.map((style) => (
                  <button
                    key={style}
                    type="button"
                    onClick={() => updateAppearance({ hairStyle: style })}
                    className={cn(
                      "agent-creator-option",
                      appearance.hairStyle === style && "is-selected",
                    )}
                  >
                    {style === "short"
                      ? "Curto"
                      : style === "bun"
                        ? "Coque"
                        : style === "curly"
                          ? "Cacheado"
                          : style === "long"
                            ? "Longo"
                            : "Raspado"}
                  </button>
                ))}
              </div>
            </div>
            <div className="agent-creator-field">
              <Label>Cor do cabelo</Label>
              <div className="agent-creator-swatches">
                {HAIR_COLORS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    aria-label={`Cor de cabelo ${color}`}
                    onClick={() => updateAppearance({ hairColor: color })}
                    className={cn(
                      "agent-creator-swatch",
                      appearance.hairColor === color && "is-selected",
                    )}
                    style={{ background: color }}
                  />
                ))}
              </div>
            </div>
            <div className="agent-creator-field">
              <Label>Rosto</Label>
              <div className="agent-creator-options">
                {FACE_SHAPES.map((face) => (
                  <button
                    key={face}
                    type="button"
                    onClick={() => updateAppearance({ face })}
                    className={cn(
                      "agent-creator-option",
                      appearance.face === face && "is-selected",
                    )}
                  >
                    {face === "soft" ? "Suave" : face === "round" ? "Redondo" : "Marcado"}
                  </button>
                ))}
              </div>
            </div>
            <div className="agent-creator-field">
              <Label>Roupa</Label>
              <div className="agent-creator-options">
                {OUTFITS.map((outfit) => (
                  <button
                    key={outfit}
                    type="button"
                    onClick={() => updateAppearance({ outfit })}
                    className={cn(
                      "agent-creator-option",
                      appearance.outfit === outfit && "is-selected",
                    )}
                  >
                    {outfit === "blazer"
                      ? "Blazer"
                      : outfit === "shirt"
                        ? "Camisa"
                        : outfit === "hoodie"
                          ? "Moletom"
                          : "Jaqueta"}
                  </button>
                ))}
              </div>
            </div>
            <div className="agent-creator-field">
              <Label>Cor da roupa</Label>
              <div className="agent-creator-swatches">
                {OUTFIT_COLORS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    aria-label={`Cor de roupa ${color}`}
                    onClick={() => updateAppearance({ outfitColor: color })}
                    className={cn(
                      "agent-creator-swatch",
                      appearance.outfitColor === color && "is-selected",
                    )}
                    style={{ background: color }}
                  />
                ))}
              </div>
            </div>
            <div className="agent-creator-field">
              <Label>Acessório</Label>
              <div className="agent-creator-options">
                {ACCESSORIES.map((accessory) => (
                  <button
                    key={accessory}
                    type="button"
                    onClick={() => updateAppearance({ accessory })}
                    className={cn(
                      "agent-creator-option",
                      appearance.accessory === accessory && "is-selected",
                    )}
                  >
                    {accessory === "none"
                      ? "Nenhum"
                      : accessory === "glasses"
                        ? "Óculos"
                        : accessory === "headphones"
                          ? "Fones"
                          : accessory === "cap"
                            ? "Boné"
                            : "Crachá"}
                  </button>
                ))}
              </div>
            </div>
            <div className="agent-creator-actions">
              <Button type="button" variant="outline" onClick={() => setStep(1)}>
                <ArrowLeft className="mr-1.5 size-4" /> Voltar
              </Button>
              <Button type="button" className="nexus-office-primary" onClick={() => setStep(3)}>
                Continuar para função <ArrowRight className="size-4" />
              </Button>
            </div>
          </aside>
        </section>
      ) : null}

      {step === 3 ? (
        <section className="agent-creator-layout">
          <div className="agent-creator-panel">
            <div className="agent-creator-panel-head">
              <div>
                <p>FUNÇÃO E COMPORTAMENTO</p>
                <h2>Defina o papel na equipe</h2>
              </div>
              <ChevronRight className="size-4 text-muted-foreground" />
            </div>
            <p className="agent-creator-help">
              O modelo de função é separado do visual. Ele define cargo, ferramentas e limites; a
              aparência continua sendo sua escolha.
            </p>
            <div className="agent-creator-fields">
              <div className="agent-creator-field">
                <Label htmlFor="creator-template">Modelo de função</Label>
                <select
                  id="creator-template"
                  value={functionTemplateId}
                  onChange={(event) => applyFunctionTemplate(event.target.value)}
                  className="agent-creator-select"
                >
                  {AGENT_CATALOG.map((template) => (
                    <option key={template.id} value={template.id}>
                      {template.name} · {template.role}
                    </option>
                  ))}
                </select>
                <small>
                  Base: {functionTemplate.name}. As ferramentas permitidas vêm deste cargo e só
                  podem ser reduzidas.
                </small>
              </div>
              <div className="agent-creator-field">
                <Label htmlFor="creator-name">Nome do agente</Label>
                <Input
                  id="creator-name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Ex.: Ana Ribeiro"
                  maxLength={80}
                />
              </div>
              <div className="agent-creator-field">
                <Label htmlFor="creator-role">Cargo</Label>
                <Input
                  id="creator-role"
                  value={role}
                  onChange={(event) => setRole(event.target.value)}
                  maxLength={120}
                />
              </div>
              <div className="agent-creator-field">
                <Label htmlFor="creator-level">Nível</Label>
                <select
                  id="creator-level"
                  value={level}
                  onChange={(event) => setLevel(event.target.value as AgentLevel)}
                  className="agent-creator-select"
                >
                  <option value="coordinator">Coordenação</option>
                  <option value="leader">Liderança</option>
                  <option value="specialist">Especialista</option>
                </select>
              </div>
              <div className="agent-creator-field">
                <Label htmlFor="creator-manager">Responde a</Label>
                <select
                  id="creator-manager"
                  value={reportsTo || ""}
                  onChange={(event) => setReportsTo(event.target.value || null)}
                  className="agent-creator-select"
                >
                  <option value="">Proprietário</option>
                  {profiles
                    .filter((profile) => profile.level !== "specialist")
                    .map((profile) => (
                      <option key={profile.id} value={profile.id}>
                        {profile.name} · {profile.role}
                      </option>
                    ))}
                </select>
              </div>
              <div className="agent-creator-field">
                <Label htmlFor="creator-room">Sala</Label>
                <select
                  id="creator-room"
                  value={room}
                  onChange={(event) => setRoom(event.target.value as AgentRoom)}
                  className="agent-creator-select"
                >
                  {Object.entries(AGENT_ROOM_LABELS).map(([roomId, label]) => (
                    <option key={roomId} value={roomId}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="agent-creator-field agent-creator-field-wide">
                <Label htmlFor="creator-specialty">Especialidade</Label>
                <Input
                  id="creator-specialty"
                  value={specialty}
                  onChange={(event) => setSpecialty(event.target.value)}
                  maxLength={180}
                />
              </div>
            </div>

            <div className="agent-creator-panel-head agent-creator-subhead">
              <div>
                <p>ESTILO DE COMUNICAÇÃO</p>
                <h2>Como o agente se comunica</h2>
              </div>
            </div>
            <div className="agent-creator-fields">
              {(["formality", "concision", "initiative", "tone"] as const).map((field) => (
                <div key={field} className="agent-creator-field">
                  <Label htmlFor={`creator-${field}`}>
                    {field === "formality"
                      ? "Formalidade"
                      : field === "concision"
                        ? "Concisão"
                        : field === "initiative"
                          ? "Iniciativa"
                          : "Tom"}
                  </Label>
                  <select
                    id={`creator-${field}`}
                    value={communicationStyle[field]}
                    onChange={(event) =>
                      setCommunicationStyle((current) => ({
                        ...current,
                        [field]: event.target.value,
                      }))
                    }
                    className="agent-creator-select"
                  >
                    {Object.entries(COMMUNICATION_LABELS[field]).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
            <div className="agent-creator-field">
              <Label>Prévia de estilo</Label>
              <p className="rounded-xl border border-border bg-background/60 p-3 text-[10px] leading-5 text-muted-foreground">
                {communicationInstruction(communicationStyle)}
              </p>
            </div>
            <div className="agent-creator-field">
              <Label htmlFor="creator-prompt">Instruções versionadas</Label>
              <Textarea
                id="creator-prompt"
                value={promptSystem}
                onChange={(event) => setPromptSystem(event.target.value)}
                className="min-h-44 font-mono text-xs"
                maxLength={10000}
              />
              <small>
                As escolhas de comunicação serão anexadas a estas instruções como um bloco
                versionado e inspecionável.
              </small>
            </div>
            <div className="agent-creator-field">
              <Label>Ferramentas permitidas</Label>
              <div className="agent-creator-tools">
                {functionTemplate.allowedTools.map((toolId) => (
                  <label key={toolId} className="agent-creator-tool">
                    <input
                      type="checkbox"
                      checked={allowedTools.includes(toolId)}
                      onChange={(event) =>
                        setAllowedTools((current) =>
                          event.target.checked
                            ? [...current, toolId]
                            : current.filter((id) => id !== toolId),
                        )
                      }
                    />
                    <span>
                      <strong>{AGENT_TOOLS[toolId].label}</strong>
                      <small>{AGENT_TOOLS[toolId].description}</small>
                    </span>
                  </label>
                ))}
              </div>
            </div>
            <div className="agent-creator-limits">
              <div className="agent-creator-field">
                <Label htmlFor="creator-timeout">Tempo (s)</Label>
                <Input
                  id="creator-timeout"
                  type="number"
                  min={5}
                  max={900}
                  value={Math.round(limits.timeoutMs / 1000)}
                  onChange={(event) =>
                    setLimits((current) => ({
                      ...current,
                      timeoutMs: Number(event.target.value) * 1000,
                    }))
                  }
                />
              </div>
              <div className="agent-creator-field">
                <Label htmlFor="creator-attempts">Tentativas</Label>
                <Input
                  id="creator-attempts"
                  type="number"
                  min={1}
                  max={5}
                  value={limits.maxAttempts}
                  onChange={(event) =>
                    setLimits((current) => ({
                      ...current,
                      maxAttempts: Number(event.target.value),
                    }))
                  }
                />
              </div>
              <div className="agent-creator-field">
                <Label htmlFor="creator-cost">Custo máximo (R$)</Label>
                <Input
                  id="creator-cost"
                  type="number"
                  min={0}
                  step="0.01"
                  value={limits.maxCostBrl}
                  onChange={(event) =>
                    setLimits((current) => ({
                      ...current,
                      maxCostBrl: Number(event.target.value),
                    }))
                  }
                />
              </div>
            </div>
            <div className="agent-creator-actions">
              <Button type="button" variant="outline" onClick={() => setStep(2)}>
                <ArrowLeft className="mr-1.5 size-4" /> Voltar
              </Button>
              <Button type="button" className="nexus-office-primary" onClick={goNext}>
                Revisar agente <ArrowRight className="size-4" />
              </Button>
            </div>
          </div>
          <aside className="agent-creator-side">
            <div className="agent-creator-panel-head">
              <div>
                <p>PRÉVIA DO PERSONAGEM</p>
                <h2>{name || "Novo agente"}</h2>
              </div>
            </div>
            <div className="agent-creator-preview">
              <span className="agent-creator-room-label">{AGENT_ROOM_LABELS[room]}</span>
              <AgentAvatar agent={previewAgent} size={170} pose={pose} />
            </div>
            <div className="agent-creator-summary">
              <span>{role || functionTemplate.role}</span>
              <span>{AGENT_ROOM_LABELS[room]}</span>
              <span>{allowedTools.length} ferramenta(s)</span>
            </div>
            <p className="agent-creator-help">
              A prévia usa o mesmo vetor do escritório e da equipe. O perfil novo continuará como
              rascunho até ser ligado a um handler testado.
            </p>
          </aside>
        </section>
      ) : null}

      {step === 4 ? (
        <section className="agent-creator-layout">
          <div className="agent-creator-panel agent-creator-review">
            <div className="agent-creator-panel-head">
              <div>
                <p>REVISÃO</p>
                <h2>Confira antes de salvar o rascunho</h2>
              </div>
              <Pill tone="warning">Rascunho</Pill>
            </div>
            <div className="agent-creator-review-card">
              <div className="agent-creator-preview">
                <AgentAvatar agent={previewAgent} size={180} pose="idle" />
              </div>
              <div className="agent-creator-review-copy">
                <p className="agent-creator-overline">NOVO AGENTE</p>
                <h2>{name || "Sem nome"}</h2>
                <p>
                  {role || functionTemplate.role} · {AGENT_ROOM_LABELS[room]}
                </p>
                <div className="agent-creator-summary">
                  <span>
                    {level === "coordinator"
                      ? "Coordenação"
                      : level === "leader"
                        ? "Liderança"
                        : "Especialista"}
                  </span>
                  <span>
                    Superior:{" "}
                    {reportsTo
                      ? profiles.find((profile) => profile.id === reportsTo)?.name || reportsTo
                      : "Proprietário"}
                  </span>
                  <span>{allowedTools.length} ferramenta(s)</span>
                </div>
                <div className="agent-creator-review-block">
                  <p>Comportamento</p>
                  <span>
                    {COMMUNICATION_LABELS.formality[communicationStyle.formality]} ·{" "}
                    {COMMUNICATION_LABELS.concision[communicationStyle.concision]} ·{" "}
                    {COMMUNICATION_LABELS.initiative[communicationStyle.initiative]} ·{" "}
                    {COMMUNICATION_LABELS.tone[communicationStyle.tone]}
                  </span>
                </div>
                <div className="agent-creator-review-block">
                  <p>Ferramentas</p>
                  <div className="agent-creator-tools review">
                    {allowedTools.map((toolId) => (
                      <span key={toolId}>{AGENT_TOOLS[toolId].label}</span>
                    ))}
                  </div>
                </div>
                <p className="agent-creator-note">
                  Este perfil será salvo como rascunho. Ele não recebe tarefas automáticas até o
                  cargo, handler, ferramentas e testes serem vinculados e validados.
                </p>
              </div>
            </div>
            <div className="agent-creator-actions">
              <Button type="button" variant="outline" onClick={() => setStep(3)}>
                <ArrowLeft className="mr-1.5 size-4" /> Voltar à função
              </Button>
              <Button
                type="button"
                className="nexus-office-primary"
                onClick={saveDraft}
                disabled={!canContinueFunction}
              >
                <Save className="mr-1.5 size-4" /> Salvar como rascunho
              </Button>
            </div>
          </div>
        </section>
      ) : null}
    </div>
  );
}
