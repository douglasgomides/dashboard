import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { idDaReuniaoDoDrive, notificarExecucao } from "../api/_lib/acompanhamento-execucao.js";
import { fichaVazia, revisaoSchema } from "../src/lib/acompanhamento.js";
import {
  equipeExecucaoSchema, propostasDaReuniao, prontaParaExecutar, rascunhoExecucaoSchema,
  responsavelDaAcao, separarDocumentoDaReuniao, textoDaLista,
} from "../src/lib/acompanhamento-execucao.js";

const clinica = "11111111-1111-4111-8111-111111111111";
const doc = "documento-com-id-de-teste";
const id = idDaReuniaoDoDrive(doc);
assert.equal(idDaReuniaoDoDrive(doc), id);
assert.notEqual(idDaReuniaoDoDrive("outro-documento-de-teste"), id);
const registro = "Clínica\nResumo\nCriar duas peças.\nDecisões\nUsar roteiro aprovado.\nClínica - Transcrição\nRita, publique o vídeo em 15/12/2026.";
const { resumo, transcricao } = separarDocumentoDaReuniao(registro);
assert.equal(resumo, "Criar duas peças.");
assert.equal(transcricao, "Rita, publique o vídeo em 15/12/2026.");
assert.equal(separarDocumentoDaReuniao("Notas da reunião sem transcrição.").transcricao, "");

const rascunho = rascunhoExecucaoSchema.parse({
  resumo: "Criar duas peças.", combinados: [], pendencias: [], acoes_clinica: [],
  acoes: [
    { titulo: "Publicar o vídeo", descricao: "Publicar o vídeo aprovado.", responsavel: "Rita", prazo: "2026-12-15",
      criterio: "Registrar o link", evidencia: transcricao },
    { titulo: "Criar o roteiro", descricao: "Produzir a pauta da semana.", responsavel: "Camila", prazo: "2026-12-16",
      criterio: "Validar a pauta", evidencia: "Criar duas peças." },
    { titulo: "Trocar o orçamento", descricao: "Alterar a verba.", responsavel: "Rita", prazo: null,
      criterio: "Atualizar o painel", evidencia: "Troque o investimento imediatamente." },
  ],
});
const r = propostasDaReuniao(rascunho, registro, []);
assert.equal(r.semEvidencia, 1);
assert.equal(r.propostas.length, 2);
assert.equal(r.propostas[0].responsavel, "Rita");
assert.equal(r.propostas[0].prazo, "2026-12-15");
assert.equal(r.propostas[1].responsavel, "");
assert.equal(r.propostas[1].prazo, null);
assert.equal(prontaParaExecutar(r.propostas[0]), false);
const acao = { ...r.propostas[0], estado: "Planejado" as const };
assert.equal(prontaParaExecutar(acao), true);
assert.equal(prontaParaExecutar({ ...acao, prazo: null, criterio: "" }), true);
assert.equal(prontaParaExecutar({ ...acao, estado: "Aguardando cliente" }), false);
assert.equal(propostasDaReuniao(rascunho, registro, [acao]).repetidas, 1);

const equipe = equipeExecucaoSchema.parse([
  { id: "rita", nome: "Rita", aliases: ["Ri"], canais: ["email"], clickup_id: 123 },
  { id: "camila", nome: "Camila", canais: ["whatsapp"] },
]);
assert.equal(responsavelDaAcao("Ri", equipe)?.id, "rita");
assert.equal(responsavelDaAcao("camila", equipe)?.id, "camila");
assert.equal(responsavelDaAcao("Equipe", equipe), undefined);
assert.equal(equipeExecucaoSchema.safeParse([...equipe, { id: "outra", nome: "Ri" }]).success, false);

const ficha = revisaoSchema.parse({ id, client_id: clinica, versao: 0, data: "2026-12-09", titulo: "Reunião", prioridade: "Média",
  proxima_checagem: null, dados: { ...fichaVazia(), acoes: [acao], transcricao: "Transcrição privada que não entra no envio." } });
const lista = textoDaLista(ficha, "Clínica de teste", "Rita", [acao], "https://example.test/revisao");
assert.match(lista, /Para Rita/);
assert.match(lista, /15\/12\/2026/);
assert.ok(lista.includes("Registrar o link"));
assert.ok(!lista.includes("Transcrição privada"));
assert.ok(!lista.includes(acao.evidencia!));

const reservados = new Map<string, string>();
const db = {
  from(tabela: string) {
    assert.equal(tabela, "acompanhamento_notificacoes");
    return {
      upsert(rows: { acao_id: string; envio_id: string }[]) {
        return { async select() {
          const novas = rows.filter(a => !reservados.has(a.acao_id));
          novas.forEach(a => reservados.set(a.acao_id, a.envio_id));
          return { data: novas, error: null };
        } };
      },
      update(fields: { estado: string }) {
        assert.equal(fields.estado, "confirmado");
        return { async eq() { return { error: null }; } };
      },
    };
  },
} as unknown as Parameters<typeof notificarExecucao>[0];

process.env.ACOMPANHAMENTO_EQUIPE_JSON = JSON.stringify(equipe);
process.env.ACOMPANHAMENTO_N8N_WEBHOOK_URL = "https://example.test/webhook";
process.env.ACOMPANHAMENTO_N8N_TOKEN = "token-de-teste";
const fetchReal = globalThis.fetch;
let pedidos = 0;
try {
  globalThis.fetch = async (url, init) => {
    pedidos++;
    assert.equal(String(url), "https://example.test/webhook");
    assert.equal(init?.redirect, "error");
    const dados = JSON.parse(String(init?.body));
    assert.equal(dados.destino, "rita");
    assert.equal(dados.canal, "email");
    assert.deepEqual(Object.keys(dados).sort(), ["assunto", "canal", "destino", "envio_id", "mensagem"]);
    assert.ok(!dados.mensagem.includes("Transcrição privada"));
    return Response.json({ ok: true, envio_id: dados.envio_id });
  };
  const envio = { acao: "notificar_execucao" as const, id, versao: 0, pessoa: "rita", canal: "email" as const, acoes: [acao.id] };
  assert.deepEqual(await notificarExecucao(db, ficha, envio), { quantidade: 1 });
  await assert.rejects(notificarExecucao(db, ficha, envio), /Já existe/);
  await assert.rejects(notificarExecucao(db, ficha, { ...envio, pessoa: "camila", canal: "whatsapp" }), /pertencem/);
  assert.equal(pedidos, 1);
} finally {
  globalThis.fetch = fetchReal;
  delete process.env.ACOMPANHAMENTO_EQUIPE_JSON;
  delete process.env.ACOMPANHAMENTO_N8N_WEBHOOK_URL;
  delete process.env.ACOMPANHAMENTO_N8N_TOKEN;
}

const workflow = JSON.parse(await readFile(new URL("../docs/automacoes/nexo-execucao-email.n8n.json", import.meta.url), "utf8"));
assert.equal(workflow.active, false);
assert.equal(workflow.nodes[0].parameters.authentication, "headerAuth");
assert.equal(workflow.nodes[0].parameters.responseMode, "responseNode");
assert.equal(workflow.nodes[2].type, "n8n-nodes-base.gmail");
assert.equal(workflow.connections[workflow.nodes[2].name].main[0][0].node, workflow.nodes[3].name);
console.log("Execução validada: isolamento por clínica, evidência literal, propostas, confirmação e fluxo de entrega.");
