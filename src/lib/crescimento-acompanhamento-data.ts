import { getResumoPeriodo } from "@/lib/audiencia";
import { getAdsResumo, getCrmVendasPeriodo, getMonthlyMetrics, getPostsForAnalytics, limitesBR } from "@/lib/client-data";
import { lerPacientesPeriodo } from "@/hooks/use-pacientes-periodo";
import { completeInstagramPeriod } from "@/lib/report-period";
import { lerVendas } from "@/lib/vendas-periodo";
import {
  agendaCoerente, IDS_METRICAS, janelasCrescimento, mesmaJanela, proporcao, somaDeDias,
  type AgendaCrescimento, type ComparativoCrescimento, type IdMetricaCrescimento, type JanelaCrescimento,
} from "./crescimento-acompanhamento";

type Valores = Partial<Record<IdMetricaCrescimento, number | null>>;
const numero = (v: unknown): number | null => {
  if (typeof v !== "number" && (typeof v !== "string" || !v.trim())) return null;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : null;
};

async function lerJanela(clientId: string, j: JanelaCrescimento, dias: number) {
  const [meta, ig, posts, ads, pacientes, vendas] = await Promise.allSettled([
    getResumoPeriodo(clientId, j.de, j.ate),
    getMonthlyMetrics(clientId, j.de, j.ate),
    getPostsForAnalytics(clientId, j.de, j.ate),
    getAdsResumo(clientId, j.de, j.ate),
    lerPacientesPeriodo(clientId, j.de, j.ate),
    getCrmVendasPeriodo(clientId, j.de, j.ate),
  ]);
  const resumo = meta.status === "fulfilled" ? completeInstagramPeriod(meta.value.dados, j.de, j.ate) : null;
  const diario = ig.status === "fulfilled" ? ig.value : [];
  const ganhos = somaDeDias(diario, j, dias, r => r.new_followers);
  const perdas = somaDeDias(diario, j, dias, r => r.unfollowers);
  const campanhas = ads.status === "fulfilled" && Number(ads.value?.dias) > 0 ? ads.value : null;
  const p = pacientes.status === "fulfilled" ? pacientes.value : null;
  const crmSeguro = Boolean(p?.tem_crm && (!p.crm_compartilhado_com?.length || p.crm_filtro_ativo));
  const venda = crmSeguro && vendas.status === "fulfilled" ? vendas.value : null;
  const comprovada = venda ? lerVendas(0, venda, j.de) : null;
  const origensValidas = venda?.por_origem?.length && venda.pessoas_novas > 0
    && venda.por_origem.reduce((n, o) => n + o.pessoas, 0) === venda.pessoas_novas;
  const gasto = numero(campanhas?.gasto);
  const impressoes = numero(campanhas?.impressoes);
  const cliques = numero(campanhas?.cliques_link);

  const valores: Valores = {
    alcance: numero(resumo?.alcance_unico),
    interacoes: numero(resumo?.interacoes),
    seguidores: ganhos.valor,
    saldoSeguidores: ganhos.valor != null && perdas.valor != null ? ganhos.valor - perdas.valor : null,
    posts: posts.status === "fulfilled" && (resumo != null || diario.length || posts.value.length) ? posts.value.length : null,
    gasto, impressoes, cliques,
    ctr: proporcao(cliques, impressoes),
    cpc: proporcao(gasto, cliques),
    conversas: numero(campanhas?.conversas),
    pessoasNovas: crmSeguro ? numero(p?.numeros.leads_novos.valor) : null,
    agendaram: crmSeguro ? numero(p?.numeros.agendaram.valor) : null,
    compareceram: crmSeguro ? numero(p?.numeros.compareceram.valor) : null,
    vendas: comprovada?.base === "evento" && comprovada.porPessoas ? numero(comprovada.numero) : null,
    origem: origensValidas && venda && venda.pessoas_novas_com_origem <= venda.pessoas_novas
      ? proporcao(venda.pessoas_novas_com_origem, venda.pessoas_novas) : null,
  };

  const avisos: string[] = [];
  if (!resumo) avisos.push("Alcance único e interações aguardam retorno da Meta para a janela inteira.");
  if (ganhos.valor == null) avisos.push(ganhos.medidos == null
    ? "Há mais de uma linha de Instagram por dia. Confira qual perfil corresponde à clínica."
    : `Seguidores ganhos registrados em ${ganhos.medidos} de ${dias} dias.`);
  if (campanhas && Number(campanhas.dias) < dias) avisos.push(`Meta Ads retornou movimento ou dados em ${campanhas.dias} de ${dias} dias. Confira a sincronização e os dias sem veiculação.`);
  if (!campanhas) avisos.push("Nenhuma linha de Meta Ads retornou na janela. Confira conexão, sincronização e veiculação.");
  if (!crmSeguro) avisos.push(p?.crm_compartilhado_com?.length
    ? "Confirme o filtro da clínica para usar os números de uma conta de CRM compartilhada."
    : "O CRM não confirmou uma base utilizável para esta janela.");
  if (venda && valores.vendas == null) avisos.push("O CRM ainda não confirmou a data dos fechamentos e a contagem de pessoas para comparar vendas.");
  if (venda && !origensValidas) avisos.push("A origem no CRM ainda precisa fechar com o total de pessoas novas.");
  if (posts.status === "rejected") avisos.push("Não foi possível ler as publicações registradas.");
  return {
    valores, avisos, diasAds: campanhas ? Number(campanhas.dias) : null,
    origens: origensValidas && venda ? venda.por_origem : null,
    publicacoes: posts.status === "fulfilled" ? posts.value : null,
  };
}

export async function lerCrescimento(clientId: string, de: string, ate: string) {
  const j = janelasCrescimento(de, ate);
  if (!j) throw new Error("Confira as datas do comparativo.");
  const [atual, anterior] = await Promise.all([
    lerJanela(clientId, j.atual, j.dias),
    lerJanela(clientId, j.anterior, j.dias),
  ]);
  return { atual, anterior, j, capturado_em: new Date().toISOString() };
}

export type LeituraCrescimento = Awaited<ReturnType<typeof lerCrescimento>>;
export function comparativoDaLeitura(leitura: LeituraCrescimento, agendas: AgendaCrescimento[]): ComparativoCrescimento {
  function valores(l: typeof leitura.atual, janela: JanelaCrescimento): Valores {
    const a = agendas.find(v => mesmaJanela(v, janela));
    if (!a?.evidencia.trim() || !agendaCoerente(a)) return l.valores;
    return {
      ...l.valores, realizadas: a.realizadas, vagas: a.vagas, primeirasAgendadas: a.primeirasAgendadas, receita: a.receita,
      ocupacao: proporcao(a.realizadas, a.vagas), presenca: proporcao(a.realizadas, a.primeirasAgendadas),
    };
  }
  const a = valores(leitura.atual, leitura.j.atual), b = valores(leitura.anterior, leitura.j.anterior);
  const metricas: ComparativoCrescimento["metricas"] = {};
  for (const id of IDS_METRICAS) metricas[id] = { atual: a[id] ?? null, anterior: b[id] ?? null };
  const diasAds = (dias: number | null) => dias == null ? "sem linhas" : `${dias}/${leitura.j.dias} dias com linhas`;
  metricas.ctr = {
    atual: a.ctr ?? null, anterior: b.ctr ?? null,
    observacao: `Meta Ads · atual ${diasAds(leitura.atual.diasAds)} · anterior ${diasAds(leitura.anterior.diasAds)}.`,
  };
  const formatos = (l: LeituraCrescimento["atual"], j: JanelaCrescimento) =>
    l.valores.posts != null ? conteudosDaJanela(l, j)?.formatos ?? null : null;
  const origens = (l: LeituraCrescimento["atual"]) =>
    l.origens ? new Map(l.origens.map(o => [o.origem, o.pessoas])) : null;
  const cortes = {
    formatos: compararCortes(formatos(leitura.atual, leitura.j.atual), formatos(leitura.anterior, leitura.j.anterior), 10),
    origens: compararCortes(origens(leitura.atual), origens(leitura.anterior), 20),
  };
  return { ...leitura.j.atual, capturado_em: leitura.capturado_em, metricas, cortes };
}

function compararCortes(a: Map<string, number> | null, b: Map<string, number> | null, max: number) {
  return [...new Set([...(a?.keys() ?? []), ...(b?.keys() ?? [])])]
    .sort((x, y) => ((a?.get(y) ?? 0) + (b?.get(y) ?? 0)) - ((a?.get(x) ?? 0) + (b?.get(x) ?? 0)))
    .slice(0, max)
    .map(nome => ({ nome: nome.slice(0, 200), atual: a ? a.get(nome) ?? 0 : null, anterior: b ? b.get(nome) ?? 0 : null }));
}

export function conteudosDaJanela(leitura: LeituraCrescimento["atual"], janela: JanelaCrescimento) {
  if (!leitura.publicacoes) return null;
  const { desde, antesDe } = limitesBR(janela.de, janela.ate);
  const posts = leitura.publicacoes.filter(p => {
    if (!p.posted_at) return false;
    const t = Date.parse(p.posted_at);
    return t >= Date.parse(desde) && t < Date.parse(antesDe);
  });
  const formatos = new Map<string, number>();
  for (const p of posts) {
    const f = p.format ?? "A confirmar";
    formatos.set(f, (formatos.get(f) ?? 0) + 1);
  }
  const destaques = posts.filter(p => (p.shares ?? 0) > 0)
    .sort((a, b) => (b.shares ?? 0) - (a.shares ?? 0)).slice(0, 3);
  return { formatos, destaques };
}
