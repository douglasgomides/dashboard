import { z } from "zod";
import { mascarar, chaveDe } from "./reunioes.js";
import type { AcaoRevisao, Revisao } from "./acompanhamento.js";

const texto = (limite: number) => z.string().trim().max(limite);
const linkHttps = z.string().url().max(2000).refine(v => new URL(v).protocol === "https:");
export const CANAIS_EXECUCAO = ["email", "whatsapp"] as const;
export const canalExecucao = z.enum(CANAIS_EXECUCAO);
export type CanalExecucao = z.infer<typeof canalExecucao>;
export const nomeDoCanal: Record<CanalExecucao, string> = { email: "E-mail", whatsapp: "WhatsApp" };

export const materialReuniaoSchema = z.object({ titulo: texto(200).min(1), url: linkHttps });
export const fonteReuniaoSchema = z.object({
  id: z.string().uuid(), data: z.iso.date(), titulo: texto(200).min(1), resumo: texto(2500),
  combinados: z.array(texto(500)).max(12), pendencias: z.array(texto(500)).max(12),
  acoes_clinica: z.array(texto(500)).max(12),
  entregas: z.array(z.object({ titulo: texto(200), detalhe: texto(800), tipo: texto(40) })).max(8),
  materiais: z.array(materialReuniaoSchema).max(12).default([]),
  fonte: linkHttps.optional(),
});
export type FonteReuniao = z.infer<typeof fonteReuniaoSchema>;

export const rascunhoExecucaoSchema = z.object({
  resumo: texto(2500).min(1),
  combinados: z.array(texto(500)).max(12),
  pendencias: z.array(texto(500)).max(12),
  acoes_clinica: z.array(texto(500)).max(12),
  acoes: z.array(z.object({
    titulo: texto(200).min(1), descricao: texto(1400).min(1), responsavel: texto(200),
    prazo: z.iso.date().nullable(), criterio: texto(500), evidencia: texto(650).min(12),
  })).max(20),
});

const idPessoa = z.string().regex(/^[a-z][a-z0-9_-]{1,39}$/);
export const pessoaExecucaoSchema = z.object({
  id: idPessoa,
  nome: texto(100).min(1),
  aliases: z.array(texto(100).min(1)).max(10).default([]),
  canais: z.array(canalExecucao).max(2).default([]),
  clickup_id: z.number().int().positive().safe().optional(),
});
export const equipeExecucaoSchema = z.array(pessoaExecucaoSchema).max(40).refine(pessoas => {
  const ids = pessoas.map(p => p.id);
  const nomes = pessoas.flatMap(p => [...new Set([p.nome, ...p.aliases].map(chaveDe))]);
  return ids.length === new Set(ids).size && nomes.length === new Set(nomes).size;
});

export type PessoaExecucao = z.infer<typeof pessoaExecucaoSchema>;
export type DestinoExecucao = Pick<PessoaExecucao, "id" | "nome" | "aliases" | "canais"> & { clickup: boolean };
export const pedidoNotificacaoSchema = z.object({
  acao: z.literal("notificar_execucao"), id: z.string().uuid(), versao: z.number().int().nonnegative(),
  pessoa: idPessoa, canal: canalExecucao, acoes: z.array(z.string().uuid()).min(1).max(20),
});
export type NotificacaoExecucao = {
  revisao_id: string; acao_id: string; pessoa: string; canal: CanalExecucao;
  estado: "enviando" | "confirmado" | "incerto";
};

export function responsavelDaAcao<T extends Pick<DestinoExecucao, "nome" | "aliases">>(nome: string, pessoas: T[]) {
  const chave = chaveDe(nome);
  return chave ? pessoas.find(p => [p.nome, ...p.aliases].some(a => chaveDe(a) === chave)) : undefined;
}

export function prontaParaExecutar(a: AcaoRevisao) {
  return (a.estado === "Planejado" || a.estado === "Em andamento") &&
    Boolean(a.titulo.trim() && a.descricao.trim() && a.responsavel.trim());
}

const normalizarFrase = (s: string) => s.replace(/\s+/g, " ").trim().toLocaleLowerCase("pt-BR");
function dataNaEvidencia(dia: string, trecho: string) {
  return trecho.includes(dia) || trecho.includes(dia.split("-").reverse().join("/"));
}

export function propostasDaReuniao(
  rascunho: z.infer<typeof rascunhoExecucaoSchema>, evidenciaOriginal: string, existentes: AcaoRevisao[],
  novaId: () => string = () => crypto.randomUUID(),
) {
  const texto = normalizarFrase(mascarar(evidenciaOriginal));
  const titulos = new Set(existentes.map(a => chaveDe(a.titulo)));
  const propostas: AcaoRevisao[] = [];
  let semEvidencia = 0, repetidas = 0, semEspaco = 0;
  for (const p of rascunho.acoes) {
    const trecho = mascarar(p.evidencia);
    if (!texto.includes(normalizarFrase(trecho))) { semEvidencia++; continue; }
    const titulo = mascarar(p.titulo);
    if (titulos.has(chaveDe(titulo))) { repetidas++; continue; }
    if (existentes.length + propostas.length >= 20) { semEspaco++; continue; }
    const responsavel = p.responsavel && normalizarFrase(trecho).includes(normalizarFrase(p.responsavel)) ? mascarar(p.responsavel) : "";
    propostas.push({
      id: novaId(), titulo, descricao: mascarar(p.descricao), responsavel,
      prazo: p.prazo && dataNaEvidencia(p.prazo, trecho) ? p.prazo : null,
      criterio: mascarar(p.criterio), resultado: "", estado: "A validar", evidencia: trecho,
    });
    titulos.add(chaveDe(titulo));
  }
  return { propostas, semEvidencia, repetidas, semEspaco };
}

const dataBR = (d: string) => d.split("-").reverse().join("/");

export function textoDaLista(r: Revisao, nome: string, pessoa: string, acoes: AcaoRevisao[], url: string) {
  const dia = r.dados.reuniao?.data ?? r.data;
  // A lista externa contém apenas o que foi confirmado para esta pessoa.
  const itens = acoes.map((a, i) => [
    `${i + 1}. ${mascarar(a.titulo)}`,
    mascarar(a.descricao),
    `Prazo ${a.prazo ? dataBR(a.prazo) : "a combinar"}`,
    ...(a.criterio ? [`Concluído quando ${mascarar(a.criterio)}`] : []),
  ].join("\n"));
  return [
    `Encaminhamentos da reunião com ${mascarar(nome)} em ${dataBR(dia)}`,
    `Para ${pessoa}`,
    "", itens.join("\n\n"), "", `Abrir a revisão no Nexo\n${url}`,
  ].join("\n");
}

export function resumoDaReuniao(r: FonteReuniao) {
  return [
    r.resumo,
    ...(r.combinados.length ? ["Combinados", ...r.combinados.map(t => "• " + t)] : []),
    ...(r.acoes_clinica.length ? ["Ações da clínica", ...r.acoes_clinica.map(t => "• " + t)] : []),
    ...(r.entregas.length ? ["Materiais e entregas", ...r.entregas.map(e => `• ${e.titulo}. ${e.detalhe}`)] : []),
    ...(r.materiais.length ? ["Links registrados", ...r.materiais.map(m => `• ${m.titulo} (${m.url})`)] : []),
    ...(r.pendencias.length ? ["Pontos a confirmar", ...r.pendencias.map(t => "• " + t)] : []),
  ].filter(Boolean).join("\n");
}

export function separarDocumentoDaReuniao(texto: string) {
  const linhas = texto.split(/\r?\n/);
  const inicioTranscricao = linhas.findIndex(l => /^(?:(?:.+?)[\s–—-]+)?transcri(?:ç|c)[aã]o\s*$/i.test(l.trim()));
  const notas = (inicioTranscricao < 0 ? linhas : linhas.slice(0, inicioTranscricao)).join("\n").trim();
  const transcricao = inicioTranscricao < 0 ? "" : linhas.slice(inicioTranscricao + 1).join("\n").trim();
  const resumo = notas.match(/^\s*Resumo\s*\n([\s\S]*?)(?=^\s*(?:Decisões|Próximas etapas|Detalhes)\s*$|(?![\s\S]))/im)?.[1]?.trim().slice(0, 2500) ?? "";
  return { notas, transcricao, resumo };
}
