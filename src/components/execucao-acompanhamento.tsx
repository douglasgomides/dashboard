import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ClipboardList, Copy, ExternalLink, ListChecks, Send, Sparkles } from "lucide-react";
import { chamarAcompanhamento, type PainelAcompanhamento, type ReuniaoDaClinica } from "@/lib/acompanhamento-data";
import {
  nomeDoCanal, prontaParaExecutar, responsavelDaAcao, resumoDaReuniao, textoDaLista,
  type CanalExecucao, type DestinoExecucao,
} from "@/lib/acompanhamento-execucao";
import type { AcaoRevisao, Revisao } from "@/lib/acompanhamento";

export function ReuniaoParaExecucao({ revisao, ia, ocupado, onVincular, onPreparar }: {
  revisao: Revisao;
  ia: boolean;
  ocupado: boolean;
  onVincular: (id: string) => void;
  onPreparar: () => void;
}) {
  const [selecionada, setSelecionada] = useState("");
  const { client_id, dados } = revisao;
  const q = useQuery({
    queryKey: ["acompanhamento-reunioes", client_id],
    queryFn: () => chamarAcompanhamento<{ reunioes: ReuniaoDaClinica[] }>(undefined, undefined, client_id),
    retry: false, staleTime: 60_000,
  });
  return <section className="ac-growth-box ac-execucao-card" aria-label="Preparar execução da reunião">
    <h3>Encaminhamentos da reunião</h3>
    <p>Vincule uma reunião desta clínica ou acrescente as anotações e a transcrição nesta ficha. Os combinados entram no acompanhamento como propostas para conferir.</p>
    <div className="ac-dates">
      <label>Reunião registrada
        <select value={selecionada} onChange={e => setSelecionada(e.target.value)} disabled={q.isPending || !!q.isError}>
          <option value="">{q.isPending ? "Carregando reuniões…" : "Escolha a reunião"}</option>
          {q.data?.reunioes.map(r => <option key={r.id} value={r.id}>{r.data.split("-").reverse().join("/")} · {r.titulo}{r.processada_em ? " · Processada" : ""}</option>)}
        </select>
      </label>
      {q.isError ? <button type="button" className="btn" onClick={() => void q.refetch()}>Recarregar reuniões</button>
        : <button type="button" className="btn" disabled={ocupado || !selecionada} onClick={() => onVincular(selecionada)}>Vincular reunião</button>}
    </div>
    {dados.reuniao && <details className="ac-growth-box">
      <summary>{dados.reuniao.titulo} · resumo e materiais</summary>
      {dados.reuniao.fonte && <p><a href={dados.reuniao.fonte} target="_blank" rel="noreferrer">Abrir anotações de origem <ExternalLink size={14} aria-hidden /></a></p>}
      <p className="ac-execucao-texto">{resumoDaReuniao({ ...dados.reuniao, materiais: [] }) || "Aguardando preparação do resumo."}</p>
      {!!dados.reuniao.materiais.length && <ul>{dados.reuniao.materiais.map((m, i) => <li key={i}><a href={m.url} target="_blank" rel="noreferrer">{m.titulo} <ExternalLink size={14} aria-hidden /></a></li>)}</ul>}
    </details>}
    <button type="button" className="btn primary" disabled={ocupado || !ia || ![dados.reuniao, dados.notas.trim(), dados.transcricao.trim()].some(Boolean)}
      onClick={onPreparar}><Sparkles size={16} />Preparar lista de execução</button>
    {!ia && <p role="status">A preparação automática depende do provedor de IA do Nexo. As ações também podem ser registradas na ficha.</p>}
  </section>;
}

type Grupo = { nome: string; pessoa?: DestinoExecucao; acoes: AcaoRevisao[] };

export function ListaDeExecucao({ revisao, painel, nome, ocupada, alterada, lista, onCopiar, onNotificar, onClickUp }: {
  revisao: Revisao; painel: PainelAcompanhamento; nome: string; ocupada: boolean; alterada: boolean; lista: string;
  onCopiar: (texto: string) => void;
  onNotificar: (pessoa: string, canal: CanalExecucao, acoes: AcaoRevisao[]) => void;
  onClickUp: (acoes: AcaoRevisao[]) => void;
}) {
  const [confirmando, setConfirmando] = useState<{ pessoa: string; canal: CanalExecucao; ids: string[] }>();
  const grupos = new Map<string, Grupo>();
  const prontas = revisao.dados.acoes.filter(prontaParaExecutar);
  const pendentes = revisao.dados.acoes.filter(a => a.estado !== "Concluído" && !prontaParaExecutar(a)).length;
  for (const acao of prontas) {
    const pessoa = responsavelDaAcao(acao.responsavel, painel.execucao?.pessoas ?? []);
    const nomeGrupo = pessoa?.nome ?? acao.responsavel.trim();
    const chave = pessoa?.id ?? `manual:${nomeGrupo.toLocaleLowerCase("pt-BR")}`;
    const grupo = grupos.get(chave) ?? { nome: nomeGrupo, pessoa, acoes: [] };
    grupo.acoes.push(acao);
    grupos.set(chave, grupo);
  }
  const notificacoes = painel.execucao?.notificacoes.filter(e => e.revisao_id === revisao.id) ?? [];
  const tarefas = painel.envios.filter(e => e.revisao_id === revisao.id);
  return <section className="ac-growth-box ac-execucao-card" aria-label="Listas por responsável">
    <h3><ClipboardList size={17} aria-hidden /> Listas por responsável</h3>
    <p>{prontas.length} prontas para execução{pendentes ? ` · ${pendentes} aguardam confirmação ou dependem do cliente` : ""}.</p>
    {grupos.size === 0 && <p>Confirme a ação e preencha o responsável e a descrição para montar a lista.</p>}
    {[...grupos].map(([chave, grupo]) => {
      const pessoa = grupo.pessoa;
      const novasClickUp = grupo.acoes.filter(a => a.prazo && a.criterio.trim() && !tarefas.some(e => e.acao_id === a.id));
      const paraCanal = (canal: CanalExecucao) => grupo.acoes.filter(a => !notificacoes.some(e =>
        e.acao_id === a.id && e.pessoa === pessoa?.id && e.canal === canal,
      ));
      const selecao = confirmando?.pessoa === pessoa?.id && confirmando ? confirmando : null;
      const porEnviar = selecao ? paraCanal(selecao.canal).filter(a => selecao.ids.includes(a.id)) : [];
      return <article className="ac-growth-box ac-execucao-card" key={chave}>
        <h4>{grupo.nome}</h4>
        <ul>{grupo.acoes.map(a => <li key={a.id}>{a.titulo} · {a.prazo?.split("-").reverse().join("/") ?? "Prazo a combinar"}
          {notificacoes.filter(e => e.acao_id === a.id && e.pessoa === pessoa?.id).map(e =>
            <small key={e.canal}> · {nomeDoCanal[e.canal]} {e.estado === "confirmado" ? "confirmado" : e.estado === "incerto" ? "sem confirmação" : "em envio"}</small>)}
        </li>)}</ul>
        <div className="ac-head-actions">
          <button type="button" className="btn" disabled={ocupada || alterada} onClick={() => {
            const url = new URL("/admin/acompanhamento", window.location.origin);
            url.searchParams.set("revisao", revisao.id);
            url.searchParams.set("aba", "acoes");
            onCopiar(textoDaLista(revisao, nome, grupo.nome, grupo.acoes, url.href));
          }}><Copy size={16} />Copiar lista</button>
          {pessoa?.canais.map(canal => {
            const acoes = paraCanal(canal);
            return <button type="button" className="btn" key={canal} disabled={ocupada || alterada || !acoes.length}
              onClick={() => setConfirmando({ pessoa: pessoa.id, canal, ids: acoes.map(a => a.id) })}>
              <Send size={16} />Revisar envio por {nomeDoCanal[canal]} ({acoes.length})
            </button>;
          })}
          {painel.clickup && pessoa?.clickup && <button type="button" className="btn" disabled={ocupada || alterada || !lista || !novasClickUp.length}
            onClick={() => onClickUp(novasClickUp)}><ListChecks size={16} />Criar tarefas no ClickUp ({novasClickUp.length})</button>}
        </div>
        {!pessoa?.canais.length && <p>Envio por e-mail ou WhatsApp depende do canal configurado para esta pessoa.</p>}
        {painel.clickup && pessoa?.clickup && grupo.acoes.some(a => !a.prazo || !a.criterio.trim()) && <p>Preencha prazo e critério para levar essas ações ao ClickUp.</p>}
        {!!selecao && <div className="ac-growth-box ac-execucao-card">
          <h4>Enviar {porEnviar.length} ações por {nomeDoCanal[selecao.canal]} para {grupo.nome}</h4>
          <ol>{porEnviar.map(a => <li key={a.id}><b>{a.titulo}</b><p>{a.descricao}</p>{a.criterio && <p>Concluído quando {a.criterio}.</p>}</li>)}</ol>
          <div className="ac-head-actions">
            <button type="button" className="btn primary" disabled={ocupada || alterada || !porEnviar.length}
              onClick={() => { setConfirmando(undefined); onNotificar(selecao.pessoa, selecao.canal, porEnviar); }}>Confirmar envio</button>
            <button type="button" className="btn" onClick={() => setConfirmando(undefined)}>Voltar</button>
          </div>
        </div>}
      </article>;
    })}
  </section>;
}
