# Nexus — escritório virtual

O projeto agora tem o **Painel** como entrada principal em `/`, o **Escritório virtual** em `/office` e a camada funcional de agentes em `/agents`. O painel legado continua em `/overview` como alias. A arquitetura dos agentes está em [`AGENTES.md`](./AGENTES.md) e a especificação da reformulação em [`OPENCODE_REFORMULACAO_NEXUS.md`](./OPENCODE_REFORMULACAO_NEXUS.md).

O editor em `/agent-editor` salva perfis e alterações no workspace. Perfis novos ficam como rascunho até receberem um fluxo de tarefas testado. A edição do prompt não altera o motor determinístico atual. O Escritório usa salas e agentes dos dados reais; não há sprites externos nem estados simulados.

## Novas telas

- `/` — Painel com receita, projetos, tarefas, fluxo de caixa e atenção, preservado e com acesso ao Escritório.
- `/office` — cena modular de cinco salas (Comando, Prospecção, Estúdio, Qualidade e Pausa), equipe, decisões, plano e atividade ligados ao motor.
- `/agents` — Equipe em organograma, hierarquia pesquisável e operação diária (fila, aprovações, auditoria e política).
- `/prospecting?tab=pipeline` — Kanban com fichas laterais de consentimento, próximo passo, serviço sugerido e demonstração.
- `/agent-editor` — criação, duplicação, edição de ferramentas, limites, sala e instruções, com proteção contra ciclos.
- `/agent-creator` — criador guiado em quatro passos: Modelo, Aparência, Função e Revisão, com avatar vetorial original e prévia no escritório.

## Como o expediente funciona

1. O proprietário autenticado digita **“podem iniciar”** em `/agents` (ou usa o botão de autorização). O motor confirma a sessão do proprietário, cria o expediente do dia e registra o evento de auditoria.
2. O Coordenador Geral cria um plano diário a partir de dados reais de clientes, oportunidades, projetos, tarefas, agenda e financeiro. O plano mostra fatos, hipóteses, sugestões, prioridades, bloqueios e limites antes de qualquer ação externa.
3. O Coordenador delega frentes aos líderes e cada líder delega tarefas pequenas e verificáveis aos especialistas. Toda transferência registra contexto e critérios de aceite.
4. A fila é processada em segundo plano somente enquanto o expediente está autorizado. Cada tentativa gera uma execução com prompt versionado, ferramentas utilizadas, custo, resultado e evidências.
5. **“Parem”**, a pausa manual ou o encerramento param novas reservas e ações externas. O histórico de tarefas concluídas é preservado. Uma nova execução exige nova autorização diária.
6. Primeiro contato, proposta, preço/prazo, produção, entrega, cobrança e custo acima do limite exigem aprovação explícita do proprietário, com ação, destinatário, dados e efeito registrados.

## Hierarquia implementada

| Nível             | Responsabilidade                                    | Entrega                                    |
| ----------------- | --------------------------------------------------- | ------------------------------------------ |
| Proprietário      | Objetivos, orçamento, autorização e decisões finais | Comandos e aprovações auditadas            |
| Coordenador Geral | Planeja, delega, acompanha e encerra                | Plano diário e resumo                      |
| Prospecção        | Pesquisa, qualificação e relacionamento             | Oportunidades com fonte e consentimento    |
| Produto e design  | Escopo, briefing e revisão visual                   | Briefing e parecer com evidência           |
| Tecnologia        | Arquitetura, implementação e automações             | Plano técnico e relatório de implementação |
| Qualidade         | Segurança e testes independentes                    | Relatório, pendências e pacote de entrega  |

## O que está conectado

- **Google Places:** integração real usada pelo Pesquisador, com deduplicação por `placeId`, telefone, domínio e nome + endereço. O coordenador pode alternar regiões autorizadas e registra a escolha na tarefa. Se a chave não estiver disponível ou a busca falhar, o pipeline aceita cadastro manual com fonte e consentimento separados.
- **Pipeline:** etapas Novo, Em análise, Qualificado, Contato autorizado, Contato feito, Em conversa, Demonstração, Proposta, Fechado e Sem fit. As etapas antigas são preservadas para não perder histórico.
- **Ordem de desbloqueio:** pesquisa (Google Places ou cadastro manual) → worker durável → IA real → demos/publicação → Evolution API. A Evolution é a última fase; o endpoint de envio continua fechado.
- **Evolution API v2 / Baileys:** configuração por `EVOLUTION_API_URL`, `EVOLUTION_API_KEY` e `EVOLUTION_INSTANCE` somente no servidor. O adaptador de envio está preparado, mas o endpoint permanece fechado até existir reserva durável de autorização, consentimento e idempotência, além de checagem de conexão e bloqueios. Credenciais sozinhas não liberam envios. O modo Baileys usa WhatsApp Web e pode sofrer restrições da plataforma. [Projeto](https://github.com/evolution-foundation/evolution-api).
- **Repositório, preview e runner de testes:** ainda não conectados. Designer, Desenvolvedor, Segurança e Testes bloqueiam em vez de aprovar sem evidência.
- **Motor de decisão:** regras determinísticas sobre dados reais. Os prompts versionados são registrados em cada execução; não há LLM conectado e nenhum agente inventa clientes, respostas, testes ou entregas.

## Estado atual

A autorização diária, o planejamento real, a delegação, a fila, as aprovações, a pausa/retomada/encerramento, a auditoria, o organograma e o pipeline com ficha lateral estão implementados. A interface `/agents` mostra o que está configurado e o que não está. O envio automático segue fechado até existir reserva atômica no servidor. Guarde credenciais apenas no servidor e registre consentimento no pipeline.

O executor ainda roda no navegador enquanto o app está aberto e visível. Repositório isolado, preview, runner de testes, publicação de demos e worker durável continuam dependendo de serviços externos.

---

## Especificação anterior

# Studio Flow

Crie um sistema web premium de gerenciamento de negócios chamado [NOME DO SISTEMA].

O produto será utilizado por um profissional que trabalha com desenvolvimento de sistemas, websites, APIs, aplicações web e outros projetos digitais.

O sistema deve funcionar como um "Business Operating Dashboard": uma ferramenta enxuta para controlar clientes, projetos, tarefas e financeiro em um único lugar.

IMPORTANTE:

O objetivo NÃO é criar um dashboard administrativo genérico.

O objetivo é criar uma experiência visual premium inspirada diretamente na linguagem visual das seguintes referências:

https://dribbble.com/shots/23245345-Finance-Management-Dashboard
https://dribbble.com/shots/24003091-Project-Dashboard
https://dribbble.com/shots/25605570-Personal-Finance-Dashboard
https://dribbble.com/shots/26825384-Web-App-UI-Design-Management-Dashboard

Use essas referências como referência PRINCIPAL de estética, composição, proporção, espaçamento, cards, tipografia, gráficos e hierarquia visual.

Não copie os designs literalmente.

Reproduza a mesma sensação visual e o mesmo nível de acabamento.

============================================================

DIREÇÃO VISUAL — MUITO IMPORTANTE
============================================================

A interface deve parecer um produto SaaS premium criado por um estúdio de design de alto nível.

A inspiração deve vir principalmente dos dashboards da QClay e Nixtio enviados acima.

A estética deve combinar:

finance dashboard;

project dashboard;

modern management dashboard;

editorial UI;

premium SaaS;

minimalismo sofisticado.

NÃO quero:

dashboard corporativo genérico;

AdminLTE;

Bootstrap dashboard;

sidebar cheia de menus;

dezenas de cards idênticos;

excesso de gráficos;

aparência de ERP;

excesso de tabelas;

excesso de bordas;

excesso de sombras;

gradientes genéricos;

glassmorphism exagerado.

============================================================ 2. LAYOUT

A composição deve utilizar uma estrutura de aplicação moderna.

Sidebar vertical estreita e elegante.

A sidebar NÃO deve dominar a tela.

Ela deve possuir:

Logo
Dashboard
Projetos
Tarefas
Clientes
Financeiro

Separador

Agenda
Arquivos

Na parte inferior:

Configurações
Perfil

Utilizar ícones minimalistas.

Os ícones devem ser pequenos e discretos.

Não utilizar labels gigantes.

No desktop:

Sidebar aproximadamente 72-88px quando recolhida.

Possibilidade de expandir para aproximadamente 220-240px.

Conteúdo principal deve ocupar a maior parte da tela.

============================================================ 3. FUNDO

Não utilizar branco puro como fundo principal.

Criar um fundo off-white / warm gray extremamente sutil.

Exemplo conceitual:

#F5F5F2

ou tonalidade semelhante.

Os cards devem possuir contraste mínimo com o background.

Exemplo:

Background:
warm off-white

Cards:
off-white / white levemente diferente

Elementos escuros:
preto quase absoluto

A interface precisa ter profundidade sem depender de sombras pesadas.

============================================================ 4. CARDS

Os cards são uma das características principais da interface.

Não utilizar todos os cards com o mesmo tamanho.

Criar composição modular.

Utilizar:

cards pequenos;

cards médios;

cards grandes;

cards horizontais;

blocos de informação.

Border radius aproximadamente:

20px – 28px.

Bordas:

1px extremamente sutil.

Sombras:

quase imperceptíveis.

Os cards devem parecer "soft".

Não criar cards com aparência de componentes Bootstrap.

============================================================ 5. TIPOGRAFIA

Utilizar uma tipografia moderna e sofisticada.

Preferência:

Inter
ou
Geist

Números devem possuir bastante peso visual.

Exemplo:

R$ 18.450

deve ser visualmente muito mais importante que:

Receita mensal

Utilizar:

font-weight 500-700

Evitar textos enormes em todas as partes.

A hierarquia deve ser:

número grande
título médio
metadata pequena.

============================================================ 6. PALETA

A paleta deve ser neutra e sofisticada.

Base:

Off-white
Warm gray
Black
Dark gray

Utilizar apenas algumas cores de destaque.

Inspirar-se também nas paletas presentes nas referências.

Possíveis accents:

Verde suave
Terracota
Vermelho coral
Amarelo ácido muito controlado

NÃO utilizar todas simultaneamente.

Escolher UMA cor principal de destaque e no máximo duas cores auxiliares.

As cores devem aparecer em:

gráficos
status
indicadores
progress bars
pequenos detalhes.

Não pintar os cards inteiros.

============================================================ 7. DASHBOARD

O dashboard deve ser visualmente parecido com uma página editorial de produto financeiro.

Não criar uma sequência:

[card][card][card][card]

Em vez disso, criar uma composição assimétrica.

Estrutura aproximada:

HEADER

Good morning, Rayan

Overview of your business

[This month ▼]

[+ New]

PRIMEIRA LINHA

Um card grande de receita.

Um card médio de projetos.

Um card médio de contas a receber.

SEGUNDA LINHA

Um gráfico financeiro grande ocupando aproximadamente 60%.

Um bloco menor:

"Needs attention"

TERCEIRA LINHA

Projetos ativos

ocupando aproximadamente 60%.

Tarefas

ocupando aproximadamente 40%.

QUARTA LINHA

Atividade recente

Próximos eventos

A composição deve parecer intencional.

Evitar grid rígido com todos os componentes iguais.

============================================================ 8. HEADER DO DASHBOARD

Header minimalista.

Exemplo:

Good morning, Rayan

Here's what's happening with your business.

No lado direito:

Search
Notifications
Profile

Abaixo:

Period selector

Today
7 days
This month
This year

e botão:

New

O botão New deve abrir:

New Project
New Task
New Client
New Transaction
New Event

============================================================ 9. CARD DE RECEITA

Criar um card visualmente forte.

Exemplo:

Revenue

R$ 18.450

+12.4%

vs last month

Adicionar pequeno gráfico de evolução.

O número deve dominar visualmente o card.

Não adicionar cinco informações secundárias.

============================================================ 10. GRÁFICO FINANCEIRO

Criar um gráfico grande e elegante.

Título:

Cash flow

Mostrar:

Income
Expenses

Não transformar em gráfico complexo.

Utilizar linhas suaves.

Poucas linhas de grid.

Tooltip sofisticado.

Períodos:

1W
1M
3M
6M
1Y

A aparência deve ser semelhante a dashboards financeiros premium.

============================================================ 11. PROJETOS

A seção de projetos deve ser visualmente muito sofisticada.

Não utilizar uma tabela administrativa tradicional como primeira visualização.

Criar cards horizontais.

Exemplo:

Website Redesign

Acme Inc.

██████████████░░ 82%

Due Sep 12

R$ 8.500

Status:

In progress

Cada projeto deve possuir:

nome
cliente
progresso
prazo
valor
status

Adicionar pequenos avatars quando houver membros.

============================================================ 12. PROJECT OVERVIEW

Ao abrir um projeto, criar uma página visualmente premium.

Header:

Website Redesign

Acme Inc.

82% complete

Due Sep 12

R$ 8.500

Abaixo:

Overview
Tasks
Timeline
Files
Finance
Activity

Não criar dezenas de tabs.

Cada tab deve possuir somente informações relevantes.

============================================================ 13. TAREFAS

O gerenciamento de tarefas é uma das funções principais.

Criar duas visualizações:

Board
List

Board:

Backlog
To do
In progress
Review
Done

Os cards devem ser pequenos e elegantes.

Exemplo:

Create authentication API

● High

Website
Sep 10

Não colocar excesso de informações dentro do card.

Utilizar drag and drop.

Adicionar filtros:

Project
Priority
Status
Due date

============================================================ 14. TASK DRAWER

Ao clicar em uma tarefa:

abrir drawer lateral.

Não navegar para uma página nova imediatamente.

O drawer deve mostrar:

Título

Descrição

Projeto

Cliente

Status

Priority

Due date

Assignee

Checklist

Comments

Attachments

Activity

Botões:

Complete
Edit
Delete

A experiência deve ser rápida.

============================================================ 15. CLIENTES

Não criar CRM tradicional.

Criar uma página de clientes extremamente simples.

Visual:

cards/lista.

Cada cliente:

Avatar

Nome

Empresa

Projetos ativos

Valor total

Última atividade

Exemplo:

John Smith

Acme Inc.

3 active projects

R$ 24.500

Last activity 2h ago

============================================================ 16. CLIENT DETAIL

Ao abrir um cliente:

Header com:

Avatar
Nome
Empresa
Email
Telefone

Abaixo:

Active projects
Financial
Activity

Mostrar:

Total revenue
Outstanding
Projects
Last activity

Não criar campos desnecessários.

============================================================ 17. FINANCEIRO

O módulo financeiro deve seguir a estética das referências de finance dashboard.

Dashboard financeiro:

Total revenue
Expenses
Profit
Outstanding

Mas não utilizar quatro cards iguais.

Criar composição visual.

Exemplo:

Revenue

R$ 32.450

gráfico

Ao lado:

Expenses
R$ 8.420

Profit
R$ 24.030

Abaixo:

Transactions

Tabela extremamente limpa.

Colunas:

Description
Category
Client
Date
Amount
Status

============================================================ 18. CONTAS A RECEBER

Criar uma seção:

Outstanding

Mostrar:

Cliente
Projeto
Valor
Vencimento
Status

Status:

Due soon
Overdue
Paid

Utilizar pequenos badges.

Não utilizar grandes caixas coloridas.

============================================================ 19. AGENDA

Agenda simples.

Não criar um calendário complexo.

Mostrar:

Today's schedule

09:00
Meeting — Acme

14:00
Project review

16:30
Website delivery

Possuir visualização:

Day
Week
Month

============================================================ 20. ACTIVITY

Criar um feed minimalista.

Exemplo:

You completed
"Authentication API"

2h ago

John uploaded
"Brand Guidelines.pdf"

4h ago

Payment received
R$ 2.500

Yesterday

Utilizar avatars/ícones pequenos.

============================================================ 21. "NEEDS ATTENTION"

Criar um pequeno bloco inteligente.

Título:

Needs attention

Mostrar somente problemas importantes.

Exemplo:

3 overdue tasks

R$ 4.200 due this week

Website project deadline in 2 days

Não criar "AI insights" artificiais.

Não criar mapa.

Não criar radar.

Não criar analytics excessivo.

============================================================ 22. RESPONSIVIDADE

A estética precisa ser preservada em:

Desktop
Laptop
Tablet
Mobile

Desktop:

layout assimétrico.

Tablet:

cards reorganizados.

Mobile:

layout vertical.

Nunca simplesmente reduzir todos os cards.

No mobile, a hierarquia deve ser preservada.

============================================================ 23. MICROINTERAÇÕES

Utilizar microinterações sofisticadas.

Ao passar o mouse:

cards devem elevar levemente.

Ao clicar:

feedback visual rápido.

Ao abrir drawer:

slide suave.

Ao mudar status:

transição.

Ao concluir tarefa:

checkbox animation.

Ao carregar:

skeletons discretos.

Utilizar animações de aproximadamente:

150–300ms.

Evitar animações chamativas.

============================================================ 24. DARK MODE

Criar Dark Mode inspirado na mesma linguagem visual.

Não fazer simplesmente:

background black
cards dark gray.

Manter:

contraste
hierarquia
espaçamento
tipografia
accent colors.

Dark mode deve parecer uma versão projetada especificamente para o tema escuro.

============================================================ 25. EMPTY STATES

Criar empty states premium.

Exemplo:

No projects yet

Create your first project to start managing your work.

[Create project]

Utilizar ilustração extremamente minimalista ou apenas tipografia/ícone.

Não utilizar ilustrações genéricas de banco de imagens.

============================================================ 26. MODAIS

Todos os formulários devem ser simples.

Não criar páginas enormes para criação.

Usar:

modal
drawer

Exemplo:

New Project

abre drawer lateral.

Campos:

Project name
Client
Type
Budget
Start date
Due date
Priority

[Cancel]

[Create project]

============================================================ 27. SISTEMA DE CORES DE STATUS

Utilizar cores sutis.

In progress
→ verde suave / accent

Review
→ amarelo suave

Blocked
→ vermelho coral

Completed
→ verde

Não utilizar badges excessivamente coloridos.

============================================================ 28. SEARCH

Adicionar busca global.

Atalho:

Cmd/Ctrl + K

Buscar:

Projects
Tasks
Clients
Transactions

Interface da busca deve ser premium.

Resultados agrupados.

============================================================ 29. ATALHOS

Adicionar:

Cmd/Ctrl + K
Global search

N
New task

P
New project

C
New client

Esc
Close

============================================================ 30. BANCO DE DADOS

Criar arquitetura relacional.

Entidades:

User
Client
Project
Task
TaskComment
TaskAttachment
Transaction
Category
Event
Notification
ActivityLog

Relacionamentos:

Client
→ Projects

Project
→ Tasks

Project
→ Transactions

Project
→ Events

Task
→ Comments

Task
→ Attachments

Client
→ Transactions

ActivityLog
→ entidades relacionadas

============================================================ 31. DADOS REAIS NO DASHBOARD

O dashboard NÃO deve ser apenas visual.

Todos os números devem vir dos dados reais do sistema.

Exemplo:

Revenue
→ soma das receitas

Outstanding
→ transações pendentes

Projects
→ projetos ativos

Tasks
→ tarefas pendentes

Progress
→ tarefas concluídas / total

Quando um projeto mudar:

o dashboard deve atualizar.

Quando uma tarefa for concluída:

o progresso do projeto deve atualizar.

Quando um pagamento for registrado:

o financeiro deve atualizar.

============================================================ 32. FUNCIONALIDADES PRINCIPAIS

Prioridade máxima:

Dashboard

Projetos

Tarefas

Clientes

Financeiro

Prioridade secundária:

Agenda

Arquivos

Notificações

Activity log

Não criar outros módulos.

============================================================ 33. REGRA DE UX

O usuário deve conseguir executar as ações principais em poucos segundos.

Criar projeto:
1 modal.

Criar tarefa:
1 modal.

Concluir tarefa:
1 clique.

Registrar pagamento:
1 modal.

Alterar status:
1 clique ou drag and drop.

Abrir detalhes:
drawer.

Não obrigar o usuário a navegar por várias páginas.

============================================================ 34. O QUE NÃO FAZER

NÃO criar:

CRM complexo
Leads
Pipeline de vendas
Marketing
RH
Estoque
Compras
Mapa
Radar
AI Insights
Analytics excessivo
Automação complexa
Chat interno
Sistema de tickets
Gestão contábil
Gestão fiscal
Módulo de contratos complexo

O sistema precisa continuar enxuto.

============================================================ 35. RESULTADO VISUAL ESPERADO

O resultado final deve transmitir:

"premium financial SaaS"

e não:

"admin dashboard".

A interface deve ter:

composição assimétrica;

cards soft;

grandes números;

tipografia forte;

muito espaço negativo;

cores de destaque controladas;

gráficos elegantes;

elementos editoriais;

hierarquia visual forte;

navegação minimalista;

microinterações;

excelente responsividade.

Ao olhar para a tela inicial, a pessoa deve imediatamente perceber:

quanto dinheiro está entrando;

quanto está pendente;

quais projetos estão acontecendo;

o que precisa da sua atenção;

quais tarefas precisam ser executadas.

Sem precisar ler dezenas de informações.

============================================================ 36. IMPLEMENTAÇÃO

Primeiro implemente:

Design system

Layout

Sidebar

Dashboard

Dados mock

Projetos

Tarefas

Clientes

Financeiro

Agenda

Banco de dados

Autenticação

Responsividade

Dark mode

Microinterações

Antes de adicionar qualquer nova funcionalidade:

verifique se a interface atual está consistente com as referências.

NÃO simplifique o design para facilitar a implementação.

NÃO substitua a composição visual por grids genéricos.

NÃO transforme todos os elementos em cards iguais.

O DESIGN É PARTE FUNDAMENTAL DO PRODUTO.

============================================================ 37. CRITÉRIO FINAL

Se uma pessoa abrir o sistema sem conhecer o projeto, ela deve perceber imediatamente que é um produto premium de gestão financeira + projetos.

O sistema deve parecer:

sofisticado
moderno
minimalista
editorial
financeiro
tecnológico
profissional

e NÃO:

genérico
administrativo
corporativo tradicional
template
ERP
CRUD visual.

Priorize a qualidade visual das quatro referências fornecidas em toda decisão de UI.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://nexuxorgs.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/4e2033b1-2f41-493a-af64-5d84373c9b9e).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
