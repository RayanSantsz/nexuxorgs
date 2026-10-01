import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ImageIcon, Upload } from "lucide-react";
import { toast } from "sonner";
import { useUI } from "../ui-context";
import { useStore } from "@/lib/store";
import { useGoogleCalendar } from "@/lib/google-calendar-context";
import type { Priority, TxType } from "@/lib/types";

export function CreateModals() {
  const { createKind, closeCreate } = useUI();
  const {
    data,
    addProject,
    addTask,
    addClient,
    addTransaction,
    addInstallments,
    addEvent,
    updateEvent,
    addShowcaseProject,
  } = useStore();
  const { isConnected, syncEventToGoogle, buildWebUrl } = useGoogleCalendar();

  const today = new Date().toISOString().slice(0, 10);
  const inTwoWeeks = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);

  // Form states
  const [projName, setProjName] = useState("");
  const [projClient, setProjClient] = useState("");
  const [projType, setProjType] = useState("Website");
  const [projBudget, setProjBudget] = useState("8500");
  const [projStartDate, setProjStartDate] = useState(today);
  const [projDueDate, setProjDueDate] = useState(inTwoWeeks);
  const [projPriority, setProjPriority] = useState<Priority>("high");
  const [projDesc, setProjDesc] = useState("");

  const [taskTitle, setTaskTitle] = useState("");
  const [taskProjId, setTaskProjId] = useState("");
  const [taskPriority, setTaskPriority] = useState<Priority>("medium");
  const [taskDueDate, setTaskDueDate] = useState(inTwoWeeks);
  const [taskDesc, setTaskDesc] = useState("");

  const [clientName, setClientName] = useState("");
  const [clientCompany, setClientCompany] = useState("");
  const [clientEmail, setClientEmail] = useState("");
  const [clientPhone, setClientPhone] = useState("");

  const [txDesc, setTxDesc] = useState("");
  const [txType, setTxType] = useState<TxType>("income");
  const [txAmount, setTxAmount] = useState("4500");
  const [txCategory, setTxCategory] = useState("Desenvolvimento");
  const [txClientId, setTxClientId] = useState("");
  const [txAccountId, setTxAccountId] = useState("");
  const [txCardId, setTxCardId] = useState("");
  const [txInstallmentCount, setTxInstallmentCount] = useState("1");
  const [txProjectId, setTxProjectId] = useState("");
  const [txDate, setTxDate] = useState(today);
  const [txStatus, setTxStatus] = useState<"paid" | "pending">("pending");

  const [evtTitle, setEvtTitle] = useState("");
  const [evtDate, setEvtDate] = useState(today);
  const [evtTime, setEvtTime] = useState("10:00");
  const [evtDuration, setEvtDuration] = useState("45");
  const [evtKind, setEvtKind] = useState<"meeting" | "review" | "delivery" | "focus">("meeting");
  const [evtClientId, setEvtClientId] = useState("");
  const [evtProjectId, setEvtProjectId] = useState("");

  const [shName, setShName] = useState("");
  const [shCategory, setShCategory] = useState("SaaS");
  const [shPrice, setShPrice] = useState("12000");
  const [shLiveUrl, setShLiveUrl] = useState("");
  const [shRepoUrl, setShRepoUrl] = useState("");
  const [shImageUrl, setShImageUrl] = useState("");
  const [shTech, setShTech] = useState("React, Tailwind CSS, Node.js");
  const [shDate, setShDate] = useState(today);
  const [shDesc, setShDesc] = useState("");

  // Default client & project selection when opened
  useEffect(() => {
    if (projClient && !data.clients.some((client) => client.id === projClient)) {
      setProjClient("");
    } else if (data.clients.length > 0 && !projClient && data.clients[0]) {
      setProjClient(data.clients[0].id);
    }
    if (data.projects.length > 0 && !taskProjId && data.projects[0]) {
      setTaskProjId(data.projects[0].id);
    } else if (taskProjId && !data.projects.some((project) => project.id === taskProjId)) {
      setTaskProjId("");
    }
    if (txClientId && !data.clients.some((client) => client.id === txClientId)) setTxClientId("");
    if (txProjectId && !data.projects.some((project) => project.id === txProjectId)) setTxProjectId("");
  }, [data.clients, data.projects, projClient, taskProjId, txClientId, txProjectId]);

  const handleCreateShowcase = (e: React.FormEvent) => {
    e.preventDefault();
    if (!shName.trim()) return;
    const techs = shTech
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);
    addShowcaseProject({
      name: shName.trim(),
      category: shCategory,
      price: Math.max(0, Number(shPrice) || 0),
      liveUrl: shLiveUrl.trim() || undefined,
      repoUrl: shRepoUrl.trim() || undefined,
      imageUrl: shImageUrl.trim() || undefined,
      technologies: techs.length > 0 ? techs : ["Full Stack"],
      completedAt: shDate,
      description: shDesc.trim(),
    });
    setShName("");
    setShLiveUrl("");
    setShRepoUrl("");
    setShImageUrl("");
    setShDesc("");
    closeCreate();
  };

  const handleCreateProject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!projName.trim()) return;
    addProject({
      name: projName.trim(),
      clientId: projClient || undefined,
      type: projType,
      status: "in_progress",
      budget: Number(projBudget) || 5000,
      startDate: projStartDate,
      dueDate: projDueDate,
      priority: projPriority,
      description: projDesc.trim(),
    });
    setProjName("");
    closeCreate();
  };

  const handleCreateTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    addTask({
      title: taskTitle.trim(),
      projectId: taskProjId || (data.projects[0]?.id ?? ""),
      priority: taskPriority,
      dueDate: taskDueDate,
      description: taskDesc.trim(),
    });
    setTaskTitle("");
    setTaskDesc("");
    closeCreate();
  };

  const handleCreateClient = (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientName.trim() || !clientCompany.trim()) return;
    addClient({
      name: clientName.trim(),
      company: clientCompany.trim(),
      email: clientEmail.trim(),
      phone: clientPhone.trim(),
    });
    setClientName("");
    setClientCompany("");
    setClientEmail("");
    setClientPhone("");
    closeCreate();
  };

  const handleCreateTransaction = (e: React.FormEvent) => {
    e.preventDefault();
    if (!txDesc.trim() || !txAmount) return;
    const transaction = {
      description: txDesc.trim(),
      type: txType,
      amount: Number(txAmount) || 0,
      category: txCategory,
      clientId: txClientId || undefined,
      projectId: txProjectId || undefined,
      accountId: txCardId ? undefined : txAccountId || undefined,
      cardId: txType === "expense" ? txCardId || undefined : undefined,
      categoryId: data.financeCategories.find((item) => item.name === txCategory)?.id,
      date: txDate,
      dueDate: txDate,
      status: txCardId && txType === "expense" ? "paid" : txStatus,
    };
    const installmentCount = Number(txInstallmentCount) || 1;
    if (installmentCount > 1) addInstallments(transaction, installmentCount);
    else addTransaction(transaction);
    setTxDesc("");
    setTxInstallmentCount("1");
    closeCreate();
  };

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!evtTitle.trim()) return;

    const newEvt = addEvent({
      title: evtTitle.trim(),
      date: evtDate,
      time: evtTime,
      durationMin: Number(evtDuration) || 30,
      kind: evtKind,
      clientId: evtClientId || undefined,
      projectId: evtProjectId || undefined,
    });

    setEvtTitle("");
    closeCreate();

    // Sincronização automática com Google Calendar se conectado
    if (isConnected) {
      const client = evtClientId ? data.clients.find((c) => c.id === evtClientId) : undefined;
      const project = evtProjectId ? data.projects.find((p) => p.id === evtProjectId) : undefined;

      try {
        const synced = await syncEventToGoogle(
          newEvt,
          client?.company || client?.name,
          project?.name,
        );

        if (synced?.googleEventId) {
          updateEvent(newEvt.id, {
            googleEventId: synced.googleEventId,
            googleHtmlLink: synced.googleHtmlLink,
          });

          toast.success("Evento adicionado e sincronizado com o Google Calendar!", {
            action: {
              label: "Ver no Google",
              onClick: () => window.open(synced.googleHtmlLink, "_blank", "noopener,noreferrer"),
            },
          });
        } else {
          toast.success("Evento adicionado à sua Agenda.");
        }
      } catch (err) {
        console.error("Erro na sincronização automática com Google Calendar:", err);
        toast.success("Evento adicionado à Agenda.");
      }
    } else {
      const client = evtClientId ? data.clients.find((c) => c.id === evtClientId) : undefined;
      const project = evtProjectId ? data.projects.find((p) => p.id === evtProjectId) : undefined;
      const googleWebUrl = buildWebUrl(newEvt, client?.company || client?.name, project?.name);

      toast.success("Evento adicionado à sua Agenda!", {
        action: {
          label: "Salvar no Google",
          onClick: () => window.open(googleWebUrl, "_blank", "noopener,noreferrer"),
        },
      });
    }
  };

  return (
    <>
      {/* 1. Modal Novo Projeto */}
      <Dialog open={createKind === "project"} onOpenChange={(open) => !open && closeCreate()}>
        <DialogContent className="max-w-lg rounded-3xl border border-border bg-card p-6 shadow-lift">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold tracking-tight">Novo Projeto</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateProject} className="space-y-4 pt-2">
            <div>
              <label className="text-xs font-semibold text-muted-foreground">Nome do Projeto</label>
              <input
                required
                type="text"
                value={projName}
                onChange={(e) => setProjName(e.target.value)}
                placeholder="ex: Redesign do Website v2"
                className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-muted-foreground">Cliente</label>
                <select
                  value={projClient}
                  onChange={(e) => setProjClient(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium text-foreground focus:outline-none"
                >
                  <option value="">Sem cliente</option>
                  {data.clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.company} ({c.name})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-muted-foreground">Tipo</label>
                <select
                  value={projType}
                  onChange={(e) => setProjType(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium text-foreground focus:outline-none"
                >
                  <option value="Website">Website</option>
                  <option value="API">API</option>
                  <option value="Aplicativo Web">Aplicativo Web</option>
                  <option value="Aplicativo Mobile">Aplicativo Mobile</option>
                  <option value="Design system">Design system</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-muted-foreground">
                  Orçamento (R$)
                </label>
                <input
                  required
                  type="number"
                  value={projBudget}
                  onChange={(e) => setProjBudget(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium text-foreground focus:outline-none"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-muted-foreground">Prioridade</label>
                <select
                  value={projPriority}
                  onChange={(e) => setProjPriority(e.target.value as Priority)}
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium text-foreground focus:outline-none"
                >
                  <option value="low">Baixa</option>
                  <option value="medium">Média</option>
                  <option value="high">Alta</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-muted-foreground">
                  Data de Início
                </label>
                <input
                  type="date"
                  value={projStartDate}
                  onChange={(e) => setProjStartDate(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium text-foreground focus:outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-muted-foreground">
                  Data de Entrega
                </label>
                <input
                  type="date"
                  value={projDueDate}
                  onChange={(e) => setProjDueDate(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium text-foreground focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-muted-foreground">
                Descrição (Opcional)
              </label>
              <textarea
                rows={2}
                value={projDesc}
                onChange={(e) => setProjDesc(e.target.value)}
                placeholder="Escopo, entregáveis, requisitos..."
                className="mt-1 w-full rounded-xl border border-border bg-background p-3 text-xs text-foreground focus:outline-none"
              />
            </div>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={closeCreate}
                className="rounded-xl text-xs"
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                className="rounded-xl bg-ink px-4 text-xs font-semibold text-ink-foreground"
              >
                Criar Projeto
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* 2. Modal Nova Tarefa */}
      <Dialog open={createKind === "task"} onOpenChange={(open) => !open && closeCreate()}>
        <DialogContent className="max-w-md rounded-3xl border border-border bg-card p-6 shadow-lift">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold tracking-tight">Nova Tarefa</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateTask} className="space-y-4 pt-2">
            <div>
              <label className="text-xs font-semibold text-muted-foreground">
                Título da Tarefa
              </label>
              <input
                required
                autoFocus
                type="text"
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                placeholder="ex: Criar rota de autenticação da API"
                className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium text-foreground focus:outline-none"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-muted-foreground">Projeto</label>
              <select
                value={taskProjId}
                onChange={(e) => setTaskProjId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium text-foreground focus:outline-none"
              >
                {data.projects.length === 0 && (
                  <option value="">(Nenhum projeto cadastrado)</option>
                )}
                {data.projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-muted-foreground">Prioridade</label>
                <select
                  value={taskPriority}
                  onChange={(e) => setTaskPriority(e.target.value as Priority)}
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium text-foreground focus:outline-none"
                >
                  <option value="low">Baixa</option>
                  <option value="medium">Média</option>
                  <option value="high">Alta</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-muted-foreground">
                  Data de Entrega
                </label>
                <input
                  type="date"
                  value={taskDueDate}
                  onChange={(e) => setTaskDueDate(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium text-foreground focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-muted-foreground">
                Descrição (Opcional)
              </label>
              <textarea
                rows={2}
                value={taskDesc}
                onChange={(e) => setTaskDesc(e.target.value)}
                placeholder="Detalhes, critérios de aceitação..."
                className="mt-1 w-full rounded-xl border border-border bg-background p-3 text-xs text-foreground focus:outline-none"
              />
            </div>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={closeCreate}
                className="rounded-xl text-xs"
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                className="rounded-xl bg-ink px-4 text-xs font-semibold text-ink-foreground"
              >
                Criar Tarefa
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* 3. Modal Novo Cliente */}
      <Dialog open={createKind === "client"} onOpenChange={(open) => !open && closeCreate()}>
        <DialogContent className="max-w-md rounded-3xl border border-border bg-card p-6 shadow-lift">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold tracking-tight">Novo Cliente</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateClient} className="space-y-4 pt-2">
            <div>
              <label className="text-xs font-semibold text-muted-foreground">Nome do Contato</label>
              <input
                required
                type="text"
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="ex: Carlos Silva"
                className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium text-foreground focus:outline-none"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-muted-foreground">Nome da Empresa</label>
              <input
                required
                type="text"
                value={clientCompany}
                onChange={(e) => setClientCompany(e.target.value)}
                placeholder="ex: Inova Web Ltda."
                className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium text-foreground focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-muted-foreground">E-mail</label>
                <input
                  type="email"
                  value={clientEmail}
                  onChange={(e) => setClientEmail(e.target.value)}
                  placeholder="contato@empresa.com"
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium text-foreground focus:outline-none"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-muted-foreground">Telefone</label>
                <input
                  type="tel"
                  value={clientPhone}
                  onChange={(e) => setClientPhone(e.target.value)}
                  placeholder="+55 11 99999-8888"
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium text-foreground focus:outline-none"
                />
              </div>
            </div>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={closeCreate}
                className="rounded-xl text-xs"
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                className="rounded-xl bg-ink px-4 text-xs font-semibold text-ink-foreground"
              >
                Cadastrar Cliente
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* 4. Modal Nova Transação */}
      <Dialog open={createKind === "transaction"} onOpenChange={(open) => !open && closeCreate()}>
        <DialogContent className="max-w-md rounded-3xl border border-border bg-card p-6 shadow-lift">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold tracking-tight">Nova Transação</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateTransaction} className="space-y-4 pt-2">
            <div>
              <label className="text-xs font-semibold text-muted-foreground">Descrição</label>
              <input
                required
                type="text"
                value={txDesc}
                onChange={(e) => setTxDesc(e.target.value)}
                placeholder="ex: Redesign do Website — Parcela final"
                className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium text-foreground focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-muted-foreground">Tipo</label>
                <select
                  value={txType}
                  onChange={(e) => {
                    setTxType(e.target.value as TxType);
                    setTxCardId("");
                  }}
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium text-foreground focus:outline-none"
                >
                  <option value="income">Receita (Entrada)</option>
                  <option value="expense">Despesa (Saída)</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-muted-foreground">Valor (R$)</label>
                <input
                  required
                  type="number"
                  value={txAmount}
                  onChange={(e) => setTxAmount(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium text-foreground focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-muted-foreground">Categoria</label>
                <select
                  value={txCategory}
                  onChange={(e) => setTxCategory(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium text-foreground focus:outline-none"
                >
                  {!data.financeCategories.some((item) => item.name === txCategory) ? (
                    <option value={txCategory}>{txCategory}</option>
                  ) : null}
                  {data.financeCategories
                    .filter((item) => item.type === "both" || item.type === txType)
                    .map((item) => <option key={item.id} value={item.name}>{item.name}</option>)}
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-muted-foreground">Status</label>
                <select
                  value={txStatus}
                  onChange={(e) => setTxStatus(e.target.value as "paid" | "pending")}
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium text-foreground focus:outline-none"
                >
                  <option value="paid">Pago</option>
                  <option value="pending">Pendente / A vencer</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-muted-foreground">Conta</label>
                <select
                  value={txAccountId}
                  onChange={(e) => setTxAccountId(e.target.value)}
                  disabled={Boolean(txCardId)}
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium text-foreground focus:outline-none"
                >
                  <option value="">Sem conta</option>
                  {data.financeAccounts
                    .filter((account) => account.type !== "credit_card")
                    .map((account) => <option key={account.id} value={account.id}>{account.name}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-muted-foreground">Parcelas</label>
                <input
                  type="number"
                  min="1"
                  max="60"
                  value={txInstallmentCount}
                  onChange={(e) => setTxInstallmentCount(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium text-foreground focus:outline-none"
                />
              </div>
            </div>

            {txType === "expense" && data.financeCards.length > 0 ? (
              <div>
                <label className="text-xs font-semibold text-muted-foreground">Cartão (opcional)</label>
                <select
                  value={txCardId}
                  onChange={(e) => setTxCardId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium text-foreground focus:outline-none"
                >
                  <option value="">Sem cartão</option>
                  {data.financeCards.map((card) => <option key={card.id} value={card.id}>{card.name}</option>)}
                </select>
              </div>
            ) : null}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-muted-foreground">Projeto</label>
                <select
                  value={txProjectId}
                  onChange={(e) => setTxProjectId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium text-foreground focus:outline-none"
                >
                  <option value="">Nenhum</option>
                  {data.projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-muted-foreground">Cliente</label>
                <select
                  value={txClientId}
                  onChange={(e) => setTxClientId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium text-foreground focus:outline-none"
                >
                  <option value="">Nenhum</option>
                  {data.clients.map((client) => <option key={client.id} value={client.id}>{client.company || client.name}</option>)}
                </select>
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-muted-foreground">Data de vencimento/lançamento</label>
              <input
                type="date"
                value={txDate}
                onChange={(e) => setTxDate(e.target.value)}
                className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium text-foreground focus:outline-none"
              />
            </div>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={closeCreate}
                className="rounded-xl text-xs"
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                className="rounded-xl bg-ink px-4 text-xs font-semibold text-ink-foreground"
              >
                Salvar Transação
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* 5. Modal Novo Evento */}
      <Dialog open={createKind === "event"} onOpenChange={(open) => !open && closeCreate()}>
        <DialogContent className="max-w-md rounded-3xl border border-border bg-card p-6 shadow-lift">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold tracking-tight">Novo Evento</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateEvent} className="space-y-4 pt-2">
            <div>
              <label className="text-xs font-semibold text-muted-foreground">Título</label>
              <input
                required
                type="text"
                value={evtTitle}
                onChange={(e) => setEvtTitle(e.target.value)}
                placeholder="ex: Reunião de Alinhamento — Acme"
                className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium text-foreground focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-muted-foreground">Data</label>
                <input
                  type="date"
                  value={evtDate}
                  onChange={(e) => setEvtDate(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium text-foreground focus:outline-none"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-muted-foreground">Horário</label>
                <input
                  type="time"
                  value={evtTime}
                  onChange={(e) => setEvtTime(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium text-foreground focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-muted-foreground">
                  Duração (Minutos)
                </label>
                <input
                  type="number"
                  value={evtDuration}
                  onChange={(e) => setEvtDuration(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium text-foreground focus:outline-none"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-muted-foreground">Tipo</label>
                <select
                  value={evtKind}
                  onChange={(e) =>
                    setEvtKind(e.target.value as "meeting" | "review" | "delivery" | "focus")
                  }
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium text-foreground focus:outline-none"
                >
                  <option value="meeting">Reunião</option>
                  <option value="review">Revisão de Projeto</option>
                  <option value="delivery">Entrega</option>
                  <option value="focus">Foco Profundo</option>
                </select>
              </div>
            </div>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={closeCreate}
                className="rounded-xl text-xs"
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                className="rounded-xl bg-ink px-4 text-xs font-semibold text-ink-foreground"
              >
                Adicionar Evento
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* 6. Modal Novo Projeto do Portfólio */}
      <Dialog open={createKind === "showcase"} onOpenChange={(open) => !open && closeCreate()}>
        <DialogContent className="max-w-xl rounded-3xl border border-border bg-card p-6 shadow-lift max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold tracking-tight">
              Adicionar Projeto Desenvolvido
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateShowcase} className="space-y-4 pt-2">
            <div>
              <label className="text-xs font-semibold text-muted-foreground">
                Nome do Projeto *
              </label>
              <input
                required
                type="text"
                value={shName}
                onChange={(e) => setShName(e.target.value)}
                placeholder="ex: Plataforma SaaS Nexus"
                className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-muted-foreground">Categoria</label>
                <select
                  value={shCategory}
                  onChange={(e) => setShCategory(e.target.value)}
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
                  Valor Cobrado (R$) *
                </label>
                <input
                  required
                  type="number"
                  step="100"
                  min="0"
                  value={shPrice}
                  onChange={(e) => setShPrice(e.target.value)}
                  placeholder="ex: 15000"
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium text-foreground focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-muted-foreground">
                  Link do Site / Sistema
                </label>
                <input
                  type="text"
                  value={shLiveUrl}
                  onChange={(e) => setShLiveUrl(e.target.value)}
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
                  value={shRepoUrl}
                  onChange={(e) => setShRepoUrl(e.target.value)}
                  placeholder="https://github.com/usuario/repo"
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium text-foreground focus:outline-none"
                />
              </div>
            </div>

            {/* Foto em Miniatura / Screenshot */}
            <div className="space-y-2 rounded-2xl border border-border bg-surface-muted/50 p-3.5">
              <label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                <ImageIcon className="size-3.5 text-accent" /> Foto em Miniatura da Tela Inicial
              </label>

              <div className="flex flex-col sm:flex-row items-center gap-3">
                <input
                  type="text"
                  value={shImageUrl}
                  onChange={(e) => setShImageUrl(e.target.value)}
                  placeholder="URL da imagem (ou faça upload ao lado)..."
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium text-foreground focus:outline-none"
                />

                <label className="cursor-pointer shrink-0 inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-2 text-xs font-semibold text-foreground hover:bg-secondary">
                  <Upload className="size-3.5" />
                  <span>Upload</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const reader = new FileReader();
                      reader.onload = (ev) => {
                        const res = ev.target?.result as string;
                        if (res) setShImageUrl(res);
                      };
                      reader.readAsDataURL(file);
                    }}
                    className="hidden"
                  />
                </label>
              </div>

              {shImageUrl && (
                <div className="relative aspect-video w-full max-h-36 overflow-hidden rounded-xl border border-border bg-black/5 mt-2">
                  <img
                    src={shImageUrl}
                    alt="Preview"
                    className="h-full w-full object-cover object-top"
                  />
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-muted-foreground">
                  Tecnologias (separadas por vírgula)
                </label>
                <input
                  type="text"
                  value={shTech}
                  onChange={(e) => setShTech(e.target.value)}
                  placeholder="React, Tailwind, Node.js"
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium text-foreground focus:outline-none"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-muted-foreground">
                  Data de Conclusão
                </label>
                <input
                  type="date"
                  value={shDate}
                  onChange={(e) => setShDate(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium text-foreground focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-muted-foreground">
                Descrição / Destaques
              </label>
              <textarea
                rows={3}
                value={shDesc}
                onChange={(e) => setShDesc(e.target.value)}
                placeholder="Breve resumo da arquitetura e diferenciais..."
                className="mt-1 w-full rounded-xl border border-border bg-background p-3 text-xs font-medium text-foreground focus:outline-none"
              />
            </div>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={closeCreate}
                className="rounded-xl text-xs"
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                className="rounded-xl bg-ink px-4 text-xs font-semibold text-ink-foreground shadow-sm hover:opacity-90"
              >
                Adicionar ao Portfólio
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
