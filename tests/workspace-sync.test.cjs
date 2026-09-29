const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");
const ts = require("typescript");

const empty = () => ({
  clients: [],
  prospects: [],
  messageTemplates: [],
  serviceCatalog: [],
  documents: [],
  projects: [],
  tasks: [],
  transactions: [],
  events: [],
  activity: [],
  files: [],
  showcase: [],
  contractTemplate: "default contract",
  budgetPricingRules: { hourlyRates: {} },
});

const source = fs.readFileSync(path.join(__dirname, "../src/lib/workspace-sync.ts"), "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
const exported = {};
vm.runInNewContext(compiled, {
  exports: exported,
  require: (name) => {
    if (name === "./mock-data") return { EMPTY_DATA: empty() };
    if (name === "./supabase") return { supabase: null };
    throw new Error(`Unexpected import: ${name}`);
  },
  structuredClone,
});

const {
  applyWorkspaceChanges,
  compactSyncChanges,
  diffWorkspace,
  isSyncChange,
  mergeInitialWorkspace,
} = exported;

test("a primeira migração preserva valores locais e registros remotos distintos", () => {
  const local = empty();
  local.clients.push({
    id: "local",
    name: "Ana",
    company: "Loja",
    email: "ana@loja.test",
    phone: "",
  });
  local.contractTemplate = "contrato editado";
  local.messageTemplates.push({ id: "message", name: "Contato", body: "Versão local" });

  const remote = empty();
  remote.clients.push(
    { id: "remote-ana", name: "Ana", company: "Loja", email: "ana@loja.test", phone: "" },
    { id: "other", name: "Bia", company: "Estúdio", email: "bia@studio.test", phone: "" },
  );
  remote.documents.push({ id: "proposal", clientId: "remote-ana", title: "Proposta" });
  remote.messageTemplates.push({ id: "message", name: "Contato", body: "Versão remota" });

  const merged = mergeInitialWorkspace(local, remote);
  assert.deepEqual(
    merged.clients.map((client) => client.id),
    ["local", "other"],
  );
  assert.equal(merged.documents[0].clientId, "local");
  assert.equal(merged.messageTemplates[0].body, "Versão local");
  assert.equal(merged.contractTemplate, "contrato editado");
});

test("clientes com apenas o mesmo nome não são descartados", () => {
  const local = empty();
  local.clients.push({ id: "one", name: "Ana", company: "", email: "", phone: "" });
  const remote = empty();
  remote.clients.push({ id: "two", name: "Ana", company: "", email: "", phone: "" });
  assert.equal(mergeInitialWorkspace(local, remote).clients.length, 2);
});

test("mudanças locais são reaplicadas sobre atualizações de outro dispositivo", () => {
  const before = empty();
  const after = empty();
  after.messageTemplates.push({ id: "m1", name: "Contato", body: "Olá" });
  const changes = diffWorkspace(before, after);
  const remote = empty();
  remote.clients.push({ id: "c1", name: "Cliente", company: "", email: "", phone: "" });
  const merged = applyWorkspaceChanges(remote, changes);
  assert.equal(merged.clients.length, 1);
  assert.equal(merged.messageTemplates[0].body, "Olá");
});

test("a exclusão sincronizada não apaga outros registros remotos", () => {
  const before = empty();
  before.clients.push({ id: "delete", name: "Excluir" });
  const after = empty();
  const remote = empty();
  remote.clients.push({ id: "delete", name: "Excluir" }, { id: "keep", name: "Manter" });
  const merged = applyWorkspaceChanges(remote, diffWorkspace(before, after));
  assert.deepEqual(
    Array.from(merged.clients, (client) => client.id),
    ["keep"],
  );
});

test("fila persistida rejeita comandos malformados", () => {
  assert.equal(isSyncChange({ field: "clients", kind: "put", id: "x", value: { id: "y" } }), false);
  assert.equal(isSyncChange({ field: "clients", kind: "remove", id: "x" }), true);
});

test("compactar a fila mantém a última edição e a última ordem", () => {
  const remote = empty();
  remote.clients.push({ id: "a", name: "A" });
  const changes = [
    { field: "clients", kind: "put", id: "b", value: { id: "b", name: "B" } },
    { field: "clients", kind: "order", ids: ["b", "a"] },
    { field: "clients", kind: "put", id: "c", value: { id: "c", name: "C" } },
    { field: "clients", kind: "order", ids: ["c", "b", "a"] },
    { field: "clients", kind: "put", id: "b", value: { id: "b", name: "B editado" } },
  ];
  const full = applyWorkspaceChanges(remote, changes);
  const compacted = applyWorkspaceChanges(remote, compactSyncChanges(changes));
  assert.deepEqual(
    Array.from(compacted.clients, (client) => `${client.id}:${client.name}`),
    Array.from(full.clients, (client) => `${client.id}:${client.name}`),
  );
  assert.equal(compactSyncChanges(changes).length, 3);
});
