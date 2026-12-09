# Nexo | Da reunião à execução da equipe

O fluxo é por clínica e por reunião. A ficha reúne resumo, combinados, materiais e tarefas. O cadastro aceita toda a equipe e cada revisão usa o mesmo acesso interno do Acompanhamento.

## Operação na reunião

1. Abra **Nexo → Acompanhamento → Reuniões**. Vincule uma reunião já registrada na clínica ou cole/importe a transcrição na ficha. As fichas importadas pelo n8n chegam com o documento de origem e a clínica vinculados.
2. Use **Preparar lista de execução**. A ficha salva o resumo, combinados, ações da clínica e pendências. Uma ação proposta só entra na lista com trecho literal localizado na fonte. Responsável e data ficam em aberto quando faltarem no trecho. Os conteúdos e materiais registrados aparecem junto ao resumo.
3. Em **Ações**, confira a proposta, complete responsável e descrição, mude o status para Planejado e salve. Inclua prazo e critério quando definidos. O ClickUp usa os dois campos para criar a tarefa pela ficha. O grupo da pessoa pode ser copiado, enviado pelo canal habilitado ou registrado em lote no ClickUp.
4. Para um envio, abra **Revisar envio** e confira a pessoa e a lista antes de confirmar. Cada ação tem registro de envio por responsável e canal. Se o retorno ficar sem confirmação, consulte o n8n antes de qualquer reenvio. A revisão fica disponível pelo link autenticado.

## Importação de reuniões de todos os clientes

Configure um fluxo no n8n para observar os documentos finalizados da pasta de reuniões ou receber o evento equivalente do processo atual. Para cada arquivo, associe a clínica por cadastro ou pasta com o UUID do Nexo. Use uma referência estável, como o ID de uma pasta exclusiva da clínica. Título semelhante e nome sugerido por IA são insuficientes para essa associação.

Exporte o documento autorizado como texto e envie os campos a seguir via HTTP Request. O cabeçalho usa uma credencial Header Auth no n8n. Mantenha os tokens de entrada e de envio independentes.

```http
POST https://dash.doctorcreator.com.br/api/sync/manual?_central=acompanhamento&entrada=reuniao
Authorization: Bearer <mesmo segredo de ACOMPANHAMENTO_N8N_ENTRADA_TOKEN>
Content-Type: application/json
```

```json
{
  "client_id": "11111111-1111-4111-8111-111111111111",
  "documento_id": "ID_DO_GOOGLE_DOCS",
  "data": "2026-12-09",
  "titulo": "Reunião de acompanhamento",
  "texto": "Resumo\nResumo do documento.\nTranscrição\nTexto completo da transcrição.",
  "materiais": [{ "titulo": "Pauta de conteúdo", "url": "https://example.test/pauta" }]
}
```

O Nexo mantém o texto no registro interno de Reuniões e cria uma ficha no Acompanhamento. O ID do documento identifica a reunião, inclusive em reentregas do n8n. A API recusa reentregas do mesmo arquivo para outra clínica. Envie a versão final do documento. Repetir uma importação preserva as edições da equipe. Se uma importação parar entre o registro do texto e a criação da ficha, repetir o evento completa o vínculo. O formato também aceita documentos sem o título “Transcrição”, preservando o texto como anotação. Documentos que excedem o tamanho suportado são recusados para evitar perda silenciosa.

O fluxo de importação cria o rascunho interno. A equipe dispara **Preparar lista de execução** na ficha e confirma as ações antes de encaminhá-las.

## E-mail, WhatsApp e ClickUp

- **E-mail.** Importe `nexo-execucao-email.n8n.json` na instância da equipe. No Webhook, selecione a credencial Header Auth com nome `X-Nexo-Token` e valor de `ACOMPANHAMENTO_N8N_TOKEN`. Preencha o cadastro do nó de validação com os e-mails corporativos autorizados. Selecione a credencial Gmail de serviço e configure o URL de produção resultante em `ACOMPANHAMENTO_N8N_WEBHOOK_URL`. O retorno confirma o mesmo `envio_id` somente após o sucesso do Gmail.
- **WhatsApp.** O Nexo aceita o canal `whatsapp` quando habilitado na pessoa. No n8n, adicione o roteamento por `canal`, o número de trabalho validado por `destino` e o nó WhatsApp Business Cloud. Para iniciar conversas, use o template aprovado aplicável. Confirme o mesmo `envio_id` após a resposta positiva do provedor, como no fluxo de e-mail. Deixe o canal desabilitado até a credencial, o número e o template estarem prontos.
- **ClickUp.** Configure `CLICKUP_API_TOKEN`, a lista padrão `ACOMPANHAMENTO_CLICKUP_LIST_ID` e os IDs de usuário no cadastro da equipe. O botão em lote cria apenas ações confirmadas da pessoa e associa o usuário real. A ficha mantém os links das tarefas já criadas. A criação de uma tarefa pode notificar o responsável pelas regras do próprio ClickUp.

Exemplo de cadastro no servidor. IDs numéricos abaixo são fictícios.

```json
[
  { "id": "rita", "nome": "Rita", "aliases": ["Ri", "Rita de teste"], "canais": ["email"], "clickup_id": 111 },
  { "id": "camila", "nome": "Camila", "canais": ["email"], "clickup_id": 222 }
]
```

O Nexo envia ao n8n o ID da entrega, canal, ID interno do destinatário, assunto e lista de tarefas. O workflow resolve e-mail ou número a partir do cadastro autorizado. A transcrição, os dados de contato dos destinatários e as credenciais ficam fora desse payload. O retorno esperado é `{"ok":true,"envio_id":"<mesmo UUID recebido>"}`. Em caso de retorno inconclusivo, não configure replay automático de um envio já tentado.

Aplique `20261209183000_acompanhamento_notificacoes.sql` no ambiente de homologação antes de testar envios. Teste a importação de um documento fictício e sua reentrega, o vínculo com a clínica, um e-mail de teste e uma tarefa de teste antes de conectar os canais da equipe. Configure o n8n para reter apenas os dados de execução necessários à operação, com acessos internos.

## Referências

- [Webhook com Header Auth no n8n](https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.webhook/)
- [Google Drive Trigger](https://docs.n8n.io/integrations/builtin/trigger-nodes/n8n-nodes-base.googledrivetrigger/)
- [Envio pelo Gmail no n8n](https://docs.n8n.io/integrations/builtin/app-nodes/n8n-nodes-base.gmail/message-operations/)
- [WhatsApp Business Cloud no n8n](https://docs.n8n.io/integrations/builtin/app-nodes/n8n-nodes-base.whatsapp/)
- [Criação de tarefas e responsáveis no ClickUp](https://developer.clickup.com/reference/createtask)
