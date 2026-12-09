import { ArrowDown, ArrowRight, ArrowUp, CalendarDays, ChartNoAxesCombined, CircleCheck, Clock3, Megaphone, MousePointerClick, Sparkles, Users } from "lucide-react";
import {
  deltaCrescimento, janelasCrescimento, periodoCrescimento, valorCrescimento,
  type ComparativoCrescimento, type IdMetricaCrescimento,
} from "@/lib/crescimento-acompanhamento";

const metricas = [
  { id: "pessoasNovas", label: "Novos leads", fonte: "CRM", Icon: Users },
  { id: "agendaram", label: "Agendamentos", fonte: "CRM", Icon: CalendarDays },
  { id: "vendas", label: "Pessoas que compraram", fonte: "CRM", Icon: CircleCheck },
  { id: "seguidores", label: "Novos seguidores", fonte: "Instagram", Icon: ChartNoAxesCombined },
  { id: "gasto", label: "Investimento", fonte: "Meta Ads", Icon: Megaphone },
  { id: "ctr", label: "CTR de link", fonte: "Meta Ads", Icon: MousePointerClick },
] satisfies { id: IdMetricaCrescimento; label: string; fonte: string; Icon: typeof Users }[];

export function Pauta40Minutos({ abrirAcoes }: { abrirAcoes: () => void }) {
  return <nav className="ac-pauta-ritmo" aria-label="Pauta de até 40 minutos">
    <strong><Clock3 size={17} aria-hidden /> Até 40 min</strong>
    <a href="#ac-pauta-dados"><b>5 min</b><span>Indicadores</span></a>
    <a href="#ac-pauta-prioridades"><b>10 min</b><span>O que mudou</span></a>
    <a href="#ac-pauta-decisoes"><b>15 min</b><span>Decisões</span></a>
    <button type="button" onClick={abrirAcoes}><b>10 min</b><span>Ações e prazos</span></button>
  </nav>;
}

export function CartoesComparativo({ comparativo }: { comparativo: ComparativoCrescimento }) {
  return <div className="ac-kpis" aria-label="Indicadores principais">
    {metricas.map(({ id, label, fonte, Icon }) => {
      const atual = comparativo.metricas[id]?.atual ?? null;
      const anterior = comparativo.metricas[id]?.anterior ?? null;
      const largura = Math.max(Math.abs(atual ?? 0), Math.abs(anterior ?? 0));
      const direcao = atual == null || anterior == null || atual === anterior ? null : atual > anterior ? "alta" : "baixa";
      const Seta = direcao === "alta" ? ArrowUp : ArrowDown;
      return <article className="ac-kpi" key={id} aria-label={label}>
        <div className="ac-kpi-top"><span className="ac-kpi-icon"><Icon size={17} aria-hidden /></span><span>{fonte}</span></div>
        <h4>{label}</h4>
        <strong className={atual == null ? "ac-kpi-aguarda" : ""}>{valorCrescimento(id, atual)}</strong>
        {(atual != null || anterior != null) && <>
          <div className="ac-kpi-barras" aria-hidden="true">
            <span><i style={{ width: atual != null && largura > 0 ? `${Math.abs(atual) * 100 / largura}%` : "0%" }} /></span>
            <span><i style={{ width: anterior != null && largura > 0 ? `${Math.abs(anterior) * 100 / largura}%` : "0%" }} /></span>
          </div>
          <div className="ac-kpi-compare">
            {anterior != null && <span>Antes {valorCrescimento(id, anterior)}</span>}
            <span className="ac-kpi-delta">{direcao && <Seta size={13} aria-hidden />}{deltaCrescimento(id, atual, anterior)}</span>
          </div>
        </>}
      </article>;
    })}
  </div>;
}

export function DadosDaPauta({ comparativo, carregando, erro, abrirIndicadores, anexar, preparar, preparando }: {
  comparativo: ComparativoCrescimento | null;
  carregando: boolean;
  erro: boolean;
  abrirIndicadores: () => void;
  anexar: () => void;
  preparar?: () => void;
  preparando: boolean;
}) {
  const janelas = comparativo && janelasCrescimento(comparativo.de, comparativo.ate);
  return <section id="ac-pauta-dados" className="ac-pauta-section" aria-labelledby="ac-pauta-dados-titulo">
    <header className="ac-pauta-heading">
      <div><h3 id="ac-pauta-dados-titulo">Indicadores da reunião</h3>
        {janelas && <p><strong>{periodoCrescimento(janelas.atual)}</strong> · Comparado a {periodoCrescimento(janelas.anterior)}</p>}
      </div>
      <div className="ac-head-actions">
        {preparar && <button type="button" className="btn primary" disabled={preparando} onClick={preparar}><Sparkles size={16} aria-hidden />Sugerir pauta e decisões</button>}
        {comparativo && <button type="button" className="btn" onClick={anexar}>Anexar à revisão</button>}
        <button type="button" className="btn ac-pauta-link" onClick={abrirIndicadores}>Ver indicadores <ArrowRight size={16} aria-hidden /></button>
      </div>
    </header>
    {comparativo ? <CartoesComparativo comparativo={comparativo} /> :
      <p className="ac-pauta-vazio" role="status">{carregando ? "Carregando indicadores do dashboard…" : erro ? "O dashboard não respondeu. Veja as fontes na aba Indicadores." : "Confira as datas para carregar o comparativo."}</p>}
  </section>;
}
