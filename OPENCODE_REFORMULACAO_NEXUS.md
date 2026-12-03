# Reformulação do Nexus — especificação de implementação para OpenCode

**Data:** 02/12/2026  
**Projeto:** `D:\nexuxorgs`  
**Objetivo:** evoluir o Nexus para um escritório virtual de agentes que pesquisa oportunidades, acompanha clientes, produz demonstrações e coordena entregas. A nova direção visual mantém a identidade do Nexus e dá protagonismo ao escritório animado.

## Como usar este arquivo no OpenCode

Abra a raiz do repositório no OpenCode e envie:

> Leia `AGENTS.md` e `OPENCODE_REFORMULACAO_NEXUS.md`. Inspecione o código antes de editar. Implemente a reformulação por etapas, validando cada fluxo real. Use as quatro imagens `nexus-v3-*` como direção de arte para as novas telas, preservando a logo e a paleta preta, branca e azul do Nexus. Mantenha o histórico Git publicado. Informe o que foi implementado, o que foi testado e o que depende de credenciais ou serviços externos.

O OpenCode lê `AGENTS.md` automaticamente; este arquivo de especificação deve ser citado explicitamente na conversa. [Documentação do OpenCode](https://opencode.ai/docs/instructions/). O `AGENTS.md` existente contém uma restrição importante da integração com Lovable: **não reescrever commits já publicados, não fazer force push nem rebase/amend/squash em histórico publicado**.

## 1. Regra visual principal

Esta captura representa a estética que deve ser preservada:

![Interface atual do Nexus](docs/conceitos/interface-atual-referencia.png)

Tratar a captura como referência da **identidade e da moldura do produto**. A composição interna das novas telas pode evoluir. Manter:

- logo original em `public/icons/brand-mark-white.png` e sua aplicação no topo da barra lateral;
- fundo quase preto, cartões escuros com bordas discretas, cantos arredondados e contraste confortável;
- tipografia clara, títulos fortes, texto secundário discreto e detalhes azuis já usados no produto;
- item ativo da barra lateral em cápsula clara; barra superior compacta; área de conteúdo centralizada;
- componentes e tokens existentes em `src/styles.css` como ponto de partida, sem trocar a paleta global nem redesenhar as telas de projetos, clientes e financeiro sem necessidade.

O escritório em estilo de jogo deve ser o destaque de uma **área própria dentro do Nexus**. O restante do sistema continua sendo software de gestão. Não substituir a logo, não aplicar verde limão como nova cor predominante e não copiar sprites ou elementos de Habbo Hotel. Usar salas isométricas e personagens pequenos com arte original.

### Nova direção visual — Nexus v3

As quatro prévias abaixo **substituem as imagens `design-v2-*` rejeitadas**. A proposta combina a moldura reconhecível do Nexus com composição editorial, mais espaço para o conteúdo importante e arte isométrica aconchegante. A navegação, os controles e os dados continuam legíveis e operacionais. Nomes, contagens, mensagens, datas, links e estados nas imagens são **ilustrativos**; a implementação deve exibir apenas dados reais. A logo final deve usar `public/icons/brand-mark-white.png`, nunca um recorte da imagem gerada.

**Escritório virtual — tela principal da operação:** mapa grande de cinco salas conectadas, personagens pequenos com estados visíveis, equipe e decisões em uma coluna compacta, atividade recente em faixa inferior. A arquitetura escura e o azul do produto continuam; madeira, plantas e luz quente ficam **dentro da cena** para dar vida ao escritório.

![Conceito v3 do escritório virtual](docs/conceitos/nexus-v3-escritorio.png)

**Pipeline comercial:** Kanban com colunas claras, cartões densos mas legíveis e ficha lateral persistente para a oportunidade selecionada. Consentimento, conversa, demonstração e próxima ação ficam juntos na ficha. A seleção usa contorno azul; o restante não compete com o conteúdo.

![Conceito v3 do pipeline comercial](docs/conceitos/nexus-v3-pipeline.png)

**Equipe e editor de agentes:** visualização da hierarquia em organograma, com os mesmos avatares do escritório; ficha lateral para cargo, superior, sala, estado, ferramentas, limites e instruções. A aba Editor abre o criador de personagens e os formulários completos para configurar os perfis. Os avatares são lúdicos; permissões e limites são tratados com clareza de ferramenta profissional.

![Conceito v3 da equipe de agentes](docs/conceitos/nexus-v3-equipe.png)

**Criação e personalização:** fluxo em três passos — modelo inicial, aparência e função. O usuário escolhe um visual pronto, combina características do personagem e vê a prévia no escritório antes de configurar cargo, comportamento e ferramentas.

![Conceito v3 do criador de agentes](docs/conceitos/nexus-v3-criador-agente.png)

#### Regras de composição para o OpenCode

- Manter a barra lateral com largura próxima à atual e item ativo em cápsula clara. Não destacar dois itens como ativos ao mesmo tempo.
- Preservar a barra superior compacta e a logo original. O conteúdo das novas rotas pode usar títulos maiores, ritmo editorial e uma grade própria, como nas prévias.
- Estabelecer hierarquia visual: título e ação principal; conteúdo dominante; coluna de contexto; atividade ou resumo discreto. Evitar repetir uma fileira de cartões de métricas em todas as telas.
- Usar azul para ação principal, foco, seleção e links. Verde serve apenas a estados positivos; âmbar apenas a alertas ou urgência. Madeira, plantas e luz quente ficam na arte do escritório.
- Usar bordas finas, cartões escuros e sombras contidas. Evitar neon, gradientes chamativos, vidro translúcido em excesso e personagens decorativos fora do escritório ou da equipe.
- Tratar as imagens como **direção de arte**, não como especificação literal de pixels, textos ou dados. Implementar layout responsivo e estados vazios antes de polir a animação.
- Preservar o Painel financeiro atual; adicionar um acesso ao escritório sem remover os resumos de receita, projetos, fluxo de caixa e atenção.
- Dados vazios devem usar os mesmos estados vazios discretos da captura, nunca números ou atividades inventados para preencher a tela.

#### Detalhes para transformar a direção de arte em interface

- Criar uma escala tipográfica com títulos de página mais expressivos apenas nas novas áreas. Escolher a fonte após testar acentos em português, números, legibilidade e desempenho. Corpo de texto e controles seguem a tipografia funcional do Nexus.
- Construir a cena como camadas e salas navegáveis, com sprites originais e estados ligados ao motor. Exportar arte em resolução adequada para telas densas; não usar a prévia gerada como imagem fixa da aplicação.
- Salas devem ter personalidade visual sem perder clareza: Comando como ponto de reunião, Prospecção com pesquisa, Estúdio com telas de design e código, Qualidade com testes e Pausa como ambiente de descanso.
- No pipeline, manter cabeçalhos e ações acessíveis durante rolagem horizontal. A ficha do cliente vira painel lateral no desktop e tela/drawer no celular. Arrastar cartão é opcional; sempre oferecer ação por teclado/menu para mudar etapa.
- Na equipe, usar o organograma como uma visualização, com lista alternativa pesquisável. A ficha selecionada deve revelar permissões e limites reais; nenhum texto ilustrativo do mockup vira padrão de execução.
- No criador, mostrar a mesma identidade visual em cartão, organograma e escritório. A prévia frontal/lateral/traseira deve corresponder ao sprite que aparecerá nas animações.
- O botão de iniciar operação deve refletir autorização diária real. Com a operação parada, mostrar estado de espera e nenhum avatar em trabalho; com dados vazios, mostrar salas preparadas e orientação para criar agentes.

**Referências consultadas:** [salas e planta no Habbo](https://help.habbo.com/hc/en-us/articles/360011512640-Rooms) para a ideia de navegação espacial; [padrões de painéis de trabalho](https://mobbin.com/explore/web/screens/work-dashboard) e [Kanban em produtos reais](https://mobbin.com/explore/web/screens/dashboard-layout) para hierarquia e leitura. Criar composição, arte e componentes originais, sem reproduzir peças desses produtos.

### Organização da navegação

1. Preservar o **Painel** como entrada principal, com o resumo financeiro e operacional visto na captura. O painel legado está em `src/routes/overview.tsx` e deve voltar a ser o destino principal, se a rota atual tiver sido substituída.
2. Criar **Escritório virtual** como aba própria, com acesso pela mesma barra lateral e sem substituir o Painel.
3. Manter Projetos, Portfólio, Tarefas, Clientes, Prospecção, Financeiro, Orçamentos, Agenda, Arquivos e Configurações.
4. Exibir **Editor** como subitem de **Agentes** e **Pipeline** como aba interna de **Prospecção**. Manter o menu compacto, o comportamento recolhido e a versão móvel.

## 2. Experiência do escritório virtual

### Salas

| Sala       | Agentes                                                         | Atividade exibida                             |
| ---------- | --------------------------------------------------------------- | --------------------------------------------- |
| Comando    | Coordenador geral e líderes                                     | Plano do dia, delegação e reuniões            |
| Prospecção | Pesquisador, qualificador e relacionamento                      | Busca, análise, contato e acompanhamento      |
| Estúdio    | Produto, designer sênior, arquiteto, desenvolvedor e automações | Briefing, design, construção e preview        |
| Qualidade  | Segurança e testes                                              | Revisão independente e liberação técnica      |
| Pausa      | Agentes sem tarefa ativa                                        | Estado de descanso, sem consumo desnecessário |

### Comportamento dos personagens

- Cada personagem representa um agente cadastrado; o nome, nível e sala vêm de dados reais.
- A animação reflete estados persistidos: `sleeping`, `available`, `working`, `in_meeting`, `awaiting_approval`, `blocked` e `paused`.
- Ao receber tarefa, o personagem caminha até sua mesa. Em reunião, caminha até a mesa compartilhada. Sem tarefa, vai para a área de pausa e pode dormir.
- **Nunca mostrar “trabalhando” sem execução real registrada.** A animação é uma visualização do motor, não uma simulação de produtividade.
- Ao clicar em agente, abrir ficha com missão, responsável superior, ferramentas permitidas, custo, bloqueios e histórico.
- Oferecer redução de movimento e versão estática acessível. Em telas pequenas, trocar o mapa grande por salas empilhadas com os mesmos estados.

## 3. Hierarquia e editor de agentes

Estrutura inicial: proprietário → coordenador geral → líderes de Prospecção, Produto e Design, Tecnologia e Qualidade → especialistas. O catálogo inicial está em `src/lib/agents/catalog.ts`; a tela atual de orquestração está em `src/routes/agents.tsx`.

O editor já iniciado em `src/routes/agent-editor.tsx` deve permitir:

- criar, editar, duplicar, desativar e arquivar perfis;
- definir nome, cargo, nível, especialidade, superior, sala, instruções, ferramentas e limites de custo/tempo/tentativas;
- mostrar claramente se o perfil é **rascunho**, **pronto**, **ativo**, **pausado** ou **bloqueado**;
- impedir autoaprovação, ciclos de hierarquia e concessão de ferramentas além das capacidades verificadas;
- versionar alterações relevantes e mostrar quem editou, quando e quais permissões mudaram.

### Criador de personagem e modelos prontos

O botão **Novo agente** abre um fluxo guiado, com salvamento de rascunho e retorno à etapa anterior:

1. **Modelo:** escolher um arquétipo visual original, como Estrategista, Criativo, Analista ou Especialista, ou começar em branco. Cada cartão mostra corpo inteiro, três traços de estilo e um exemplo de sala. O modelo visual é uma base editável, não define permissões.
2. **Aparência:** personalizar tom de pele, rosto, cabelo, roupa, acessórios e cores do personagem. Mostrar prévia em tamanho real, frente/lado/costas, além de uma cena curta no escritório. Oferecer combinações prontas para acelerar a criação, desfazer/redefinir escolhas e nomear a aparência salva.
3. **Função e comportamento:** definir nome, cargo, nível, superior, sala, especialidade, estilo de comunicação, instruções, ferramentas, tipos de tarefa e limites. Oferecer modelos de função separados dos modelos visuais, como pesquisador, atendimento, designer, desenvolvedor, segurança e líder. Exibir claramente quais campos vieram do modelo e quais foram alterados.
4. **Revisão:** mostrar cartão final com avatar, posição na hierarquia, sala, resumo do comportamento e permissões. Salvar como rascunho. Ativar apenas quando handler, ferramentas, testes e aprovações exigidas estiverem válidos.

**Características configuráveis:** o estilo de comunicação deve usar opções claras, por exemplo formalidade, concisão, iniciativa e tom, com prévia de uma resposta simulada. Esses campos geram instruções versionadas e inspecionáveis; não substituem as regras de segurança nem autorizam ações externas. Evitar traços vagos como “faz tudo sozinho” ou “nunca erra”.

**Biblioteca de aparência:** guardar `presetId`, versão do conjunto de sprites e escolhas de camadas como dados estruturados ligados ao `agentId`. Reutilizar sprites originais em estados de caminhar, trabalhar, reunir e descansar; manter consistência entre frente, lado e costas. Se um acessório não tiver quadros para todos os estados, ocultá-lo na prévia ou impedir a seleção até completar a arte. Permitir duplicar a aparência de outro agente e salvar visuais favoritos sem copiar cargo ou privilégios.

**Acessibilidade e privacidade:** controles com nomes legíveis, seleção por teclado, descrição textual do avatar, opção de reduzir movimento e variedade de tons de pele, cabelos, roupas e acessórios. Não gerar personagens a partir de foto de pessoas reais sem autorização. A paleta do aplicativo continua a mesma; as cores adicionais ficam restritas aos personagens e à arte das salas.

**Estado atual:** perfis existentes podem ser editados e ferramentas podem ser restringidas; perfis novos são salvos como rascunho no workspace. O motor atual é determinístico e ainda não usa o texto do prompt para executar um modelo de IA. Para ativar um novo perfil, implementar o vínculo explícito entre cargo, tipos de tarefa, handler, ferramentas e testes. Não mostrar um agente novo como ativo antes disso.

## 4. Operação diária

1. O proprietário autentica e diz **“podem iniciar”** ou usa o botão de autorização.
2. A autorização vale apenas para o dia local. O coordenador monta o plano a partir de dados reais e orçamento configurado.
3. Líderes recebem tarefas pequenas com entrada, critérios de aceite, dependências e limite de custo.
4. Ações externas exigem as aprovações definidas na política. Todo resultado possui evidência e evento de auditoria.
5. **“Parem”** pausa novas reservas e ações externas imediatamente; o histórico permanece.
6. No encerramento, o sistema cria um resumo de resultados, falhas, bloqueios, gastos e próximas ações.

**Limite técnico atual:** a fila é persistida no workspace, mas o executor roda no navegador enquanto o app está aberto e visível. Para operação realmente autônoma após a autorização, mover a execução para um worker durável no servidor, com retomada após falha e verificação da autorização antes de cada ação externa.

## 5. Pesquisa de clientes e Kanban

O pesquisador usa Google Places com chave no servidor, campos mínimos, orçamento e deduplicação por `placeId`, telefone, domínio e nome + endereço. Pode pesquisar empresas **com ou sem site**, pois o serviço oferecido pode ser site, sistema, automação, design ou melhoria de segurança.

O coordenador poderá escolher uma região de modo rotativo ou aleatório **dentro de uma lista de regiões autorizadas**. Registrar a região escolhida, a data, o custo e o motivo; evitar repetir a mesma busca sem necessidade. O formulário atual usa uma região fixa, portanto a lista e a seleção automática ainda precisam ser implementadas.

O Kanban já existe em `/prospecting?tab=pipeline`. Evoluir o fluxo para:

`Novo → Em análise → Qualificado → Contato autorizado → Em conversa → Demonstração → Proposta → Fechado / Sem fit`

Cada cartão deve mostrar empresa, região, segmento, presença de site, serviço sugerido, fonte, agente responsável, autorização de contato, última interação, próximo passo e link da demonstração. Permitir filtros, busca e movimentação no desktop e no celular. Preservar histórico ao mudar de etapa. O campo `demoUrl` já registra uma URL HTTPS na ficha; a criação e publicação da demonstração ainda não estão automatizadas.

## 6. WhatsApp automático com Evolution API v2 / Baileys

**Modo escolhido pelo proprietário:** WhatsApp Web/Baileys por meio da Evolution API. O adaptador REST foi preparado em `src/lib/agents/integrations.ts`. Configuração prevista, sempre no servidor:

```dotenv
EVOLUTION_API_URL=
EVOLUTION_API_KEY=
EVOLUTION_INSTANCE=
```

Não guardar chave no navegador, no prompt de um agente ou no JSON do workspace. Implementar tela de estado da instância (conectada, desconectada, aguardando QR, restrita), com QR apenas por fluxo autenticado e acesso do proprietário. Receber respostas e mudanças de status por webhook autenticado, deduplicado e auditável.

### Condições para qualquer envio automático

1. Autorização diária ainda válida e fila não pausada.
2. Prospect com consentimento registrado (`granted`), data e fonte; sem `optOutAt`.
3. Telefone normalizado, destinatário e conteúdo vinculados à aprovação exata.
4. Modelo de mensagem versionado, texto contextual e honesto; o agente deve se apresentar como assistente do Nexus quando apropriado e transferir negociação sensível ao proprietário.
5. Reserva **atômica no servidor** antes da chamada externa, com chave de idempotência, trava por instância e limite operacional configurável. Não tratar nenhum número de mensagens por dia como “seguro”.
6. Parar após recusa, pedido de não contato, erro de autenticação, desconexão, restrição ou resultado incerto. Não repetir automaticamente um envio de resultado incerto.
7. Registrar ID retornado pela Evolution API, status posterior do webhook, custo, horário e vínculo com o cartão do Kanban.

**Estado atual:** o endpoint de envio permanece intencionalmente fechado por `assertDurableOutboundPolicy()`. Configurar as três variáveis não libera mensagens. Faltam reserva atômica, verificação durável de consentimento/aprovação, estado da instância, webhooks e limites de conta. O botão `wa.me` atual continua sendo o caminho manual assistido.

### Evidências da pesquisa comunitária

- A [Evolution API](https://github.com/evolution-foundation/evolution-api) oferece conexão Baileys baseada em WhatsApp Web; é diferente da conexão Cloud API oficial.
- Há [relato de restrição após mensagens em lote no Baileys](https://github.com/WhiskeySockets/Baileys/issues/2850) e [relato de restrição em instância Evolution Baileys com atendimento reativo](https://github.com/evolution-foundation/evolution-api/issues/2693).
- O projeto aberto [baileys-antiban](https://github.com/kobie3717/baileys-antiban) oferece ritmo, pausa e alertas, mas declara que **não garante** impedir bloqueios. Atrasos aleatórios, indicador de digitação e variação de texto não devem ser apresentados como proteção confiável.
- Portanto, priorizar conversas esperadas, consentimento, relevância, acompanhamento de respostas e parada imediata. Não construir mecanismo para disfarçar campanhas em massa ou contornar restrições.

## 7. Conversa, demonstração e entrega

Quando um cliente demonstra interesse, o agente de relacionamento registra necessidades e encaminha ao analista de soluções. A equipe escolhe o serviço adequado, cria escopo pequeno e gera uma demonstração personalizada com **dados fictícios**, sem copiar conteúdo protegido nem usar credenciais do cliente. O designer sênior revisa a interface; segurança e testes revisam a implementação; o coordenador libera a apresentação.

Cada demonstração deve ter repositório e ambiente isolados, prazo de expiração, versão, URL HTTPS e vínculo com a oportunidade. O agente só compartilha o link depois da revisão e da autorização de contato. Registrar resposta do cliente no Kanban e abrir proposta quando houver interesse.

**Hospedagem:** preview e deploy automatizado ainda não estão implementados. O [plano Hobby da Vercel](https://vercel.com/docs/plans/hobby) é para uso pessoal não comercial; demonstrações feitas para conquistar clientes são uso comercial. Usar plano Vercel apropriado ou hospedagem que permita esse uso, com orçamento e aprovação antes de publicar.

### Ordem de desbloqueio sem Evolution API

**A Evolution API fica para a última fase.** Sua ausência não deve impedir o expediente, o Kanban, a pesquisa autorizada, a criação de rascunhos, a análise de projetos ou a preparação de demonstrações. Contato por WhatsApp permanece manual e supervisionado até que o canal seja implementado. Não marcar um envio como automático ou concluído sem resposta real da integração.

1. **Pesquisa:** a variável `GOOGLE_PLACES_API_KEY` já está cadastrada no projeto Vercel `nexuxorgs` para **Production**, com deploys posteriores à configuração; **não criar outra chave**. Testar uma pesquisa autenticada no deploy de produção para confirmar permissões, resposta, deduplicação e custo. Se a tela usada estiver em Preview, Lovable ou desenvolvimento local, verificar a variável nesse ambiente específico, pois a configuração de Production não o abastece automaticamente. O valor da chave não foi inspecionado. Enquanto uma busca real não for possível, permitir cadastro/importação manual de oportunidades no Kanban, com fonte e consentimento separados. [Documentação da Vercel sobre ambientes](https://vercel.com/docs/environment-variables).
2. **Execução fora do navegador:** migrar autorização diária, tarefas, reservas, execuções, aprovações e eventos de auditoria para persistência transacional no servidor. O JSON em `nexus_workspaces` e o Web Lock do navegador não bastam como fila de worker. Usar o Supabase já presente como armazenamento transacional, com isolamento por proprietário e política RLS; um worker agendado ou [Workflow da Vercel](https://vercel.com/docs/workflows) processa passos curtos. Antes de cada passo externo, conferir autorização do dia, pausa, orçamento e chave de idempotência. Fechar a aba não pode interromper o trabalho já autorizado; **Parem** deve impedir novos passos.
3. **IA real:** ligar os prompts versionados a um provedor de modelo pelo servidor, com orçamento, saída estruturada, lista fechada de ferramentas e registro de entrada/saída. Manter o motor determinístico para estado, permissões, aprovações e transições; usar o modelo para pesquisa interpretativa, análise, texto, escopo, design e código. Um perfil novo só executa após ter handler/ferramentas/testes válidos. Sem credencial ou modelo configurado, mostrar capacidade indisponível, não simular inteligência.
4. **Demonstrações:** criar repositório e ambiente isolados por oportunidade, executar build/testes e capturar preview real. Código produzido por agente deve rodar em isolamento, por exemplo [Vercel Sandbox](https://vercel.com/docs/sandbox), sem credenciais de produção. Revisão de design, testes e segurança usa evidências do preview; publicação externa exige aprovação e hospedagem que permita uso comercial. Registrar URL, versão e expiração no prospect.
5. **Evolution API depois:** só implementar conexão, webhook, fila de envio, consentimento durável e limites por instância quando as fases acima estiverem estáveis. Manter `assertDurableOutboundPolicy()` fechando o endpoint até a política de envio ser realmente aplicada no servidor.

**Critério de progresso:** cada fase deve terminar com um fluxo real observado, não apenas com variáveis preenchidas ou cartões visuais. Configurar uma chave não significa que pesquisa, IA ou envio estejam prontos; validar resultado, custo, falha, retomada e auditoria.

## 8. Plano de implementação para o OpenCode

### Etapa A — reconciliar a interface com a captura

- Inspecionar `src/routes/index.tsx`, `src/routes/overview.tsx`, `src/components/app-sidebar.tsx` e `src/styles.css`.
- Restaurar o Painel como entrada principal e disponibilizar Escritório virtual em rota própria, preservando dados e links existentes.
- Manter logo, paleta, navegação e componentes fundamentais da captura. Usar as quatro imagens `nexus-v3-*` como direção visual para as novas rotas, nunca como fonte de dados nem como exigência de copiar cada pixel.
- Fazer o Escritório ocupar uma aba própria, com cena ampla, equipe e decisões à direita e atividade abaixo. Aplicar a mesma linguagem editorial ao Kanban e à visão de Equipe; o formulário do Editor continua objetivo e acessível.
- Validar layout desktop e móvel, contraste e navegação por teclado.

### Etapa B — escritório animado ligado aos dados

- Criar cena isométrica modular com arte original, salas e personagens.
- Associar personagem ao `agentId` e estado persistido; animar apenas eventos reais.
- Integrar reunião, pausa, bloqueio, aprovação e tarefa atual à cena e às fichas.
- Garantir modo de movimento reduzido e fallback estático.

### Etapa C — completar editor e motor de agentes

- Continuar `src/routes/agent-editor.tsx` e `src/lib/agents/definitions.ts`.
- Criar o fluxo Modelo → Aparência → Função → Revisão, com modelos visuais e funcionais independentes, prévia fiel do sprite e salvamento de rascunho.
- Persistir aparência estruturada por `agentId` e produzir animações consistentes para caminhar, trabalhar, reunir e descansar antes de exibir um visual como disponível.
- Validar hierarquia, versões, trilha de alterações e permissões no servidor.
- Criar procedimento de ativação de perfis novos somente após handler, ferramentas e testes existirem.
- Se adicionar LLM, conectar prompts versionados a execuções reais, com isolamento de dados e orçamento.

### Etapa D — prospecção e pipeline

- Criar lista de regiões permitidas e escolha auditável pelo coordenador.
- Incluir etapa Demonstração no modelo e migrar dados anteriores sem perda.
- Ligar pesquisa, qualificação, contato, resposta, demo e proposta ao mesmo histórico do prospect.

### Etapa E — worker durável e IA real

- Migrar autorização, reservas, tarefas, execuções e aprovações do JSON do navegador para operações atômicas no servidor.
- Criar worker com retomada, idempotência, orçamento e checagem de autorização diária antes de cada passo externo.
- Conectar modelo pelo servidor para tarefas delimitadas, mantendo validações determinísticas, prompts versionados e evidências.
- Testar fechamento do navegador, retomada após falha, pausa global e execução única de cada tarefa.

### Etapa F — criação de demos e publicação

- Gerar escopo a partir da conversa, criar projeto isolado, construir demo e executar revisão independente.
- Publicar apenas em hospedagem permitida para uso comercial e após aprovação.
- Salvar URL, versão, data e evidências no cartão; preparar mensagem de apresentação contextual.

### Etapa G — Evolution API, quando o proprietário decidir configurar

- Implementar reserva atômica e idempotente no servidor antes de abrir o endpoint de envio.
- Implementar estado da instância, QR autenticado, webhook autenticado, deduplicação e reconciliação de status.
- Criar fila por instância com limites configuráveis, pausa global e parada por erro/restrição.
- Testar com ambiente e número próprios antes de habilitar envio real. Não enviar a clientes durante testes.

## 9. Critérios de aceite

- A captura atual continua reconhecível: mesma logo, mesma paleta e mesma estrutura principal.
- Painel, Projetos, Clientes, Prospecção e Financeiro existentes continuam funcionando.
- Cada estado visual de agente corresponde a evento e execução persistidos.
- Um perfil novo não recebe tarefas até sua capacidade ser ligada e testada.
- Sem autorização diária, consentimento, aprovação ou instância válida, **nenhuma mensagem externa sai**.
- Repetir a mesma tarefa não gera mensagem duplicada, inclusive após falha ou reinício.
- Opt-out, pausa e encerramento impedem novas ações externas imediatamente.
- Um cartão mostra o histórico completo da oportunidade e o link de uma demo revisada.
- Demonstrações não contêm dados reais sensíveis e não são publicadas em plano pessoal não comercial.
- Build, testes relevantes, lint e verificação visual desktop/móvel passam antes da entrega.

## 10. Regras de execução no repositório

- Preservar alterações já existentes no workspace e o histórico conectado ao Lovable. Não fazer force push, rebase, amend ou squash de commits publicados.
- Não marcar integrações, demos ou agentes como ativos com base em dados simulados.
- Manter segredos somente no servidor; não commitar `.env` com valores reais.
- Fazer mudanças pequenas e verificáveis, com migração de dados quando alterar modelos persistidos.
- Ao concluir cada etapa, registrar arquivos alterados, testes executados, limitações reais e próxima dependência externa.
