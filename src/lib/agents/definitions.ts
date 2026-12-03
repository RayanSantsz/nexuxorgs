import { AGENT_BY_ID, AGENT_CATALOG, AGENT_TOOLS, agentRoom } from "./catalog";
import {
  DEFAULT_COMMUNICATION_STYLE,
  defaultAppearanceFor,
  normalizeAppearance,
  normalizeCommunicationStyle,
} from "./appearance";
import type { AgentDefinition, AgentProfileChange, AgentToolId } from "./model";

const clean = (value: unknown, max: number) =>
  String(value || "")
    .trim()
    .slice(0, max);

/** Saved profiles can narrow a template's capabilities, never add permissions. */
export function normalizeAgentDefinitions(value: unknown): AgentDefinition[] {
  if (!Array.isArray(value)) return [];
  const profiles: AgentDefinition[] = [];
  const seen = new Set<string>();
  for (const raw of value.slice(0, 80)) {
    if (!raw || typeof raw !== "object") continue;
    const item = raw as Partial<AgentDefinition>;
    const id = clean(item.id, 80);
    if (!id || seen.has(id)) continue;
    const preset = AGENT_BY_ID.get(id);
    const templateId = preset ? id : clean(item.templateId, 80);
    const template = AGENT_BY_ID.get(templateId);
    if (!template || (!preset && !/^custom-[a-z0-9-]{8,70}$/.test(id))) continue;
    const tools = Array.isArray(item.allowedTools)
      ? item.allowedTools.filter(
          (tool): tool is AgentToolId =>
            typeof tool === "string" &&
            template.allowedTools.includes(tool as AgentToolId) &&
            Object.prototype.hasOwnProperty.call(AGENT_TOOLS, tool),
        )
      : template.allowedTools;
    const allowedTools = [...new Set(tools)];
    profiles.push({
      ...template,
      id,
      templateId: preset ? undefined : templateId,
      active: Boolean(preset),
      room: agentRoom(id, item.room),
      status: preset ? "active" : "draft",
      revision: Math.max(1, Number(item.revision) || template.revision || 1),
      updatedAt: item.updatedAt || template.updatedAt,
      updatedBy: clean(item.updatedBy, 80) || template.updatedBy,
      changeLog: Array.isArray(item.changeLog)
        ? item.changeLog
            .filter(
              (change): change is AgentProfileChange =>
                Boolean(change) &&
                typeof change === "object" &&
                typeof change.at === "string" &&
                typeof change.by === "string" &&
                typeof change.summary === "string",
            )
            .slice(0, 20)
        : template.changeLog || [],
      appearance: normalizeAppearance(
        item.appearance,
        template.appearance || defaultAppearanceFor(id),
      ),
      communicationStyle: normalizeCommunicationStyle(
        item.communicationStyle,
        template.communicationStyle || DEFAULT_COMMUNICATION_STYLE,
      ),
      name: clean(item.name, 80) || template.name,
      role: clean(item.role, 120) || template.role,
      specialty: clean(item.specialty, 180) || template.specialty,
      level:
        item.level === "coordinator" || item.level === "leader" || item.level === "specialist"
          ? item.level
          : template.level,
      reportsTo: clean(item.reportsTo, 80) || null,
      prompt: {
        id: preset ? template.prompt.id : `agent.${id}.system`,
        version: clean(item.prompt?.version, 40) || "custom.1",
        system: clean(item.prompt?.system, 10000) || template.prompt.system,
      },
      allowedTools,
      permissions: template.permissions.filter((permission) =>
        allowedTools.some((tool) => AGENT_TOOLS[tool].permission === permission),
      ),
      limits: {
        timeoutMs: Math.min(
          900000,
          Math.max(5000, Number(item.limits?.timeoutMs) || template.limits.timeoutMs),
        ),
        maxAttempts: Math.min(
          5,
          Math.max(1, Number(item.limits?.maxAttempts) || template.limits.maxAttempts),
        ),
        maxCostBrl: Math.min(
          100000,
          Math.max(
            0,
            Number.isFinite(Number(item.limits?.maxCostBrl))
              ? Number(item.limits?.maxCostBrl)
              : template.limits.maxCostBrl,
          ),
        ),
      },
      reviews: template.reviews,
    });
    seen.add(id);
  }
  return profiles;
}

export function configuredAgents(saved: AgentDefinition[]): AgentDefinition[] {
  const overrides = new Map(normalizeAgentDefinitions(saved).map((agent) => [agent.id, agent]));
  return [
    ...AGENT_CATALOG.map((agent) => overrides.get(agent.id) || agent),
    ...[...overrides.values()].filter((agent) => !AGENT_BY_ID.has(agent.id)),
  ];
}

export function executableAgent(saved: AgentDefinition[], id: string): AgentDefinition | undefined {
  if (!AGENT_BY_ID.has(id)) return undefined;
  return normalizeAgentDefinitions(saved).find((agent) => agent.id === id) || AGENT_BY_ID.get(id);
}
