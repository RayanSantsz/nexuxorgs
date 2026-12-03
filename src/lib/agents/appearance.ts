import type { AgentAppearance, AgentCommunicationStyle } from "./model";

export const SPRITE_VERSION = "nexus-v3.1";

export interface AppearancePreset {
  id: string;
  name: string;
  description: string;
  traits: string[];
  appearance: Omit<AgentAppearance, "presetId" | "spriteVersion" | "name">;
}

export const SKIN_TONES = ["#f4d3b3", "#e8b48e", "#c98b63", "#9a6547", "#71452f"];
export const HAIR_COLORS = ["#2b211b", "#5a3826", "#8a5a34", "#d5b079", "#2a2a33"];
export const OUTFIT_COLORS = ["#c49b70", "#b8c7d9", "#6f7d68", "#30343c", "#8e6d8a"];
export const HAIR_STYLES = ["short", "bun", "curly", "long", "buzz"];
export const FACE_SHAPES = ["soft", "round", "square"];
export const OUTFITS = ["blazer", "shirt", "hoodie", "jacket"];
export const ACCESSORIES = ["none", "glasses", "headphones", "cap", "badge"];

export const APPEARANCE_PRESETS: AppearancePreset[] = [
  {
    id: "strategist",
    name: "Estrategista",
    description: "Liderança, visão de negócio e coordenação de equipes.",
    traits: ["Postura de liderança", "Leitura executiva", "Coordenação"],
    appearance: {
      skinTone: "#f4d3b3",
      hairStyle: "bun",
      hairColor: "#8a5a34",
      face: "soft",
      outfit: "blazer",
      outfitColor: "#c49b70",
      accessory: "badge",
    },
  },
  {
    id: "creative",
    name: "Criativo",
    description: "Ideação, conceito e soluções originais.",
    traits: ["Pensamento visual", "Exploração", "Comunicação expressiva"],
    appearance: {
      skinTone: "#c98b63",
      hairStyle: "curly",
      hairColor: "#2b211b",
      face: "round",
      outfit: "hoodie",
      outfitColor: "#b8c7d9",
      accessory: "glasses",
    },
  },
  {
    id: "analyst",
    name: "Analista",
    description: "Dados, investigação e recomendações assertivas.",
    traits: ["Rigor analítico", "Clareza", "Evidência antes da conclusão"],
    appearance: {
      skinTone: "#e8b48e",
      hairStyle: "short",
      hairColor: "#2b211b",
      face: "square",
      outfit: "shirt",
      outfitColor: "#b8c7d9",
      accessory: "headphones",
    },
  },
  {
    id: "specialist",
    name: "Especialista",
    description: "Execução técnica, precisão e entrega de alta qualidade.",
    traits: ["Foco técnico", "Precisão", "Revisão independente"],
    appearance: {
      skinTone: "#9a6547",
      hairStyle: "long",
      hairColor: "#2a2a33",
      face: "soft",
      outfit: "jacket",
      outfitColor: "#6f7d68",
      accessory: "cap",
    },
  },
];

export const DEFAULT_COMMUNICATION_STYLE: AgentCommunicationStyle = {
  formality: "balanced",
  concision: "balanced",
  initiative: "consultive",
  tone: "technical",
};

export const COMMUNICATION_LABELS = {
  formality: { formal: "Formal", balanced: "Equilibrado", close: "Próximo" },
  concision: { short: "Curta", balanced: "Equilibrada", detailed: "Detalhada" },
  initiative: { consultive: "Consultiva", proactive: "Proativa" },
  tone: {
    technical: "Técnico",
    commercial: "Comercial",
    creative: "Criativo",
    cordial: "Cordial",
  },
} as const;

function hash(value: string): number {
  let result = 0;
  for (let index = 0; index < value.length; index += 1) {
    result = (result * 31 + value.charCodeAt(index)) >>> 0;
  }
  return result;
}

export function defaultAppearanceFor(agentId: string): AgentAppearance {
  const preferred: Record<string, string> = {
    coordinator: "strategist",
    "prospecting-lead": "strategist",
    "prospecting-researcher": "analyst",
    "relationship-agent": "creative",
    "product-lead": "strategist",
    "solutions-analyst": "analyst",
    "senior-designer": "creative",
    "tech-lead": "strategist",
    "software-architect": "analyst",
    developer: "analyst",
    "automation-specialist": "specialist",
    "quality-lead": "strategist",
    "security-analyst": "specialist",
    "delivery-tester": "specialist",
  };
  const preset =
    APPEARANCE_PRESETS.find((item) => item.id === preferred[agentId]) ||
    APPEARANCE_PRESETS[hash(agentId) % APPEARANCE_PRESETS.length]!;
  const variation = hash(agentId) % 3;
  return {
    presetId: preset.id,
    spriteVersion: SPRITE_VERSION,
    ...preset.appearance,
    skinTone: SKIN_TONES[(hash(agentId) + variation) % SKIN_TONES.length]!,
    outfitColor: OUTFIT_COLORS[(hash(agentId) + 1) % OUTFIT_COLORS.length]!,
    name: preset.name,
  };
}

export function normalizeAppearance(
  value: unknown,
  fallback: AgentAppearance = defaultAppearanceFor("agent"),
): AgentAppearance {
  const raw = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const stringValue = (key: string, list: string[], fallbackValue: string) => {
    const current = typeof raw[key] === "string" ? String(raw[key]) : "";
    return list.includes(current) ? current : fallbackValue;
  };
  return {
    presetId:
      typeof raw["presetId"] === "string" && raw["presetId"].trim()
        ? raw["presetId"].trim().slice(0, 40)
        : fallback.presetId,
    spriteVersion:
      typeof raw["spriteVersion"] === "string" && raw["spriteVersion"].trim()
        ? raw["spriteVersion"].trim().slice(0, 40)
        : fallback.spriteVersion,
    skinTone: stringValue("skinTone", SKIN_TONES, fallback.skinTone),
    hairStyle: stringValue("hairStyle", HAIR_STYLES, fallback.hairStyle),
    hairColor: stringValue("hairColor", HAIR_COLORS, fallback.hairColor),
    face: stringValue("face", FACE_SHAPES, fallback.face),
    outfit: stringValue("outfit", OUTFITS, fallback.outfit),
    outfitColor: stringValue("outfitColor", OUTFIT_COLORS, fallback.outfitColor),
    accessory: stringValue("accessory", ACCESSORIES, fallback.accessory),
    name:
      typeof raw["name"] === "string" && raw["name"].trim()
        ? raw["name"].trim().slice(0, 60)
        : fallback.name,
  };
}

export function normalizeCommunicationStyle(
  value: unknown,
  fallback: AgentCommunicationStyle = DEFAULT_COMMUNICATION_STYLE,
): AgentCommunicationStyle {
  const raw = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  return {
    formality:
      raw["formality"] === "formal" || raw["formality"] === "close"
        ? raw["formality"]
        : raw["formality"] === "balanced"
          ? "balanced"
          : fallback.formality,
    concision:
      raw["concision"] === "short" || raw["concision"] === "detailed"
        ? raw["concision"]
        : raw["concision"] === "balanced"
          ? "balanced"
          : fallback.concision,
    initiative:
      raw["initiative"] === "proactive"
        ? "proactive"
        : raw["initiative"] === "consultive"
          ? "consultive"
          : fallback.initiative,
    tone:
      raw["tone"] === "technical" ||
      raw["tone"] === "commercial" ||
      raw["tone"] === "creative" ||
      raw["tone"] === "cordial"
        ? raw["tone"]
        : fallback.tone,
  };
}

export function communicationInstruction(style: AgentCommunicationStyle): string {
  const formality = {
    formal: "Use tratamento formal e objetivo.",
    balanced: "Use tratamento profissional e direto.",
    close: "Use tratamento próximo, sem perder o profissionalismo.",
  }[style.formality];
  const concision = {
    short: "Responda de forma curta.",
    balanced: "Equilibre contexto e concisão.",
    detailed: "Detalhe o raciocínio quando isso ajudar a decisão.",
  }[style.concision];
  const initiative = {
    consultive: "Faça perguntas antes de propor mudanças sensíveis.",
    proactive: "Avance em tarefas internas seguras, mas peça aprovação antes de ações externas.",
  }[style.initiative];
  const tone = {
    technical: "Mantenha tom técnico e verificável.",
    commercial: "Mantenha tom comercial honesto, sem prometer preço ou prazo.",
    creative: "Use linguagem criativa sem sacrificar clareza.",
    cordial: "Mantenha tom cordial e respeitoso.",
  }[style.tone];
  return `${formality} ${concision} ${initiative} ${tone}`;
}
