import { useQuery } from "@tanstack/react-query";
import { ExternalLink, Presentation, RefreshCw } from "lucide-react";
import { useState } from "react";
import { fmtFormatKey } from "@/lib/report-metrics";
import {
  agendaCoerente, agendaVazia, deltaCrescimento, janelaFechada, janelasCrescimento,
  leituraCrescimento, METRICAS_CRESCIMENTO, mesmaJanela, periodoCrescimento,
  ultimoDiaCrescimento, valorCrescimento,
  type AgendaCrescimento, type ComparativoCrescimento, type IdMetricaCrescimento, type JanelaCrescimento,
} from "@/lib/crescimento-acompanhamento";
import {
  comparativoDaLeitura, conteudosDaJanela, lerCrescimento,
  type LeituraCrescimento,
} from "@/lib/crescimento-acompanhamento-data";
import { CartoesComparativo } from "./pauta-acompanhamento";
import "@/styles/crescimento-acompanhamento.css";

const grupos: { nome: string; ids: IdMetricaCrescimento[] }[] = [
  { nome: "Agenda e receita", ids: ["realizadas", "vagas", "ocupacao", "primeirasAgendadas", "presenca", "receita"] },
  { nome: "Comercial e CRM", ids: ["pessoasNovas", "agendaram", "compareceram", "vendas", "origem"] },
  { nome: "Conteúdo e Instagram", ids: ["alcance", "interacoes", "seguidores", "saldoSeguidores", "posts"] },
  { nome: "Facebook e Instagram pagos", ids: ["gasto", "impressoes", "cliques", "ctr", "cpc", "conversas"] },
];

function TabelaCrescimento({ comparativo }: { comparativo: ComparativoCrescimento }) {
  return <div className="ac-growth-table" role="region" aria-label="Comparativo de indicadores" tabIndex={0}>
    <table>
      <thead><tr><th scope="col">Indicador e fonte</th><th scope="col">Período atual</th><th scope="col">Período anterior</th><th scope="col">Variação</th><th scope="col">Como interpretar</th></tr></thead>
      {grupos.map(g => <tbody key={g.nome} aria-label={g.nome}>
        <tr className="ac-growth-group"><th colSpan={5} scope="rowgroup">{g.nome}</th></tr>
        {g.ids.map(id => {
          const def = METRICAS_CRESCIMENTO[id];
          const a = comparativo.metricas[id]?.atual ?? null;
          const b = comparativo.metricas[id]?.anterior ?? null;
          return <tr key={id}><th scope="row">{def.rotulo}<small>{def.fonte}</small></th>
            <td>{valorCrescimento(id, a)}</td><td>{valorCrescimento(id, b)}</td><td>{deltaCrescimento(id, a, b)}</td>
            <td>{def.leitura}{comparativo.metricas[id]?.observacao && <small>{comparativo.metricas[id]?.observacao}</small>}</td></tr>;
        })}
      </tbody>)}
    </table>
  </div>;
}

const camposAgenda = [
  ["vagas", "Vagas oferecidas"],
  ["primeirasAgendadas", "Primeiras consultas agendadas para a janela"],
  ["realizadas", "Primeiras consultas realizadas"],
  ["receita", "Receita recebida (R$)"],
] as const;

function FormAgenda({ janela, agendas, onAgenda }: {
  janela: JanelaCrescimento; agendas: AgendaCrescimento[]; onAgenda: (agenda: AgendaCrescimento) => void;
}) {
  const agenda = agendas.find(a => mesmaJanela(a, janela)) ?? agendaVazia(janela);
  return <details className="ac-growth-box">
    <summary>Agenda e receita · {periodoCrescimento(janela)}</summary>
    <p>Preencha com a recepção. Registre o documento, sistema ou responsável que confirmou os números. Campos vazios ficam a confirmar.</p>
    <div className="ac-growth-fields">
      {camposAgenda.map(([id, rotulo]) => <label className="ac-field" key={id}>
        <span>{rotulo}</span>
        <input type="number" min="0" max={id === "receita" ? 1_000_000_000 : 10_000_000}
          step={id === "receita" ? "0.01" : "1"} value={agenda[id] ?? ""}
          onChange={e => {
            const n = e.target.valueAsNumber;
            if (e.target.value === "") onAgenda({ ...agenda, [id]: null });
            else if (Number.isFinite(n) && e.target.validity.valid) onAgenda({ ...agenda, [id]: n });
          }} />
      </label>)}
      <label className="ac-field ac-growth-wide">
        <span>Fonte ou responsável pela confirmação</span>
        <input value={agenda.evidencia} maxLength={500} onChange={e => onAgenda({ ...agenda, evidencia: e.target.value })} />
      </label>
    </div>
    {camposAgenda.some(([id]) => agenda[id] != null) && !agenda.evidencia.trim()
      && <p role="status">Inclua a fonte para os valores aparecerem no comparativo.</p>}
    {!agendaCoerente(agenda) && <p role="status">Confira as contagens. As realizadas ultrapassam as vagas ou os agendamentos da mesma janela.</p>}
  </details>;
}

function TabelaDeCorte({ titulo, rows, formato = false }: {
  titulo: string; rows: { nome: string; atual: number | null; anterior: number | null }[]; formato?: boolean;
}) {
  if (!rows.length) return <p>Aguardando uma base comparável nestes recortes.</p>;
  return <div className="ac-growth-table" role="region" aria-label={titulo} tabIndex={0}>
    <table><thead><tr><th scope="col">{formato ? "Formato" : "Origem registrada"}</th><th scope="col">Atual</th><th scope="col">Anterior</th><th scope="col">Variação</th></tr></thead>
      <tbody>{rows.map((r, i) => <tr key={i}><th scope="row">{formato ? fmtFormatKey(r.nome) || r.nome : r.nome}</th>
        <td>{valorCrescimento("posts", r.atual)}</td><td>{valorCrescimento("posts", r.anterior)}</td>
        <td>{deltaCrescimento("posts", r.atual, r.anterior)}</td></tr>)}</tbody>
    </table>
  </div>;
}

function DestaquesPublicacoes({ leitura }: { leitura: LeituraCrescimento }) {
  const atual = conteudosDaJanela(leitura.atual, leitura.j.atual);
  return <>
    {!!atual?.destaques.length && <><h4>Peças para revisar pelo volume de compartilhamentos</h4>
      <p>Os números das peças são acumulados até a consulta. Para validar um teste, compare peças após o mesmo tempo de publicação e confira se houve impulsionamento.</p>
      <ul>{atual.destaques.map(p => <li key={p.id}>
        {p.permalink?.startsWith("https://www.instagram.com/") ? <a href={p.permalink} target="_blank" rel="noreferrer">Abrir publicação <ExternalLink size={13} aria-hidden /></a> : fmtFormatKey(p.format ?? "") || "Publicação"}
        {" · "}{valorCrescimento("interacoes", p.shares)} compartilhamentos
      </li>)}</ul>
    </>}
  </>;
}

type Props = {
  clientId: string;
  periodo: JanelaCrescimento;
  agendas: AgendaCrescimento[];
  captura?: ComparativoCrescimento;
  onPeriodo: (periodo: JanelaCrescimento) => void;
  onAgenda: (agenda: AgendaCrescimento) => void;
  onCaptura: (captura: ComparativoCrescimento) => void;
};

export function useIndicadoresRevisao(clientId: string, periodo: JanelaCrescimento, enabled = true) {
  return useQuery({
    queryKey: ["crescimento-acompanhamento", clientId, periodo.de, periodo.ate],
    queryFn: () => lerCrescimento(clientId, periodo.de, periodo.ate),
    enabled: enabled && periodo.ate <= ultimoDiaCrescimento() && !!janelasCrescimento(periodo.de, periodo.ate),
    retry: false,
    staleTime: 5 * 60_000,
  });
}

export function CrescimentoAcompanhamento({ clientId, periodo, agendas, captura, onPeriodo, onAgenda, onCaptura }: Props) {
  const [apresentar, setApresentar] = useState(false);
  const [confirmacao, setConfirmacao] = useState("");
  const limite = ultimoDiaCrescimento();
  const janelas = periodo.ate <= limite ? janelasCrescimento(periodo.de, periodo.ate) : null;
  const q = useIndicadoresRevisao(clientId, periodo);
  const comparativo = q.data ? comparativoDaLeitura(q.data, agendas) : null;
  const salvoDaJanela = captura && mesmaJanela(captura, periodo);
  const visivel = apresentar && salvoDaJanela ? captura : comparativo ?? (salvoDaJanela ? captura : null);
  function mudar(janela: JanelaCrescimento) {
    setConfirmacao("");
    onPeriodo(janela);
  }
  return <div className="ac-growth">
    <header className="ac-section-head"><div><h3>Acompanhamento de crescimento</h3>
      <p>Primeiras consultas realizadas, desempenho de conteúdo, mídia paga e atendimento na mesma janela.</p>
    </div><button type="button" className="btn" aria-pressed={apresentar} onClick={() => setApresentar(v => !v)}>
      <Presentation size={17} />{apresentar ? "Sair da apresentação" : "Apresentar comparativo"}
    </button></header>
    {!apresentar && <div className="ac-growth-periodo">
      <div className="ac-head-actions">
        {([7, 30] as const).map(d => <button key={d} type="button" className="btn" onClick={() => mudar(janelaFechada(limite, d))}>Últimos {d} dias</button>)}
      </div>
      <label>De<input type="date" value={periodo.de} max={limite} onChange={e => mudar({ ...periodo, de: e.target.value })} /></label>
      <label>Até<input type="date" value={periodo.ate} max={limite} onChange={e => mudar({ ...periodo, ate: e.target.value })} /></label>
      <button type="button" className="btn" disabled={!janelas || q.isFetching} onClick={() => void q.refetch()}><RefreshCw size={16} />Atualizar fontes</button>
    </div>}
    {!janelas && <p role="status">Escolha até 90 dias fechados. O último dia disponível para seleção é {limite.split("-").reverse().join("/")}.</p>}
    {janelas && <>
      <p className="ac-growth-windows"><strong>Atual</strong> {periodoCrescimento(janelas.atual)} <strong>Anterior</strong> {periodoCrescimento(janelas.anterior)} <span>{janelas.dias} dias em cada janela</span></p>
      {q.isFetching && !visivel && <p role="status">Consultando fontes das duas janelas…</p>}
      {q.isError && <p role="alert">A consulta falhou. Use Atualizar fontes para tentar novamente.</p>}
      {!apresentar && <div className="ac-growth-agenda">
        <FormAgenda janela={janelas.atual} agendas={agendas} onAgenda={a => { setConfirmacao(""); onAgenda(a); }} />
        <FormAgenda janela={janelas.anterior} agendas={agendas} onAgenda={a => { setConfirmacao(""); onAgenda(a); }} />
      </div>}
      {visivel && <>
        <div className="ac-growth-reading"><h4>O que mudou e o que conferir</h4>
          <ul>{leituraCrescimento(visivel.metricas).map(n => <li key={n}>{n}</li>)}</ul>
          {apresentar && salvoDaJanela && <p>Comparativo anexado em {new Date(captura.capturado_em).toLocaleString("pt-BR")}.</p>}
        </div>
        <CartoesComparativo comparativo={visivel} />
        <details className="ac-growth-box">
          <summary>Todos os indicadores e fontes</summary>
          <TabelaCrescimento comparativo={visivel} />
        </details>
        <details className="ac-growth-box" open={apresentar}>
          <summary>Publicações por formato</summary>
          <TabelaDeCorte titulo="Formatos publicados" rows={visivel.cortes?.formatos ?? []} formato />
          {q.data && !apresentar && <DestaquesPublicacoes leitura={q.data} />}
        </details>
        <details className="ac-growth-box" open={apresentar}>
          <summary>Pessoas novas por origem no CRM</summary>
          <TabelaDeCorte titulo="Pessoas novas por origem" rows={visivel.cortes?.origens ?? []} />
        </details>
      </>}
      {!!q.data && !apresentar && <>
        <details className="ac-growth-box"><summary>Cobertura das fontes</summary>
          {(["atual", "anterior"] as const).map(k => <div key={k}><h4>Período {k}</h4>
            {q.data[k].avisos.length ? <ul>{q.data[k].avisos.map(a => <li key={a}>{a}</li>)}</ul> : <p>As fontes consultadas retornaram dados para esta janela.</p>}
          </div>)}
        </details>
        <button type="button" className="btn primary" disabled={!comparativo || q.isFetching} onClick={() => {
          if (!comparativo) return;
          onCaptura(comparativo);
          setConfirmacao("Comparativo anexado à ficha. Use Salvar para incluí-lo na apresentação e no relatório da carteira.");
        }}>Anexar comparativo ao relatório</button>
        {!!confirmacao && <p role="status">{confirmacao}</p>}
      </>}
    </>}
  </div>;
}
