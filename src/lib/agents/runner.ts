import type { AppData } from "../types";
import type { GooglePlaceResult } from "../google-places";
import { placesErrorMessage, searchGooglePlaces } from "../google-places";
import { sendWhatsAppMessage, whatsappErrorMessage } from "./integrations";
import { importPlacesIntoData } from "../prospects";
import {
  claimAgentTask,
  completeAgentTask,
  getAgentPolicy,
  getCurrentRun,
  isOfficeAuthorized,
  nextEligibleTask,
  promoteReadyTasksForRun,
  settleIdleAgents,
} from "./engine";
import { executableAgent } from "./definitions";
import { executeAgentTask } from "./handlers";
import type {
  AgentActor,
  AgentExecutionContext,
  AgentTaskOutcome,
  AgentToolOutcome,
  AgentToolRuntime,
} from "./model";

export interface AgentRunnerContext {
  getData: () => AppData;
  getActor: () => AgentActor;
  getAccessToken: () => string | undefined;
  apply: (updater: (data: AppData) => AppData) => void;
  maxTasks?: number;
  now?: () => string;
}

function todayISO(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
    now.getDate(),
  ).padStart(2, "0")}`;
}

function uid(prefix: string): string {
  const random =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
  return `${prefix}:${random}`;
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number, code: string): Promise<T> {
  let timeout: ReturnType<typeof setTimeout> | undefined;
  const timer = new Promise<never>((_, reject) => {
    timeout = setTimeout(() => reject(new Error(code)), timeoutMs);
  });
  return Promise.race([promise, timer]).finally(() => {
    if (timeout) clearTimeout(timeout);
  });
}

function isGooglePlace(value: unknown): value is GooglePlaceResult {
  return (
    Boolean(value) &&
    typeof value === "object" &&
    typeof (value as { id?: unknown }).id === "string"
  );
}

function createToolRuntime(
  context: AgentRunnerContext,
  taskId: string,
  agentId: string,
): AgentToolRuntime {
  const call = async (
    toolId: Parameters<AgentToolRuntime["call"]>[0],
    input: Record<string, unknown>,
  ): Promise<AgentToolOutcome> => {
    const agent = executableAgent(context.getData().agentDefinitions, agentId);
    if (!agent || !agent.allowedTools.includes(toolId)) {
      return {
        status: "failed",
        summary: `Ferramenta ${toolId} não permitida para este cargo.`,
        code: "tool_not_allowed",
        retryable: false,
      };
    }

    const requiresOffice =
      toolId === "prospects.search" ||
      toolId === "whatsapp.send" ||
      toolId === "preview.inspect" ||
      toolId === "repo.inspect" ||
      toolId === "tests.run" ||
      toolId === "security.inspect" ||
      toolId === "automation.inspect" ||
      toolId === "design.review";
    if (requiresOffice && !isOfficeAuthorized(context.getData(), todayISO())) {
      return {
        status: "failed",
        summary: "O expediente não está autorizado. Nenhuma ação externa foi executada.",
        code: "office_not_authorized",
        retryable: true,
      };
    }

    switch (toolId) {
      case "prospects.search": {
        const accessToken = context.getAccessToken();
        if (!accessToken) {
          return {
            status: "failed",
            summary: "Sua sessão não está disponível para validar a pesquisa.",
            code: "unauthorized",
            retryable: true,
          };
        }
        try {
          const response = await searchGooglePlaces({
            data: {
              accessToken,
              query: String(input["query"] || ""),
              location: String(input["location"] || "") || undefined,
              radiusMeters: Number(input["radiusMeters"]) || 5_000,
              pageSize: Number(input["pageSize"]) || 10,
            },
          });
          return {
            status: "succeeded",
            summary: `${response.places.length} estabelecimento(s) retornado(s) pelo Google Places.`,
            data: {
              places: response.places,
              nextPageToken: response.nextPageToken,
              locationMatched: response.locationMatched,
              radiusApplied: response.radiusApplied,
              filteredOutCount: response.filteredOutCount,
            },
            costBrl: 0,
          };
        } catch (error) {
          const code = error instanceof Error ? error.message : "places_request_failed";
          if (code === "google_places_not_configured" || code === "google_places_not_authorized") {
            return {
              status: "not_configured",
              summary: placesErrorMessage(error),
              code,
            };
          }
          return {
            status: "failed",
            summary: placesErrorMessage(error),
            code,
            retryable: code !== "google_places_quota_exceeded" && code !== "unauthorized",
          };
        }
      }
      case "prospects.import": {
        const places = Array.isArray(input["places"]) ? input["places"].filter(isGooglePlace) : [];
        if (places.length === 0) {
          return {
            status: "failed",
            summary: "Nenhum resultado válido para importar.",
            code: "invalid_places",
            retryable: false,
          };
        }
        let summary = { imported: 0, skipped: 0 };
        context.apply((current) => {
          const result = importPlacesIntoData(current, places);
          summary = { imported: result.imported, skipped: result.skipped };
          if (result.imported === 0 && result.skipped === 0) return current;
          return {
            ...result.data,
            activity: [
              {
                id: uid("activity"),
                actor: "Pesquisador de Oportunidades",
                action: "importou estabelecimentos",
                target: `${result.imported} novos, ${result.skipped} já existentes`,
                createdAt: new Date().toISOString(),
                kind: "prospect" as const,
              },
              ...result.data.activity,
            ],
          };
        });
        return {
          status: "succeeded",
          summary: `${summary.imported} nova(s) oportunidade(s); ${summary.skipped} duplicada(s) evitada(s).`,
          data: summary,
          costBrl: 0,
        };
      }
      case "whatsapp.send": {
        const accessToken = context.getAccessToken();
        if (!accessToken) {
          return {
            status: "failed",
            summary: "Sua sessão não está disponível para validar o envio.",
            code: "unauthorized",
            retryable: true,
          };
        }
        try {
          const response = await sendWhatsAppMessage({
            data: {
              accessToken,
              to: String(input["to"] || ""),
              body: String(input["body"] || ""),
              idempotencyKey: String(input["idempotencyKey"] || ""),
              approvalId: String(input["approvalId"] || ""),
            },
          });
          return {
            status: "succeeded",
            summary: `Mensagem aceita pelo WhatsApp com identificador ${response.messageId}.`,
            data: response,
            costBrl: 0,
          };
        } catch (error) {
          const code = error instanceof Error ? error.message : "whatsapp_unavailable";
          if (code === "whatsapp_not_configured") {
            return { status: "not_configured", summary: whatsappErrorMessage(error), code };
          }
          return {
            status: "failed",
            summary: whatsappErrorMessage(error),
            code,
            retryable: false,
          };
        }
      }
      case "preview.inspect":
        return {
          status: "not_configured",
          summary:
            "Inspeção automatizada de preview não configurada. Nenhuma tela foi renderizada ou aprovada.",
          code: "preview_not_configured",
        };
      case "repo.inspect":
        return {
          status: "not_configured",
          summary: "Repositório isolado não configurado. Nenhum arquivo foi alterado.",
          code: "repository_not_configured",
        };
      case "tests.run":
        return {
          status: "not_configured",
          summary:
            "Runner de testes não configurado. Nenhum teste foi executado ou declarado aprovado.",
          code: "tests_not_configured",
        };
      case "security.inspect":
        return {
          status: "not_configured",
          summary:
            "Escopo de código/preview não configurado para revisão de segurança. Nenhuma liberação foi emitida.",
          code: "security_scope_not_configured",
        };
      case "automation.inspect":
        return {
          status: "not_configured",
          summary: "Ambiente de automação não configurado. Nenhum fluxo foi ativado.",
          code: "automation_not_configured",
        };
      default:
        return {
          status: "succeeded",
          summary: `Ferramenta interna ${toolId} registrada.`,
          data: {},
          costBrl: 0,
        };
    }
  };

  return { call };
}

async function executeWithTimeout(
  context: AgentRunnerContext,
  taskId: string,
  agentId: string,
  timeoutMs: number,
): Promise<AgentTaskOutcome> {
  const data = context.getData();
  const task = data.agentTasks.find((item) => item.id === taskId);
  const agent = executableAgent(data.agentDefinitions, agentId);
  if (!task || !agent) {
    return {
      status: "failed",
      result: {
        summary: "Tarefa ou agente não encontrado no momento da execução.",
        facts: [],
        hypotheses: [],
        suggestions: [],
      },
      evidence: [],
      toolCalls: [],
      error: "task_or_agent_missing",
      retryable: false,
    };
  }
  const executionContext: AgentExecutionContext = {
    data,
    task,
    agent,
    policy: getAgentPolicy(data),
    now: context.now ? context.now() : new Date().toISOString(),
    tools: createToolRuntime(context, taskId, agentId),
  };
  try {
    return await withTimeout(
      executeAgentTask(executionContext),
      Math.max(5_000, timeoutMs),
      "task_timeout",
    );
  } catch (error) {
    return {
      status: "failed",
      result: {
        summary: "A execução excedeu o tempo limite ou foi interrompida.",
        facts: [],
        hypotheses: [],
        suggestions: [
          {
            statement: "Revisar o erro e retomar a tarefa manualmente.",
            requiresApproval: false,
          },
        ],
      },
      evidence: [],
      toolCalls: [],
      error: error instanceof Error ? error.message : String(error),
      retryable: false,
    };
  }
}

let localRunning = false;
const deviceId = uid("device");

async function runQueue(context: AgentRunnerContext): Promise<void> {
  if (localRunning) return;
  localRunning = true;
  const maxTasks = Math.max(1, Math.min(20, context.maxTasks || 8));
  const now = () => (context.now ? context.now() : new Date().toISOString());
  try {
    for (let index = 0; index < maxTasks; index += 1) {
      let data = context.getData();
      const actor = context.getActor();
      if (!actor.userId) return;
      const day = todayISO();
      const run = getCurrentRun(data, day);
      if (!run || run.status !== "authorized") return;

      const promoted = promoteReadyTasksForRun(data, run.id, now());
      if (promoted.promoted.length > 0) {
        context.apply(() => promoted.data);
        data = promoted.data;
      }

      const task = nextEligibleTask(data, day);
      if (!task) {
        const settled = settleIdleAgents(data, day, now());
        if (settled.changed) context.apply(() => settled.data);
        return;
      }

      const claim = claimAgentTask(data, {
        day,
        taskId: task.id,
        deviceId,
        now: now(),
      });
      if (claim.error || !claim.task || !claim.execution) {
        // A stale or paused task must not be forced. The next pass re-evaluates.
        console.warn("Nexus agent runner: tarefa não reservada", claim.error);
        return;
      }
      context.apply(() => claim.data);

      const outcome = await executeWithTimeout(
        context,
        claim.task.id,
        claim.task.agentId,
        claim.task.timeoutMs,
      );
      const current = context.getData();
      const stillRunning = current.agentTasks.find(
        (item) => item.id === claim.task?.id && item.status === "in_progress",
      );
      if (!stillRunning) {
        console.warn("Nexus agent runner: tarefa mudou de estado durante a execução");
        return;
      }
      const completed = completeAgentTask(current, {
        taskId: claim.task.id,
        executionId: claim.execution.id,
        outcome,
        now: now(),
      });
      if (completed.error) {
        console.warn("Nexus agent runner: conclusão não aplicada", completed.error);
        return;
      }
      context.apply(() => completed.data);
    }
  } finally {
    localRunning = false;
  }
}

/**
 * Processes the durable queue. It is intentionally a no-op when the office is
 * paused or closed, and it never marks work done without an execution record.
 */
export function runAgentQueue(context: AgentRunnerContext): Promise<void> {
  const lockManager =
    typeof navigator !== "undefined" && "locks" in navigator ? navigator.locks : null;
  if (!lockManager) return runQueue(context);
  return lockManager
    .request("nexus-agent-runner", { ifAvailable: true }, async (lock) => {
      if (!lock) return;
      await runQueue(context);
    })
    .catch((error) => {
      console.warn("Nexus agent runner: lock indisponível", error);
    })
    .then(() => undefined);
}
