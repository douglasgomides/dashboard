# Acompanhamento semanal

Área interna em `/admin/acompanhamento`. Acesso restrito aos administradores existentes. Mantém revisão, fontes, transcrição, propostas, execução e resultados por cliente.

Na reunião, abra a ficha, confira o período e registre a leitura de leads. Registre decisões em Reuniões ou importe TXT, MD, DOCX, VTT ou SRT. Salve. A IA consulta a revisão atual e as três anteriores e identifica as referências utilizadas. As sugestões entram como propostas e precisam de responsável, prazo e critério de conclusão.

A consulta às fontes usa as funções existentes de Instagram e CRM. Cobertura incompleta e unidades diferentes devem ser conferidas antes de interpretar os números. Os cliques e o conteúdo das publicações só fazem parte da análise quando registrados nas fontes da ficha. O módulo não busca novamente cada publicação ou o Short.io ao abrir a página.

Para usar ClickUp, configure `CLICKUP_API_TOKEN` exclusivamente no servidor, escolha o ID da lista, confirme os campos da ação e salve. O envio registra uma intenção única por ação. Falhas sem confirmação bloqueiam reenvio automático para evitar duplicação. A opção Copiar tarefa inclui objetivo, ação, responsável, critério, fontes e referência interna. A atribuição no ClickUp usa o ID do usuário quando ele está ligado ao cadastro da equipe. A conclusão permanece registrada no sistema onde foi marcada.

A IA reutiliza o provedor do Nexo. Configuração do servidor exige `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` e ao menos uma das chaves de IA existentes. A migração `20261127183304_acompanhamento_revisoes.sql` cria somente duas tabelas e suas políticas. Dados reais das fichas são gravados diretamente no banco e não constam do repositório público.

Validação local cobre datas, fontes, isolamento por papel, edição concorrente e unicidade de envio. O teste de navegador em `tests/e2e/acompanhamento.spec.ts` usa dados fictícios e transporte isolado. O TypeScript geral já apresenta falhas em testes antigos e dependências do worker criativo; a nova área não acrescentou erro de tipagem.

## Relatório semanal em PDF e prévia digital

No topo de Acompanhamento, use Relatório semanal, escolha o período e confira os clientes selecionados. O botão Baixar PDF consolida as fichas salvas em um resumo da carteira, decisões para o Douglas e fichas por cliente, com ações e links. Clientes sem revisão no período permanecem visíveis com aviso. Fichas anteriores são identificadas; revisões futuras não entram no corte. O período das métricas aparece separado da data da revisão.

A equipe preenche o balanço da semana, acertos, problemas, anúncios, cliques e decisão necessária do Douglas. Campos vazios viram pendências explícitas. O relatório não presume desempenho a partir de um campo vazio. O texto já registrado nas fichas antigas é preservado. A geração é solicitada pelo usuário e não coleta dados novos nem faz envio automático. As fontes tipográficas estão incluídas no aplicativo para preservar acentos, setas e números no PDF sem depender de serviços externos.

A leitura visual usa cartões de cobertura e ações vencidas na abertura. Cada cliente recebe um rótulo escrito e uma cor para o balanço informado pela equipe: verde (melhorou), vermelho (piorou), azul (estável), amarelo (revisão pendente) e cinza (sem conclusão). Fichas individuais têm blocos numerados, com acertos e problemas destacados. Cores nunca substituem o texto nem representam uma classificação automática de desempenho.

## Comparar crescimento com a clínica

Em **Acompanhamento → Indicadores**, escolha 7 dias, 30 dias ou um intervalo fechado. Cada janela é comparada com os mesmos dias imediatamente anteriores. A aba mostra os totais, a variação percentual ou em pontos percentuais e a leitura que a equipe pode usar na reunião. Ausência de base fica como dado a confirmar. Quando a base é zero, mostre a diferença absoluta.

**Antes da reunião.** Gabriela confere períodos, Instagram, publicações e Meta Ads. Tráfego valida os cliques no link, impressões e conversas com o mesmo escopo. A recepção confirma as primeiras consultas agendadas para a janela, as realizadas e as vagas oferecidas. O financeiro pode acrescentar a receita recebida dessas consultas, com fonte da confirmação. A equipe revisa o que depende de atribuição ou de uma agenda fora do CRM.

**Durante.** Comece pelas primeiras consultas realizadas e pela disponibilidade da agenda. Se o resultado mudou, identifique o número que se moveu antes dele, faça uma hipótese e escolha o que conferir. Em Reuniões, registre a decisão e as notas. Em Ações, combine tarefa, responsável, prazo, critério de conclusão e próxima checagem. Em Indicadores, anexe o comparativo, salve e copie o link daquela revisão. Para a conversa com o cliente, use a apresentação da aba. O relatório semanal incorpora o comparativo salvo.

**Na checagem seguinte.** Reveja primeiro o que ficou pendente. Para um teste de conteúdo, combine formato, tema, chamada e indicador antes de publicar. Compare peças do mesmo tipo e com o mesmo tempo de exposição, por exemplo sete dias, observando o impulsionamento. A tabela de destaques traz os compartilhamentos acumulados das peças da janela para escolher exemplos.

As consultas usam as integrações do Nexo com Meta, Meta Ads e CRM. Alcance do Instagram exige a resposta única da janela. Seguidores exigem dias completos no histórico. O CTR divide cliques no link por impressões, e o CPC divide gasto por cliques. Eventos de venda exigem data verificável no CRM. Pessoas novas por origem aparecem quando a soma fechar com a base. Métricas de agenda digitadas exigem referência e coerência. O link de revisão usa o login e as permissões atuais de Acompanhamento. O comparativo fica na ficha já existente, sem migração de banco.

### Referências da metodologia

- Amplitude orienta a definição de um resultado principal e dos indicadores que ajudam a explicá-lo. No Nexo, primeiras consultas realizadas são o resultado e a visão acompanha capacidade, atendimento e aquisição. [North Star Playbook](https://amplitude.com/books/north-star/defining-your-North-Star)
- Reforge reúne hipóteses, testes, responsáveis e aprendizados num mesmo fluxo. A revisão no Nexo reaproveita as tarefas, resultados e pendências da rodada anterior. [Growth Experiment Management System](https://www.reforge.com/blog/growth-experiment-management-system)
- HubSpot separa a leitura de etapas e a conversão de uma mesma população. O Nexo compara pessoas novas, agendamentos e vendas como contagens com base declarada e calcula presença apenas com as mesmas datas da agenda. [Custom funnel reports](https://knowledge.hubspot.com/reports/create-new-custom-funnel-reports)
- A Meta define CTR de link sobre impressões. A Supermetrics documenta as diferenças entre alcance único na janela, soma diária e dados impulsionados. Essas distinções aparecem ao lado dos indicadores. [Meta Business Help](https://z-p4-lookaside.fbsbx.com/business/help/1027487236056863) · [Instagram Insights e cobertura](https://docs.supermetrics.com/docs/about-discrepancies-in-instagram-insights-data)

## Reuniões e encaminhamentos

O [fluxo de reuniões e execução](automacoes/nexo-reunioes-execucao.md) reúne a importação de documentos, o preparo da lista, os envios no n8n e a criação de tarefas por responsável.
