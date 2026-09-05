import type { AppData } from "./types";

const DAY = 86400000;
const base = () => new Date();
const iso = (offsetDays: number) => new Date(base().getTime() + offsetDays * DAY).toISOString();
const day = (offsetDays: number) => iso(offsetDays).slice(0, 10);

export function buildMockData(): AppData {
  const clients = [
    {
      id: "c1",
      name: "John Smith",
      company: "Acme Inc.",
      email: "john@acme.com",
      phone: "+55 71 99123-4567",
      createdAt: iso(-320),
    },
    {
      id: "c2",
      name: "Marina Duarte",
      company: "Nordeste Log",
      email: "marina@nordestelog.com",
      phone: "+55 71 98811-2200",
      createdAt: iso(-210),
    },
    {
      id: "c3",
      name: "Felipe Andrade",
      company: "Studio Vela",
      email: "felipe@studiovela.co",
      phone: "+55 11 97744-1180",
      createdAt: iso(-150),
    },
    {
      id: "c4",
      name: "Sofia Klein",
      company: "Orbit Health",
      email: "sofia@orbithealth.io",
      phone: "+1 415 220 8891",
      createdAt: iso(-80),
    },
  ];

  const projects = [
    {
      id: "p1",
      name: "Website Redesign",
      clientId: "c1",
      type: "Website",
      status: "in_progress" as const,
      budget: 8500,
      startDate: day(-42),
      dueDate: day(7),
      priority: "high" as const,
      members: ["RS", "JS", "MD"],
      description: "Full redesign of the marketing site with a new design system and CMS.",
    },
    {
      id: "p2",
      name: "Logistics API v2",
      clientId: "c2",
      type: "API",
      status: "in_progress" as const,
      budget: 14200,
      startDate: day(-60),
      dueDate: day(23),
      priority: "high" as const,
      members: ["RS", "MD"],
      description: "Rewrite of the tracking API with webhooks and partner integrations.",
    },
    {
      id: "p3",
      name: "Booking Web App",
      clientId: "c3",
      type: "Web app",
      status: "review" as const,
      budget: 11800,
      startDate: day(-90),
      dueDate: day(3),
      priority: "medium" as const,
      members: ["RS", "FA"],
      description: "Scheduling platform for a photography studio.",
    },
    {
      id: "p4",
      name: "Patient Portal",
      clientId: "c4",
      type: "Web app",
      status: "planning" as const,
      budget: 19500,
      startDate: day(-8),
      dueDate: day(72),
      priority: "medium" as const,
      members: ["RS", "SK"],
      description: "Secure portal for appointments and medical records.",
    },
    {
      id: "p5",
      name: "Brand Site — Vela",
      clientId: "c3",
      type: "Website",
      status: "completed" as const,
      budget: 6200,
      startDate: day(-180),
      dueDate: day(-40),
      priority: "low" as const,
      members: ["RS"],
      description: "One page brand site with motion.",
    },
  ];

  type T = AppData["tasks"][number];
  const t = (
    id: string,
    title: string,
    projectId: string,
    status: T["status"],
    priority: T["priority"],
    due: number,
    checklist: string[] = [],
  ): T => ({
    id,
    title,
    description:
      "Break the work down, keep the scope tight and ship it before the deadline.",
    projectId,
    status,
    priority,
    dueDate: day(due),
    assignee: "Rayan Santos",
    checklist: checklist.map((label, i) => ({
      id: `${id}-ck${i}`,
      label,
      done: i === 0,
    })),
    comments:
      id === "t1"
        ? [
            {
              id: "cm1",
              author: "John Smith",
              body: "Looks great — can we keep the old URLs redirecting?",
              createdAt: iso(-1),
            },
          ]
        : [],
    attachments: [],
    createdAt: iso(-10),
  });

  const tasks: AppData["tasks"] = [
    t("t1", "Create authentication API", "p2", "in_progress", "high", 5, [
      "Design token flow",
      "Refresh tokens",
      "Rate limiting",
    ]),
    t("t2", "Design system tokens", "p1", "done", "medium", -6),
    t("t3", "Homepage hero section", "p1", "in_progress", "high", 2),
    t("t4", "Pricing page copy review", "p1", "review", "low", 4),
    t("t5", "Migrate legacy blog posts", "p1", "todo", "medium", 9),
    t("t6", "Webhook retry strategy", "p2", "todo", "high", 8, [
      "Exponential backoff",
      "Dead letter queue",
    ]),
    t("t7", "Partner sandbox docs", "p2", "backlog", "low", 20),
    t("t8", "Calendar sync bug", "p3", "in_progress", "high", -2),
    t("t9", "Stripe checkout QA", "p3", "review", "medium", 1),
    t("t10", "Accessibility audit", "p3", "done", "medium", -4),
    t("t11", "Data model draft", "p4", "todo", "medium", 12),
    t("t12", "Security requirements call", "p4", "backlog", "low", 15),
    t("t13", "Deploy pipeline hardening", "p2", "review", "medium", -1),
    t("t14", "Image optimization pass", "p1", "backlog", "low", 18),
    t("t15", "Final handoff package", "p5", "done", "low", -41),
  ];

  const transactions: AppData["transactions"] = [
    { id: "x1", description: "Website Redesign — milestone 2", category: "Development", clientId: "c1", projectId: "p1", date: day(-4), amount: 4250, type: "income", status: "paid" },
    { id: "x2", description: "Logistics API — milestone 1", category: "Development", clientId: "c2", projectId: "p2", date: day(-18), amount: 7100, type: "income", status: "paid" },
    { id: "x3", description: "Booking app — final invoice", category: "Development", clientId: "c3", projectId: "p3", date: day(-2), dueDate: day(6), amount: 5900, type: "income", status: "pending" },
    { id: "x4", description: "Website Redesign — milestone 3", category: "Development", clientId: "c1", projectId: "p1", date: day(-1), dueDate: day(11), amount: 4250, type: "income", status: "pending" },
    { id: "x5", description: "Maintenance retainer", category: "Retainer", clientId: "c2", projectId: "p2", date: day(-30), dueDate: day(-5), amount: 1800, type: "income", status: "overdue" },
    { id: "x6", description: "Patient Portal — kickoff", category: "Development", clientId: "c4", projectId: "p4", date: day(-6), amount: 6500, type: "income", status: "paid" },
    { id: "x7", description: "Brand site — final", category: "Development", clientId: "c3", projectId: "p5", date: day(-38), amount: 3100, type: "income", status: "paid" },
    { id: "x8", description: "Cloud hosting", category: "Infrastructure", date: day(-3), amount: 480, type: "expense", status: "paid" },
    { id: "x9", description: "Design tooling", category: "Software", date: day(-9), amount: 165, type: "expense", status: "paid" },
    { id: "x10", description: "Contractor — frontend", category: "Contractors", projectId: "p2", date: day(-12), amount: 2400, type: "expense", status: "paid" },
    { id: "x11", description: "Accounting", category: "Services", date: day(-15), amount: 320, type: "expense", status: "paid" },
    { id: "x12", description: "Domain & certificates", category: "Infrastructure", date: day(-24), amount: 140, type: "expense", status: "paid" },
  ];

  const events: AppData["events"] = [
    { id: "e1", title: "Meeting — Acme", date: day(0), time: "09:00", durationMin: 45, clientId: "c1", projectId: "p1", kind: "meeting" },
    { id: "e2", title: "Project review — Booking app", date: day(0), time: "14:00", durationMin: 60, projectId: "p3", kind: "review" },
    { id: "e3", title: "Website delivery", date: day(0), time: "16:30", durationMin: 30, projectId: "p1", kind: "delivery" },
    { id: "e4", title: "API architecture focus block", date: day(1), time: "10:00", durationMin: 120, projectId: "p2", kind: "focus" },
    { id: "e5", title: "Kickoff — Orbit Health", date: day(2), time: "11:00", durationMin: 60, clientId: "c4", projectId: "p4", kind: "meeting" },
    { id: "e6", title: "Sprint review", date: day(4), time: "15:00", durationMin: 45, kind: "review" },
    { id: "e7", title: "Invoice run", date: day(6), time: "09:30", durationMin: 30, kind: "focus" },
  ];

  const activity: AppData["activity"] = [
    { id: "a1", actor: "You", action: "completed", target: "Accessibility audit", createdAt: iso(-0.08), kind: "task" },
    { id: "a2", actor: "John Smith", action: "uploaded", target: "Brand Guidelines.pdf", createdAt: iso(-0.17), kind: "file" },
    { id: "a3", actor: "Payment", action: "received", target: "R$ 4.250 — Acme Inc.", createdAt: iso(-0.9), kind: "payment" },
    { id: "a4", actor: "You", action: "moved", target: "Deploy pipeline hardening to Review", createdAt: iso(-1.2), kind: "task" },
    { id: "a5", actor: "Marina Duarte", action: "commented on", target: "Webhook retry strategy", createdAt: iso(-1.8), kind: "task" },
    { id: "a6", actor: "You", action: "created", target: "Patient Portal", createdAt: iso(-8), kind: "project" },
  ];

  const files: AppData["files"] = [
    { id: "f1", name: "Brand Guidelines.pdf", size: "4.2 MB", kind: "pdf", projectId: "p1", uploadedAt: iso(-0.17) },
    { id: "f2", name: "API Contract v2.yaml", size: "86 KB", kind: "code", projectId: "p2", uploadedAt: iso(-3) },
    { id: "f3", name: "Homepage-final.fig", size: "18 MB", kind: "design", projectId: "p1", uploadedAt: iso(-5) },
    { id: "f4", name: "Contract — Orbit Health.pdf", size: "1.1 MB", kind: "pdf", projectId: "p4", uploadedAt: iso(-8) },
    { id: "f5", name: "Booking-QA-report.xlsx", size: "240 KB", kind: "sheet", projectId: "p3", uploadedAt: iso(-11) },
  ];

  return { clients, projects, tasks, transactions, events, activity, files };
}
