# Reformulação Nexus — relatório de entrega

**Data:** 02/12/2026
**Base:** working tree de `D:\nexuxorgs`, sem reescrever histórico publicado.

## Etapas implementadas

### Etapa A — navegação e direção visual

- O **Painel** voltou a ser a entrada principal em `/`, renderizando o dashboard existente sem perder
  receita, projetos, tarefas, fluxo de caixa e atenção.
- O **Escritório virtual** ganhou rota própria em `/office`.
- A barra lateral agora tem Painel, Escritório, áreas existentes, Agentes e Editor como subitem.
- Pipeline deixou de ser item separado e voltou a ser aba interna de Prospecção.
- A logo original, a paleta preta/branca/azul, a cápsula ativa da sidebar e a barra superior compacta
  foram preservadas. As novas telas usam títulos editoriais em serifada e cartões escuros com borda
  fina.
- O layout ganhou largura maior nas novas áreas, mantendo as telas administrativas no tamanho atual.

### Etapa B — escritório ligado aos dados

- Cinco salas: Comando, Prospecção, Estúdio, Qualidade e Pausa.
- Cada agente é posicionado pela sala persistida e pelo estado real do motor (`sleeping`, `available`,
  `working`, `in_meeting`, `awaiting_approval`, `blocked`, `paused`).
- Agentes em reunião aparecem no Comando; sem expediente, ficam nas salas de origem; em pausa ficam na
  área de descanso.
- A cena não usa sprites copiados nem dados ilustrativos. A animação sutil existe apenas para estado
  `working` real e é desativada em `prefers-reduced-motion`.
- Coluna lateral com equipe, ficha do agente selecionado, decisões pendentes e plano do dia.
- Faixa inferior com eventos reais de auditoria; sem evento, mostra estado vazio.
- Iniciar, pausar, retomar e encerrar usam o mesmo motor diário e a mesma autorização.

### Etapa C — equipe e editor

- `/agents` agora tem as visões **Equipe**, **Hierarquia** e **Operação**, além do atalho **Editor**.
- `/agent-creator` implementa Modelo → Aparência → Função → Revisão, com modelos visuais e funcionais
  separados, avatar vetorial original em frente/lado/costas, prévia de estados e salvamento como rascunho.
- Aparência, versão do sprite, sala, comunicação e histórico ficam estruturados no perfil do agente.
- Organograma com coordenador, líderes e especialistas, ficha lateral com cargo, superior, sala,
  estado, missão atual, ferramentas, limites, instruções e últimos eventos.
- Hierarquia tem lista pesquisável como alternativa ao organograma.
- Operação preserva comando diário, plano, limites, integrações, fila, aprovações, reuniões e auditoria.
- Editor permite criar, duplicar, editar, restaurar e excluir perfis; editar sala, ferramentas,
  limites, prompt e superior; impede autoaprovação e ciclos de hierarquia.
- Perfis novos continuam como **rascunho** e não recebem tarefas. O motor determinístico usa o catálogo
  verificado para não apresentar um agente novo como ativo sem handler/teste.

### Etapa D — prospecção e pipeline

- Etapas novas: **Contato autorizado** e **Demonstração**, mantendo as etapas anteriores para não
  perder histórico.
- Ficha lateral persistente com empresa, endereço, telefone, presença digital, fonte, consentimento,
  próxima ação, última interação, responsável por etapa, serviço sugerido, demo e notas.
- Cadastro manual de oportunidade no pipeline, com fonte e consentimento separados, para quando a
  pesquisa automática não estiver disponível.
- Ordem de desbloqueio visível na operação: pesquisa/manual → worker durável → IA real →
  demos/publicação → Evolution API por último.
- Seleção de cartão com contorno azul; movimento por select no cartão, no mobile e na ficha.
- Campo `suggestedServiceId` no prospect, usando apenas o catálogo real de serviços.
- Política de pesquisa aceita uma lista de regiões autorizadas. O coordenador escolhe a menos usada
  recentemente e registra a escolha na tarefa e no handoff.

## Análise do sistema publicado

O app foi aberto em `https://nexuxorgs.vercel.app`. A tela pública exige autenticação do proprietário;
não há credenciais disponíveis neste ambiente para validar os fluxos internos no deploy. O console
mostrou uma violação de CSP bloqueando o vídeo em `data:` da tela de autenticação; a política do
servidor foi corrigida com `media-src 'self' data: blob:`.

`https://nexuxorgs.lovable.app` abriu apenas a moldura “Your app will live here”, sem aplicação
publicada. A validação funcional foi feita no código local e no build. A chave de Google Places citada
na especificação como existente em Production não foi inspecionada nem validada por uma busca real
autenticada.

## Publicação e acesso

- O commit normal `7d45767` foi enviado ao `main` do GitHub sem force push, rebase, amend ou squash.
- O deploy público `https://nexuxorgs.vercel.app` foi aberto e analisado. A sessão do proprietário já
  estava ativa em AAL2. Após o push, a página ainda servia a versão antiga; não há confirmação de
  deployment automático no Vercel e não há token/CLI configurado neste ambiente para forçar o deploy.
- `https://nexuxorgs.lovable.app` abriu apenas a moldura “Your app will live here”, sem aplicação
  publicada.
- A senha informada não foi gravada em arquivo, log ou commit.

Sobre remover o Google Authenticator: a sessão atual do navegador está em AAL2 e a política
`nexus_workspaces` do Supabase exige `aal2`. Desativar apenas o fator ou o check do cliente faria o
login entrar em AAL1, mas o workspace seria recusado pela RLS. A remoção segura exige também uma
migração de política no Supabase e acesso administrativo; nada foi alterado no banco. O MFA foi
mantido para não bloquear o acesso aos dados.

## Testado

- `tsc --noEmit`: sem erros.
- `vite build`: concluído com sucesso (cliente, SSR e Nitro/Vercel).
- ESLint nos arquivos alterados: zero erros e zero avisos novos.
- 29 testes passando:
  - 12 testes de agentes/orquestração e aparência;
  - 11 testes de sincronização/workspace;
  - 6 testes financeiros.
- Testes novos cobrem rotação de regiões e preservam os testes anteriores de autorização, delegação,
  aprovação, bloqueio, retomada, pausa, encerramento, reunião, custo e deduplicação.

A verificação visual em navegador autenticado não foi executada neste ambiente porque não há
credenciais Supabase configuradas; a interface foi validada por build, tipos, lint e regras
responsivas/motion no CSS. As quatro capturas `nexus-v3-*`, incluindo o criador de agentes, foram
usadas como direção de composição.

## Dependências externas e limitações reais

- **Google Places:** a variável `GOOGLE_PLACES_API_KEY` foi confirmada no projeto Vercel `nexuxorgs`, com alvo **Production**. Há deploys de produção posteriores ao cadastro da variável. O valor da chave não foi lido e uma busca autenticada ainda não foi executada; Preview, Development e outros ambientes não foram confirmados. A frase anterior era uma dependência genérica, não evidência de chave ausente.
- **Evolution API v2 / Baileys:** requer `EVOLUTION_API_URL`, `EVOLUTION_API_KEY` e
  `EVOLUTION_INSTANCE`. O endpoint de envio continua fechado por `assertDurableOutboundPolicy()`.
  Faltam reserva atômica, webhook autenticado, deduplicação de status, estado da instância/QR e limites
  por conta. Configurar credenciais não libera envio.
- **Biblioteca de aparência:** a aparência escolhida é persistida no perfil do agente (workspace);
  os “visuais favoritos” ficam no `localStorage` deste aparelho e não são sincronizados entre
  dispositivos. A arte é vetorial original em SVG/CSS; não há sprite sheets raster externos.
- **Repositório isolado, preview, runner de testes e publicação de demos:** não implementados. Os
  agentes bloqueiam em vez de declarar sucesso.
- **LLM:** não conectado. O motor é determinístico; prompts versionados são registrados, mas não
  executam um modelo.
- **Worker durável:** o executor ainda roda no navegador enquanto o app está aberto e visível. A fila é
  persistida no workspace e usa Web Locks entre abas, mas não sobrevive como worker de servidor.
- **Histórico Git:** nenhum comando de reescrita, amend, rebase, squash ou force push foi executado.

## Como desbloquear a próxima etapa — Evolution API depois

O WhatsApp automático não é pré-requisito para avançar. O endpoint permanece fechado até existir política durável de envio. Até lá, o sistema pode preparar oportunidades e conversas para revisão e contato manual.

| Ordem  | Ação                                                                                                                                                                                                         | Resultado verificável                                                                                |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| 1      | Usar a chave já presente em Production; testar uma pesquisa autenticada nesse deploy. Se o uso ocorrer em Preview ou Development, verificar se a variável também está disponível no ambiente correspondente. | Uma pesquisa pequena retorna dados reais e importa oportunidades sem duplicatas.                     |
| 2      | Permitir cadastro/importação manual de oportunidades para operar enquanto a chave não estiver disponível.                                                                                                    | Oportunidade criada com fonte registrada aparece no Kanban e pode ser analisada sem Google Places.   |
| 3      | Migrar fila, autorização diária, reserva, aprovação e eventos para operações transacionais no servidor; usar worker agendado ou workflow durável.                                                            | A tarefa continua após fechar a aba, retoma após falha e respeita **Parem** e idempotência.          |
| 4      | Conectar um modelo de IA no servidor com orçamento, prompts versionados, saída estruturada e ferramentas permitidas.                                                                                         | Uma tarefa de análise ou rascunho produz resultado real auditado; falhas não viram sucesso fictício. |
| 5      | Criar ambiente isolado para código de demonstrações, runner de testes, preview e revisão independente.                                                                                                       | Uma demo gera build, evidência visual, relatório de testes e URL revisada antes da publicação.       |
| Depois | Implementar Evolution API, webhook, consentimento durável e reserva atômica de envio.                                                                                                                        | Mensagens só saem após todas as verificações e têm status conciliado.                                |

O repositório não contém `.env` ou `.env.local` locais; a Vercel contém a variável privada no ambiente de produção. **Não criar outra chave.** Se uma tela de Preview, Lovable ou ambiente local acusar ausência, verificar a configuração desse ambiente específico. O plano técnico detalhado está em `OPENCODE_REFORMULACAO_NEXUS.md`, na seção **Ordem de desbloqueio sem Evolution API**.
