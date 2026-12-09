import assert from "node:assert/strict";
import { fichaSchema, fichaVazia } from "../src/lib/acompanhamento";
import {
  agendaCoerente, agendaVazia, deltaCrescimento, janelaFechada, janelasCrescimento,
  proporcao, somaDeDias, textoComparativo,
} from "../src/lib/crescimento-acompanhamento";

const j = janelasCrescimento("2026-12-01", "2026-12-07")!;
assert.deepEqual(j.anterior, { de: "2026-11-24", ate: "2026-11-30" });
assert.equal(j.dias, 7);
assert.deepEqual(janelaFechada("2026-12-07", 30), { de: "2026-11-08", ate: "2026-12-07" });
assert.equal(janelasCrescimento("2026-11-31", "2026-12-07"), null);
assert.equal(janelasCrescimento("2026-12-07", "2026-12-01"), null);
assert.equal(proporcao(0, 100), 0);
assert.equal(proporcao(0, 0), null);
assert.equal(proporcao(null, 100), null);
assert.equal(deltaCrescimento("ctr", 0.028, 0.015), "+1,3 p.p.");
assert.equal(deltaCrescimento("posts", 5, 0), "+5 (diferença)");
assert.equal(deltaCrescimento("posts", 0, null), "Sem comparação");

const linhas = Array.from({ length: 7 }, (_, i) => ({ date: `2026-12-0${i + 1}`, v: i }));
assert.deepEqual(somaDeDias(linhas, j.atual, 7, d => d.v), { valor: 21, medidos: 7 });
assert.deepEqual(somaDeDias(linhas.slice(1), j.atual, 7, d => d.v), { valor: null, medidos: 6 });
assert.deepEqual(somaDeDias([...linhas, linhas[0]], j.atual, 7, d => d.v), { valor: null, medidos: null });

const agenda = { ...agendaVazia(j.atual), realizadas: 7, vagas: 8, primeirasAgendadas: 7, evidencia: "Agenda validada" };
assert.equal(agendaCoerente(agenda), true);
assert.equal(agendaCoerente({ ...agenda, realizadas: 8 }), false);
assert.equal(fichaSchema.safeParse(fichaVazia()).success, true);

const comparativo = { ...j.atual, capturado_em: "2026-12-09T10:00:00.000Z", metricas: {
  ctr: { atual: 0.028, anterior: 0.015 },
  realizadas: { atual: 7, anterior: null },
} };
const salvo = fichaSchema.parse({ ...fichaVazia(), agendas: [agenda], comparativo });
assert.deepEqual(salvo.comparativo, comparativo);
assert.match(textoComparativo(salvo.comparativo!), /24\/11\/2026 a 30\/11\/2026/);
assert.match(textoComparativo(salvo.comparativo!), /CTR de link · 2,8% \| antes 1,5% \| \+1,3 p.p./);
assert.ok(textoComparativo(salvo.comparativo!).includes("Dados a confirmar"));
