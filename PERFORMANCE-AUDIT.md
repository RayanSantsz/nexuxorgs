# Auditoria de performance — Nexus

Data da análise: 17/09/2026

## Escopo

Análise estática do front-end, build de produção, tela de autenticação, carregamento remoto do Supabase, busca de estabelecimentos, divisão de rotas e riscos de regressão em desktop/mobile.

Nenhuma alteração de infraestrutura, ambiente de produção ou banco remoto foi feita nesta auditoria.

## Baseline observado

### Build de produção

- Build Vite/TanStack/Nitro concluído com sucesso.
- CSS principal: aproximadamente 134 KB minificado, 21,6 KB gzip.
- Principal bundle da aplicação: aproximadamente 536 KB minificado, 158 KB gzip.
- Bundle da autenticação no SSR: aproximadamente 40,8 KB minificado, 8,1 KB gzip.
- Cena 3D: aproximadamente 1,35 MB como arquivo separado.
- Runtime Spline: aproximadamente 5,08 MB minificado, 1,19 MB gzip, carregado de forma dinâmica somente no desktop.
- WASM de física do Spline: aproximadamente 1,57 MB, carregado apenas pelo runtime 3D.
- Rotas são separadas em chunks; por exemplo, Prospecção tem aproximadamente 38 KB e Financeiro aproximadamente 13 KB.

### Integridade e segurança

- TypeScript: aprovado com `npx tsc --noEmit`.
- ESLint: aprovado sem erros. Permanecem 17 avisos preexistentes de Fast Refresh em arquivos que exportam componentes e constantes juntos.
- Auditoria de dependências: zero vulnerabilidades informadas pelo `npm audit --audit-level=moderate`.
- Verificação de whitespace/diff: aprovada.
- A hidratação remota inicial usa consultas paralelas e limites explícitos, sem consulta dentro de renderizações ou loops de componentes identificada nesta análise.

### Interface de autenticação

- Desktop validado visualmente em viewport de aproximadamente 1569 × 958.
- `scrollWidth` e `scrollHeight` ficaram iguais ao viewport, sem scroll vertical ou horizontal.
- Cadastro e login permanecem no mesmo quadro, com o formulário proporcional.
- A cena 3D não é carregada em telas menores que 1024 px.
- O robô ocupa o painel visual sem criar uma camada preta adicional ou scroll próprio.

## Correções aplicadas

1. A cena 3D deixou de ser embutida em base64 no bundle da autenticação e passou a ser servida como asset separado. Isso reduz o JavaScript inicial e mantém o carregamento sob demanda.
2. O layout desktop da autenticação foi ajustado para conter o formulário dentro do viewport, sem overflow interno.
3. As regras de redução de escala para telas desktop baixas foram limitadas a breakpoints de desktop; elas não afetam mais o mobile.
4. O formulário mantém campos e botões acessíveis, sem reduzir o tamanho de toque em telas pequenas.

## Pontos de atenção encontrados

### Alto impacto

- O runtime Spline é pesado. Ele não deve ser carregado em mobile nem em páginas internas. A autenticação já impede o carregamento em telas menores; o próximo passo ideal é também garantir que ele seja pré-carregado somente após o primeiro paint no desktop.
- A hidratação inicial carrega várias tabelas em paralelo. Isso evita a lentidão de chamadas sequenciais, mas ainda pode transferir dados demais para contas grandes. A evolução recomendada é trocar o carregamento inicial completo por consultas por tela ou paginação.

### Médio impacto

- O build ainda alerta sobre módulos Draco/WASM do runtime Spline que não podem ser resolvidos durante o build. O fallback atual funciona no navegador, mas esses assets devem ser revisados no pipeline de publicação para evitar falha em uma CDN mais restritiva.
- Há avisos de chunks grandes causados principalmente pelo runtime 3D e dependências da aplicação. A divisão por rota já está ativa; não é recomendado misturar o runtime 3D ao bundle inicial.
- A busca de prospecção tem limite e rate limit no servidor. O próximo ganho seria cache curto por consulta normalizada, preservando isolamento por usuário e evitando chamadas repetidas.

### Baixo impacto

- Os avisos de Fast Refresh podem ser eliminados separando constantes/utilitários de arquivos que exportam componentes. Eles não afetam o build de produção.
- A lista de resultados da prospecção pode receber virtualização somente se o limite de resultados aumentar significativamente. Com o limite atual, a complexidade adicional não é necessária.

## Plano recomendado

### Fase 1 — concluída

- Corrigir overflow e responsividade da autenticação.
- Separar a cena 3D do JavaScript inicial.
- Validar TypeScript, lint, build, dependências e DOM.

### Fase 2 — próxima implementação segura

- Instrumentar FCP, LCP, INP e tamanho real transferido no navegador de produção.
- Medir tempo e volume de cada consulta Supabase com logs agregados, sem registrar dados de clientes.
- Adicionar cache curto e seguro para buscas repetidas de estabelecimentos.
- Revisar a estratégia de hidratação para carregar apenas o conjunto necessário à tela atual.

### Fase 3 — evolução estrutural

- Paginar clientes, tarefas, transações, arquivos e atividades.
- Adicionar índices e revisar planos de consulta no Supabase com base nos dados reais.
- Configurar explicitamente os assets Draco/WASM do Spline no processo de publicação.
- Criar um orçamento de performance no CI para impedir regressões de bundle e carregamento.

## Checklist de validação manual

- [x] Cadastro desktop sem scroll vertical/horizontal.
- [x] Login desktop sem scroll vertical/horizontal.
- [x] Robô 3D visível e proporcional.
- [x] Fallback visual mantido quando o runtime 3D falha.
- [x] TypeScript sem erros.
- [x] Lint sem erros.
- [x] Build de produção concluído.
- [x] Dependências sem vulnerabilidades moderadas ou superiores.
- [ ] Medir Web Vitals em ambiente publicado.
- [ ] Confirmar logs e planos de consulta do projeto Supabase em produção.
