import { z } from "zod";

const diaMs = 86_400_000;
const dataMs = (iso: string) => Date.parse(`${iso}T00:00:00Z`);
const isoDia = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const dia = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(v =>
  Number.isFinite(dataMs(v)) && isoDia(dataMs(v)) === v
);

export function janelasCrescimento(de: string, ate: string) {
  if (!dia.safeParse(de).success || !dia.safeParse(ate).success || de > ate) return null;
  const inicio = dataMs(de);
  const dias = (dataMs(ate) - inicio) / diaMs + 1;
  if (dias > 90) return null;
  return {
    atual: { de, ate },
    anterior: { de: isoDia(inicio - dias * diaMs), ate: isoDia(inicio - diaMs) },
    dias,
  };
}

export type JanelaCrescimento = { de: string; ate: string };
export function janelaFechada(ate: string, dias: 7 | 30): JanelaCrescimento {
  return { de: isoDia(dataMs(ate) - (dias - 1) * diaMs), ate };
}

export function ultimoDiaCrescimento(agora = new Date()) {
  const hoje = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Fortaleza" }).format(agora);
  // Os dois dias mais recentes podem estar abertos na Meta.
  return isoDia(dataMs(hoje) - 2 * diaMs);
}

export const mesmaJanela = (a: JanelaCrescimento, b: JanelaCrescimento) => a.de === b.de && a.ate === b.ate;

type Definicao = {
  rotulo: string;
  tipo: "total" | "dinheiro" | "taxa";
  fonte: string;
  leitura: string;
};

export const METRICAS_CRESCIMENTO = {
  realizadas: { rotulo: "Primeiras consultas realizadas", tipo: "total", fonte: "Agenda · registro da equipe", leitura: "Resultado principal. Conte apenas primeiras consultas efetivamente realizadas na janela." },
  vagas: { rotulo: "Vagas de primeira consulta", tipo: "total", fonte: "Agenda · registro da equipe", leitura: "Capacidade oferecida no período. Ajuda a distinguir falta de demanda de falta de horários." },
  ocupacao: { rotulo: "Ocupação das vagas", tipo: "taxa", fonte: "Agenda · realizadas ÷ vagas", leitura: "Primeiras consultas realizadas sobre vagas oferecidas. Use a mesma unidade e agenda nos dois números." },
  primeirasAgendadas: { rotulo: "Primeiras consultas agendadas", tipo: "total", fonte: "Agenda · registro da equipe", leitura: "Primeiras consultas com horário no período, incluindo aquelas que faltaram ou foram canceladas." },
  presenca: { rotulo: "Presença nas primeiras consultas", tipo: "taxa", fonte: "Agenda · realizadas ÷ agendadas", leitura: "Use as primeiras consultas agendadas para ocorrer nas mesmas datas que as realizadas." },
  receita: { rotulo: "Receita recebida de primeiras consultas", tipo: "dinheiro", fonte: "Financeiro · registro da equipe", leitura: "Use valores efetivamente recebidos pelas primeiras consultas realizadas nestas datas. O valor do CRM é outra medida." },
  pessoasNovas: { rotulo: "Pessoas novas", tipo: "total", fonte: "CRM / Pacientes do período", leitura: "Pessoas no primeiro registro na clínica. A origem só é conhecida quando registrada ou identificada na fonte." },
  agendaram: { rotulo: "Pessoas que agendaram", tipo: "total", fonte: "CRM / Atendimento", leitura: "Agendamentos registrados na janela podem incluir pacientes antigos. Não use esta linha para dividir pelos novos contatos." },
  compareceram: { rotulo: "Comparecimentos registrados", tipo: "total", fonte: "CRM / Pacientes do período", leitura: "Etapa de comparecimento do CRM, incluindo retornos quando houver. A agenda confirma as primeiras consultas." },
  vendas: { rotulo: "Pessoas que compraram no período", tipo: "total", fonte: "CRM · venda pela data do evento", leitura: "Só entra quando o CRM permite contar pessoas e comprovar a data do fechamento." },
  origem: { rotulo: "Pessoas novas com origem identificada", tipo: "taxa", fonte: "CRM · origem identificada ÷ novos", leitura: "Cobertura da atribuição. Uma queda pede revisão do registro antes de comparar aquisição por canal." },
  alcance: { rotulo: "Contas alcançadas no Instagram", tipo: "total", fonte: "Meta · alcance único da janela", leitura: "Uma conta conta uma vez na janela. Somar os alcances diários repetiria quem viu conteúdo em vários dias." },
  interacoes: { rotulo: "Interações no Instagram", tipo: "total", fonte: "Meta · total na janela", leitura: "Ações no conteúdo. Pode incluir impulsionamento e ajuda a avaliar interesse no assunto." },
  seguidores: { rotulo: "Seguidores ganhos", tipo: "total", fonte: "Nexo · histórico diário do Instagram", leitura: "Entradas brutas. Para saber o saldo, também são necessários os seguidores perdidos." },
  saldoSeguidores: { rotulo: "Saldo de seguidores", tipo: "total", fonte: "Nexo · ganhos − perdas", leitura: "Crescimento líquido. Exige cobertura diária dos dois números durante toda a janela." },
  posts: { rotulo: "Publicações na base do Nexo", tipo: "total", fonte: "Nexo · data de publicação", leitura: "Contagem de peças sincronizadas que saíram na janela. Compare a cadência quando os dois períodos estiverem cobertos." },
  gasto: { rotulo: "Investimento Meta Ads", tipo: "dinheiro", fonte: "Gerenciador de Anúncios · Meta", leitura: "Facebook e Instagram pagos da conta. Investimento e conversa do CRM precisam de escopos conciliados." },
  impressoes: { rotulo: "Impressões de anúncios", tipo: "total", fonte: "Gerenciador de Anúncios · Meta", leitura: "Exibições dos anúncios, podendo contar várias vezes a mesma pessoa." },
  cliques: { rotulo: "Cliques no link dos anúncios", tipo: "total", fonte: "Gerenciador de Anúncios · Meta", leitura: "Cliques no destino do anúncio. Compare com conversas para investigar o que acontece após o clique." },
  ctr: { rotulo: "CTR de link", tipo: "taxa", fonte: "Meta Ads · cliques no link ÷ impressões", leitura: "Cliques por 100 impressões. Uma queda é motivo para revisar gancho, público e posicionamento." },
  cpc: { rotulo: "Custo por clique no link", tipo: "dinheiro", fonte: "Meta Ads · gasto ÷ cliques no link", leitura: "Quanto a mídia gastou por clique. Um clique barato só ajuda se o atendimento receber contatos úteis." },
  conversas: { rotulo: "Conversas atribuídas pela Meta", tipo: "total", fonte: "Gerenciador de Anúncios · Meta", leitura: "Resultado da atribuição da plataforma. O CRM conta pessoas e pode usar uma regra diferente." },
} satisfies Record<string, Definicao>;

export type IdMetricaCrescimento = keyof typeof METRICAS_CRESCIMENTO;
export const IDS_METRICAS = Object.keys(METRICAS_CRESCIMENTO) as IdMetricaCrescimento[];
const numero = z.number().finite().nullable();
const metricaSchema = z.object({
  atual: numero, anterior: numero, observacao: z.string().max(280).optional(),
});

export const comparativoCrescimentoSchema = z.object({
  de: dia, ate: dia, capturado_em: z.string().datetime(),
  metricas: z.partialRecord(z.enum(IDS_METRICAS), metricaSchema),
  cortes: z.object({
    formatos: z.array(metricaSchema.extend({ nome: z.string().max(200) })).max(10),
    origens: z.array(metricaSchema.extend({ nome: z.string().max(200) })).max(20),
  }).optional(),
}).refine(v => janelasCrescimento(v.de, v.ate) !== null);
export type ComparativoCrescimento = z.infer<typeof comparativoCrescimentoSchema>;

const inteiro = z.number().int().nonnegative().max(10_000_000).nullable();
export const agendaCrescimentoSchema = z.object({
  de: dia, ate: dia,
  vagas: inteiro, primeirasAgendadas: inteiro, realizadas: inteiro,
  receita: z.number().nonnegative().max(1_000_000_000).nullable(),
  evidencia: z.string().trim().max(500),
}).refine(v => janelasCrescimento(v.de, v.ate) !== null);
export type AgendaCrescimento = z.infer<typeof agendaCrescimentoSchema>;
export const agendaVazia = (janela: JanelaCrescimento): AgendaCrescimento =>
  ({ ...janela, vagas: null, primeirasAgendadas: null, realizadas: null, receita: null, evidencia: "" });

export function agendaCoerente(agenda: AgendaCrescimento) {
  return (agenda.realizadas == null || agenda.primeirasAgendadas == null || agenda.realizadas <= agenda.primeirasAgendadas)
    && (agenda.realizadas == null || agenda.vagas == null || agenda.realizadas <= agenda.vagas);
}

export function proporcao(numerador: number | null, denominador: number | null) {
  return numerador != null && denominador != null && denominador > 0 ? numerador / denominador : null;
}

export function somaDeDias<T extends { date: string }>(
  linhas: T[], janela: JanelaCrescimento, dias: number, valor: (linha: T) => number | null,
) {
  const totais = new Map<string, number>();
  const datas = new Set<string>();
  for (const linha of linhas) {
    if (linha.date < janela.de || linha.date > janela.ate) continue;
    if (datas.has(linha.date)) return { valor: null, medidos: null };
    datas.add(linha.date);
    const n = valor(linha);
    if (n != null && Number.isFinite(n) && n >= 0) totais.set(linha.date, n);
  }
  return { valor: totais.size === dias ? [...totais.values()].reduce((a, b) => a + b, 0) : null, medidos: totais.size };
}

const int = new Intl.NumberFormat("pt-BR");
const real = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const pct = new Intl.NumberFormat("pt-BR", { style: "percent", maximumFractionDigits: 1 });
const dec = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });

export function valorCrescimento(id: IdMetricaCrescimento, v: number | null) {
  if (v == null) return "A confirmar";
  const tipo = METRICAS_CRESCIMENTO[id].tipo;
  return (tipo === "taxa" ? pct : tipo === "dinheiro" ? real : int).format(v);
}

export function deltaCrescimento(id: IdMetricaCrescimento, atual: number | null, anterior: number | null) {
  if (atual == null || anterior == null) return "Sem comparação";
  const dif = atual - anterior;
  if (dif === 0) return "Estável";
  const sinal = dif > 0 ? "+" : "−";
  if (METRICAS_CRESCIMENTO[id].tipo === "taxa") return `${sinal}${dec.format(Math.abs(dif) * 100)} p.p.`;
  if (anterior <= 0) return `${sinal}${valorCrescimento(id, Math.abs(dif))} (diferença)`;
  return sinal + pct.format(Math.abs(dif) / anterior);
}

export function periodoCrescimento({ de, ate }: JanelaCrescimento) {
  return `${de.split("-").reverse().join("/")} a ${ate.split("-").reverse().join("/")}`;
}

export function leituraCrescimento(m: ComparativoCrescimento["metricas"]) {
  const notas: string[] = [];
  const agenda = m.realizadas;
  if (agenda?.atual == null) notas.push("A recepção precisa confirmar as primeiras consultas realizadas e as vagas da agenda. Esse é o resultado principal do acompanhamento.");
  else notas.push(`A agenda registrou ${valorCrescimento("realizadas", agenda.atual)} primeiras consultas realizadas${agenda.anterior == null ? "." : ` ante ${valorCrescimento("realizadas", agenda.anterior)} no recorte anterior.`}`);
  const alcance = m.alcance;
  const ctr = m.ctr;
  if (alcance?.atual != null && alcance.anterior != null && alcance.atual < alcance.anterior)
    notas.push("O Instagram chegou a menos contas. Compare os formatos publicados e confira quais peças alcançaram quem ainda não segue.");
  if (ctr?.atual != null && ctr.anterior != null && ctr.atual < ctr.anterior)
    notas.push("O CTR de link caiu. Compare criativo, público e posicionamento das campanhas antes de decidir sobre verba.");
  const cliques = m.cliques;
  const pessoas = m.pessoasNovas;
  if (cliques?.atual != null && cliques.anterior != null && pessoas?.atual != null && pessoas.anterior != null &&
      cliques.atual > cliques.anterior && pessoas.atual < pessoas.anterior)
    notas.push("Cliques pagos subiram enquanto as entradas no CRM caíram. Confira rastreamento e resposta da recepção. Essa diferença sozinha não identifica a causa.");
  return notas;
}

function linhaDeCorte({ nome, atual, anterior }: { nome: string; atual: number | null; anterior: number | null }) {
  return `${nome}: ${valorCrescimento("posts", atual)} (antes ${valorCrescimento("posts", anterior)})`;
}

export function textoComparativo(c: ComparativoCrescimento) {
  const janelas = janelasCrescimento(c.de, c.ate);
  if (!janelas) return "";
  const linhas = IDS_METRICAS.flatMap(id => {
    const m = c.metricas[id];
    if (!m || (m.atual == null && m.anterior == null)) return [];
    const d = METRICAS_CRESCIMENTO[id];
    return [`${d.rotulo} · ${valorCrescimento(id, m.atual)} | antes ${valorCrescimento(id, m.anterior)} | ${deltaCrescimento(id, m.atual, m.anterior)}. Fonte ${d.fonte}.`];
  });
  const cortes = c.cortes;
  const discriminados = [
    ...(cortes?.formatos.length ? ["Publicações por formato · " + cortes.formatos.map(linhaDeCorte).join(" · ") + "."] : []),
    ...(cortes?.origens.length ? ["Pessoas novas por origem · " + cortes.origens.map(linhaDeCorte).join(" · ") + "."] : []),
  ];
  const pendencias = (["realizadas", "vagas", "ctr", "pessoasNovas", "vendas"] as const)
    .filter(id => c.metricas[id]?.atual == null).map(id => METRICAS_CRESCIMENTO[id].rotulo);
  return [
    `Atual ${periodoCrescimento(janelas.atual)} · anterior ${periodoCrescimento(janelas.anterior)} · ${janelas.dias} dias cada.`,
    ...leituraCrescimento(c.metricas), ...linhas, ...discriminados,
    ...(pendencias.length ? [`Dados a confirmar · ${pendencias.join(", ")}.`] : []),
  ].join("\n");
}
