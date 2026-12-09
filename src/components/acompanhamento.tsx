import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Search, Plus, Sparkles, ClipboardCheck, ExternalLink, Save, MessageSquare, CalendarDays, Loader2, Copy, Check, AlertCircle, ChartNoAxesCombined, Link2, ArrowRight, ClipboardList, ChevronDown } from "lucide-react";
import { chamarAcompanhamento, type PainelAcompanhamento } from "@/lib/acompanhamento-data";
import { DESTINOS_SUGESTAO, ESTADOS_ACAO, atrasoDaAcao, fichaVazia, novaAcao, tarefaDaAcao, type AcaoRevisao, type FichaRevisao, type Revisao, type SugestaoFicha } from "@/lib/acompanhamento";
import { textoDoArquivo } from "@/lib/reunioes-arquivo";
import { janelasCrescimento, leituraCrescimento, mesmaJanela } from "@/lib/crescimento-acompanhamento";
import { CrescimentoAcompanhamento, useIndicadoresRevisao } from "./crescimento-acompanhamento";
import { comparativoDaLeitura } from "@/lib/crescimento-acompanhamento-data";
import { DadosDaPauta, Pauta40Minutos } from "./pauta-acompanhamento";
import { ListaDeExecucao, ReuniaoParaExecucao } from "./execucao-acompanhamento";
import { nomeDoCanal, prontaParaExecutar, type CanalExecucao } from "@/lib/acompanhamento-execucao";
import { RelatorioAcompanhamento } from "./relatorio-acompanhamento";
import "@/styles/acompanhamento.css";

const hoje = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Fortaleza" }).format(new Date());
const dataBR = (v: string | null) => v ? new Date(`${v}T12:00:00Z`).toLocaleDateString("pt-BR", { timeZone: "America/Fortaleza" }) : "A definir";
const chaveDaCarteira = (revisaoId?: string) => ["acompanhamento", revisaoId ?? null] as const;
const iniciais = (v: string) => v.replace(/^Dra?\.?\s*/i, "").split(" ").slice(0, 2).map(t => t[0]).join("");
const erroTexto = (e: unknown) => e instanceof Error ? e.message : "Não foi possível concluir.";
type AbaRevisao = "revisao" | "indicadores" | "reunioes" | "acoes";

export function Acompanhamento({ revisaoId, abaInicial }: { revisaoId?: string; abaInicial?: AbaRevisao } = {}) {
  const chave = chaveDaCarteira(revisaoId);
  const query = useQuery({ queryKey: chave, queryFn: () => chamarAcompanhamento<PainelAcompanhamento>(undefined, revisaoId), retry: false });
  const [busca, setBusca] = useState("");
  const [selecionada, setSelecionada] = useState<string | null>(revisaoId ?? null);
  const [novo, setNovo] = useState(false);
  const [relatorio, setRelatorio] = useState(false);
  const [clienteNovo, setClienteNovo] = useState("");
  const [erroNova, setErroNova] = useState("");
  const [temAlteracao, setTemAlteracao] = useState(false);
  if (query.isPending) return <div className="ac-loading" role="status"><Loader2 className="animate-spin" />Carregando revisões da equipe…</div>;
  if (query.isError) return <div className="ac-error" role="alert"><AlertCircle /><p>{erroTexto(query.error)}</p><button type="button" className="btn" onClick={() => void query.refetch()}>Tentar novamente</button></div>;
  const { revisoes, clientes } = query.data;
  const maisRecentes = new Map<string, Revisao>();
  for (const r of revisoes) if (!maisRecentes.has(r.client_id)) maisRecentes.set(r.client_id, r);
  const lista = [...maisRecentes.values()].filter(r => (r.clients?.name ?? "").toLocaleLowerCase().includes(busca.toLocaleLowerCase()));
  const selecionadaReal = selecionada ? revisoes.find(r => r.id === selecionada) : revisoes[0];
  const nome = (r: Revisao) => r.clients?.name ?? clientes.find(c => c.id === r.client_id)?.name ?? "Cliente";
  const pendentes = [...maisRecentes.values()].reduce((n, r) => n + r.dados.acoes.filter(a => a.estado !== "Concluído").length, 0);
  const atrasadas = [...maisRecentes.values()].reduce((n, r) => n + r.dados.acoes.filter(a => atrasoDaAcao(a, hoje())).length, 0);
  return <div className="ac-app">
    <div className="ac-intro"><p>{maisRecentes.size} {maisRecentes.size === 1 ? "cliente acompanhado" : "clientes acompanhados"} · {pendentes} {pendentes === 1 ? "ação aberta" : "ações abertas"}{atrasadas > 0 ? ` · ${atrasadas} com prazo vencido` : ""}</p><div className="ac-head-actions"><button type="button" className="btn" disabled={temAlteracao} onClick={() => setRelatorio(!relatorio)}>Relatório semanal</button><button type="button" className="btn primary" disabled={temAlteracao} onClick={() => setNovo(!novo)}><Plus size={18} />Nova revisão</button></div></div>
    {relatorio && <RelatorioAcompanhamento painel={query.data} bloqueado={temAlteracao} />}
    {novo && <div className="ac-new"><label htmlFor="ac-client">Cliente</label><select id="ac-client" value={clienteNovo} onChange={e => setClienteNovo(e.target.value)}><option value="">Escolha o cliente</option>{clientes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select><button type="button" className="btn" disabled={!clienteNovo} onClick={async () => {
      try {
        const r: Revisao = { id: crypto.randomUUID(), client_id: clienteNovo, data: hoje(), titulo: "Revisão semanal", prioridade: "Média", proxima_checagem: null, versao: 0, dados: fichaVazia() };
        const { revisao } = await chamarAcompanhamento<{ revisao: Revisao }>({ acao: "salvar", revisao: r });
        await query.refetch(); setSelecionada(revisao.id); setNovo(false);
      } catch (e) { setErroNova(erroTexto(e)); }
    }}>Criar revisão</button>{erroNova && <p role="alert">{erroNova}</p>}</div>}
    <div className="ac-layout">
      <aside className="ac-clients" aria-label="Clientes acompanhados"><label className="ac-search"><Search size={18} /><input aria-label="Buscar cliente" placeholder="Buscar cliente" value={busca} onChange={e => setBusca(e.target.value)} /></label>
        {lista.length === 0 && <p className="ac-empty">Nenhuma revisão encontrada. Crie a primeira revisão de um cliente.</p>}
        {lista.map(r => <button type="button" disabled={temAlteracao} className={`ac-client ${selecionadaReal?.client_id === r.client_id ? "selected" : ""}`} key={r.id} onClick={() => setSelecionada(r.id)} aria-pressed={selecionadaReal?.client_id === r.client_id}>
          <span className="ac-avatar" aria-hidden>{iniciais(nome(r))}</span><span><strong>{nome(r)}</strong><span>{dataBR(r.data)} · {r.prioridade}</span><small>{r.dados.acoes.filter(a => a.estado !== "Concluído").length} ações abertas</small></span>
        </button>)}
      </aside>
      {!selecionadaReal && selecionada && <p role="status">Revisão do link indisponível. Escolha uma revisão na lista.</p>}
      {selecionadaReal && <EditorRevisao key={selecionadaReal.id} registro={selecionadaReal} painel={query.data} nome={nome(selecionadaReal)} chave={chave} abaInicial={abaInicial} onSelecionar={setSelecionada} onAlteracao={setTemAlteracao} />}
    </div>
  </div>;
}
function EditorRevisao({ registro, painel, nome, chave, abaInicial, onSelecionar, onAlteracao }: {
  registro: Revisao; painel: PainelAcompanhamento; nome: string; chave: ReturnType<typeof chaveDaCarteira>;
  abaInicial?: AbaRevisao; onSelecionar: (id: string) => void; onAlteracao: (valor: boolean) => void;
}) {
  const qc = useQueryClient();
  const [r, setR] = useState(registro);
  const [aba, setAba] = useState<AbaRevisao>(abaInicial ?? "revisao");
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const [pergunta, setPergunta] = useState("");
  const [listaClickUp, setListaClickUp] = useState(painel.execucao?.lista ?? "");
  const [fontesIA, setFontesIA] = useState<{ numero: number; id: string; data: string; titulo: string }[]>([]);
  const [sugestoes, setSugestoes] = useState<SugestaoFicha[]>([]);
  const [escolhidas, setEscolhidas] = useState<number[]>([]);
  const sugestoesRef = useRef<HTMLElement>(null);
  const periodo = { de: r.dados.periodo_de, ate: r.dados.periodo_ate };
  const indicadores = useIndicadoresRevisao(r.client_id, periodo, aba === "revisao");
  const comparativo = indicadores.data ? comparativoDaLeitura(indicadores.data, r.dados.agendas ?? []) : null;
  const comparativoDaPauta = comparativo ?? (r.dados.comparativo && mesmaJanela(r.dados.comparativo, periodo) ? r.dados.comparativo : null);
  const pendentesDaPauta = r.dados.acoes.filter(a => a.estado !== "Concluído");
  const semCombinado = pendentesDaPauta.filter(a => !prontaParaExecutar(a)).length;
  const alterado = JSON.stringify(r) !== JSON.stringify(registro);
  const anterior = painel.revisoes.find(v => v.client_id === r.client_id && v.data < r.data);
  useEffect(() => {
    onAlteracao(alterado || !!ocupado);
    const proteger = (event: BeforeUnloadEvent) => { if (alterado) event.preventDefault(); };
    window.addEventListener("beforeunload", proteger);
    return () => { window.removeEventListener("beforeunload", proteger); onAlteracao(false); };
  }, [alterado, ocupado, onAlteracao]);
  const historico = painel.revisoes.filter(v => v.client_id === r.client_id);
  const campo = <K extends keyof FichaRevisao>(k: K, valor: FichaRevisao[K]) => setR(v => ({ ...v, dados: { ...v.dados, [k]: valor } }));
  const acaoCampo = (id: string, mudanca: Partial<AcaoRevisao>) => campo("acoes", r.dados.acoes.map(a => a.id === id ? { ...a, ...mudanca } : a));
  async function operar(tipo: string, fn: () => Promise<void>) {
    setOcupado(tipo); setErro(""); setAviso("");
    try { await fn(); } catch (e) { setErro(erroTexto(e)); } finally { setOcupado(null); }
  }
  async function salvar() {
    const result = await chamarAcompanhamento<{ revisao: Revisao }>({ acao: "salvar", revisao: r });
    atualizarRevisao(result.revisao);
    return result.revisao;
  }
  function atualizarRevisao(revisao: Revisao) {
    setR(revisao);
    qc.setQueryData<PainelAcompanhamento>(chave, atual => atual ? { ...atual, revisoes: atual.revisoes.map(v => v.id === revisao.id ? revisao : v) } : atual);
  }
  function vincularReuniao(reuniao_id: string) {
    void operar("vincular", async () => {
      const atual = alterado ? await salvar() : r;
      const { revisao } = await chamarAcompanhamento<{ revisao: Revisao }>({
        acao: "vincular_reuniao", id: atual.id, reuniao_id, versao: atual.versao,
      });
      atualizarRevisao(revisao); setAviso("Reunião vinculada à ficha.");
    });
  }
  function prepararLista() {
    void operar("preparar", async () => {
      const atual = alterado ? await salvar() : r;
      const result = await chamarAcompanhamento<{ revisao: Revisao; adicionadas: number; semEvidencia: number; repetidas: number; semEspaco: number }>({
        acao: "preparar_execucao", id: atual.id, versao: atual.versao,
      });
      atualizarRevisao(result.revisao);
      const resumo = result.adicionadas ? `${result.adicionadas} ${result.adicionadas === 1 ? "ação adicionada como proposta" : "ações adicionadas como propostas"}. Confira o trecho, o responsável e o prazo.` : "Resumo atualizado. Nenhuma ação nova comprovada para adicionar.";
      const avisos = [resumo, ...(result.semEvidencia ? [`${result.semEvidencia} sugestões sem trecho correspondente.`] : []),
        ...(result.semEspaco ? [`${result.semEspaco} não couberam na ficha. Consulte a reunião para completar.`] : [])];
      setAviso(avisos.join(" "));
      if (result.adicionadas) setAba("acoes");
    });
  }
  function notificarPessoa(pessoa: string, canal: CanalExecucao, acoes: AcaoRevisao[]) {
    void operar("notificar", async () => {
      try {
        const { quantidade } = await chamarAcompanhamento<{ quantidade: number }>({
          acao: "notificar_execucao", id: r.id, versao: r.versao, pessoa, canal, acoes: acoes.map(a => a.id),
        });
        setAviso(`Envio por ${nomeDoCanal[canal]} confirmado para ${quantidade} ${quantidade === 1 ? "ação" : "ações"}.`);
      } finally { await qc.invalidateQueries({ queryKey: chave }); }
    });
  }
  function criarTarefas(acoes: AcaoRevisao[]) {
    void operar("clickup", async () => {
      const falhas: string[] = [];
      let criadas = 0;
      try {
        for (const a of acoes) {
          try {
            await chamarAcompanhamento({ acao: "clickup", id: r.id, acao_id: a.id, versao: r.versao, lista_id: listaClickUp, mapeado: true });
            criadas++;
          } catch { falhas.push(a.titulo); }
        }
      } finally { await qc.invalidateQueries({ queryKey: chave }); }
      if (criadas) setAviso(`${criadas} ${criadas === 1 ? "tarefa confirmada" : "tarefas confirmadas"} no ClickUp.`);
      if (falhas.length) setErro(`Confira o status no ClickUp para ${falhas.join(", ")}.`);
    });
  }
  async function perguntar(texto = pergunta, focarSugestoes = false) {
    if (texto.trim().length < 3) return;
    await operar("ia", async () => {
      const atual = alterado ? await salvar() : r;
      const response = await chamarAcompanhamento<{ revisao: Revisao; resposta: { sugestoes: string[]; preenchimento?: SugestaoFicha[] }; fontes: typeof fontesIA }>({
        acao: "perguntar", id: atual.id, versao: atual.versao, pergunta: texto, indicadores: comparativoDaPauta ?? undefined,
      });
      setR(response.revisao); setFontesIA(response.fontes);
      setSugestoes(response.resposta.preenchimento?.length
        ? response.resposta.preenchimento
        : response.resposta.sugestoes.map(texto => ({ destino: "acao", texto })));
      setEscolhidas([]); setPergunta("");
      if (focarSugestoes) sugestoesRef.current?.scrollIntoView({ block: "nearest" });
      // Atualiza a linha da carteira sem recriar o editor e perder a resposta visível.
      qc.setQueryData<PainelAcompanhamento>(chave, atualPainel => atualPainel ? { ...atualPainel, revisoes: atualPainel.revisoes.map(v => v.id === r.id ? response.revisao : v) } : atualPainel);
    });
  }
  function aplicarSugestoes() {
    const dados = { ...r.dados, acoes: [...r.dados.acoes] };
    const usadas: number[] = [];
    const ultrapassam: number[] = [];
    for (const i of escolhidas) {
      const { destino, texto } = sugestoes[i];
      const v = texto.trim();
      if (!v) continue;
      if (destino === "acao") {
        if (!dados.acoes.some(a => a.descricao === v || a.titulo === v)) {
          if (dados.acoes.length >= 20) { ultrapassam.push(i); continue; }
          dados.acoes.push({ ...novaAcao(), titulo: v.slice(0, 200), descricao: v });
        }
      } else {
        const atual = dados[destino]?.trim() ?? "";
        const proximo = [atual, v].filter(Boolean).join("\n\n");
        if (!atual.split("\n\n").includes(v)) {
          if (proximo.length > 3000) { ultrapassam.push(i); continue; }
          dados[destino] = proximo;
        }
      }
      usadas.push(i);
    }
    setR(v => ({ ...v, dados }));
    setSugestoes(s => s.filter((_, i) => !usadas.includes(i)));
    setEscolhidas([]);
    setAviso(ultrapassam.length ? "Algumas sugestões excedem o espaço da ficha. Revise os campos antes de aplicar." : "Seleção adicionada à ficha. Revise e salve.");
  }
  async function copiarLink() {
    await operar("link", async () => {
      const url = new URL(window.location.pathname, window.location.origin);
      url.searchParams.set("revisao", r.id);
      url.searchParams.set("aba", aba);
      await navigator.clipboard.writeText(url.href);
      setAviso("Link copiado. A revisão abre para a equipe com acesso ao Acompanhamento.");
    });
  }
  function textoCampo(titulo: string, k: "objetivo" | "instagram" | "conteudo" | "leads" | "hipotese" | "notas" | "transcricao" | "acertos" | "problemas" | "anuncios" | "cliques" | "decisao", rows = 4) {
    return <label className="ac-field"><span>{titulo}</span><textarea value={r.dados[k] ?? ""} rows={rows} maxLength={k === "transcricao" ? 60000 : k === "notas" ? 30000 : k === "objetivo" ? 1500 : ["acertos", "problemas", "hipotese", "anuncios", "cliques", "decisao"].includes(k) ? 3000 : 6000} onChange={e => campo(k, e.target.value)} /></label>;
  }
  return <div className="ac-workspace">
    <div className="ac-client-head"><div><h2>{nome}</h2><span>{dataBR(r.data)} · próxima checagem {dataBR(r.proxima_checagem)}</span></div><div className="ac-head-actions"><button type="button" className="btn" disabled={!!ocupado || alterado} onClick={() => void copiarLink()}><Link2 size={16} />Copiar link da revisão</button><Link to={"/$clientId/hoje" as never} params={{ clientId: r.client_id } as never} className="btn">Abrir resultados<ExternalLink size={16} /></Link><button type="button" className="btn primary" disabled={!!ocupado || !alterado} onClick={() => void operar("salvar", async () => { await salvar(); setAviso("Revisão salva."); })}><Save size={16} />{ocupado === "salvar" ? "Salvando…" : "Salvar"}</button></div></div>
    {alterado && <p className="ac-unsaved" role="status">Alterações ainda não salvas. Salve antes de trocar de cliente ou revisão.</p>}
    {erro && <p role="alert" className="ac-error"><AlertCircle size={18} />{erro}</p>}{aviso && <p role="status" className="ac-success"><Check size={18} />{aviso}</p>}
    <div className="ac-tabs" role="tablist" aria-label="Acompanhamento do cliente">{([ ["revisao", "Pauta", ClipboardCheck], ["indicadores", "Indicadores", ChartNoAxesCombined], ["reunioes", "Reuniões", CalendarDays], ["acoes", "Ações", Check] ] as const).map(([id, label, Icon]) => <button type="button" role="tab" aria-selected={aba === id} aria-controls={`ac-panel-${id}`} id={`ac-tab-${id}`} key={id} onClick={() => setAba(id)}><Icon size={17} />{label}</button>)}</div>
    <fieldset className="ac-detail-grid ac-detail-growth" disabled={!!ocupado}><section className="ac-panel" id={`ac-panel-${aba}`} role="tabpanel" aria-labelledby={`ac-tab-${aba}`}>
      {aba === "indicadores" && <CrescimentoAcompanhamento clientId={r.client_id}
        periodo={{ de: r.dados.periodo_de, ate: r.dados.periodo_ate }}
        agendas={r.dados.agendas ?? []} captura={r.dados.comparativo}
        onPeriodo={janela => setR(v => ({ ...v, dados: { ...v.dados, periodo_de: janela.de, periodo_ate: janela.ate } }))}
        onAgenda={agenda => setR(v => {
          const salvo = v.dados.comparativo;
          const janelas = salvo && janelasCrescimento(salvo.de, salvo.ate);
          const afetado = janelas && (mesmaJanela(janelas.atual, agenda) || mesmaJanela(janelas.anterior, agenda));
          return { ...v, dados: { ...v.dados, comparativo: afetado ? undefined : salvo,
            agendas: [...(v.dados.agendas ?? []).filter(a => !mesmaJanela(a, agenda)), agenda].slice(-40),
          } };
        })}
        onCaptura={captura => campo("comparativo", captura)}
      />}
      {aba === "revisao" && <div className="ac-pauta">
        <Pauta40Minutos abrirAcoes={() => setAba("acoes")} />
        <DadosDaPauta comparativo={comparativoDaPauta} carregando={indicadores.isFetching} erro={indicadores.isError}
          abrirIndicadores={() => setAba("indicadores")} preparando={indicadores.isFetching && !comparativoDaPauta}
          preparar={painel.ia ? () => void perguntar("Monte a pauta para uma reunião de até 40 minutos. Destaque até três sinais dos indicadores, proponha as decisões prioritárias e sugira ações específicas. Preencha só os campos sustentados por dados ou registros.", true) : undefined}
          anexar={() => {
            if (!comparativoDaPauta) return;
            campo("comparativo", comparativoDaPauta);
            setAviso("Comparativo anexado à ficha. Salve para incluir no relatório.");
          }} />
        <div className="ac-pauta-dupla">
          <section className="ac-pauta-bloco" id="ac-pauta-prioridades" aria-labelledby="ac-pauta-leitura-titulo">
            <header className="ac-pauta-heading"><div><h3 id="ac-pauta-leitura-titulo">O que mudou</h3></div></header>
            {comparativoDaPauta && <ul className="ac-leitura-lista">{leituraCrescimento(comparativoDaPauta.metricas).slice(0, 3).map(v => <li key={v}>{v}</li>)}</ul>}
            {textoCampo("Objetivo da reunião", "objetivo", 2)}
            {textoCampo("O que precisa mudar", "problemas", 2)}
          </section>
          <section className="ac-pauta-bloco ac-pauta-decisao" id="ac-pauta-decisoes" aria-labelledby="ac-pauta-decisao-titulo">
            <header className="ac-pauta-heading"><div><h3 id="ac-pauta-decisao-titulo">Decisões da reunião</h3></div><ClipboardList size={19} aria-hidden /></header>
            {textoCampo("Mudanças aprovadas ou a decidir", "decisao", 3)}
            <div className="ac-dates">
              <label>Próxima checagem<input type="date" value={r.proxima_checagem ?? ""} onChange={e => setR({ ...r, proxima_checagem: e.target.value || null })} /></label>
              <label>Prioridade<select value={r.prioridade} onChange={e => setR({ ...r, prioridade: e.target.value as Revisao["prioridade"] })}>{["Alta", "Média", "Baixa"].map(v => <option key={v}>{v}</option>)}</select></label>
            </div>
          </section>
        </div>
        <section className="ac-pauta-exec" aria-label="Ações e prazos">
          <div><h3>Ações e prazos</h3><p>{pendentesDaPauta.length} em aberto · {semCombinado} a validar ou completar</p></div>
          <button type="button" className="btn" onClick={() => setAba("acoes")}>Revisar ações <ArrowRight size={16} aria-hidden /></button>
          {pendentesDaPauta.length > 0 && <ul className="ac-pauta-acoes">
            {pendentesDaPauta.slice(0, 3).map(a => <li key={a.id}><strong>{a.titulo}</strong><span>{a.responsavel || "Responsável a definir"} · {a.prazo ? dataBR(a.prazo) : "Prazo a definir"}</span></li>)}
          </ul>}
        </section>
    <section ref={sugestoesRef} className="ac-ai ac-pauta-ia" aria-label="Preparar pauta com IA">
      <header><Sparkles size={20} aria-hidden /><div><h3>Preparar com IA</h3><p>Indicadores do período, revisão atual e histórico do cliente.</p></div></header>
      {painel.ia ? <>
        <div className="ac-prompts">
          <button type="button" className="btn" disabled={!!ocupado} onClick={() => void perguntar("O que mudou e merece atenção?")}>O que mudou e merece atenção?</button>
        </div>
        {ocupado === "ia" && <p role="status"><Loader2 size={16} className="animate-spin" />Conferindo registros e histórico…</p>}
        {sugestoes.length > 0 && <div className="ac-sugestoes-pauta">
          <h4>Escolha o que incluir na ficha</h4>
          <div className="ac-sugestoes-lista">
            {sugestoes.map((s, i) => <label className="ac-sugestao-pauta" key={`${s.destino}:${i}`}>
              <input type="checkbox" checked={escolhidas.includes(i)} onChange={e => setEscolhidas(v => e.target.checked ? [...v, i] : v.filter(n => n !== i))} />
              <span><b>{DESTINOS_SUGESTAO[s.destino]}</b><span>{s.texto}</span>{s.fonte != null && <small>Fonte {s.fonte}</small>}</span>
            </label>)}
          </div>
          <button type="button" className="btn primary" disabled={!escolhidas.length} onClick={aplicarSugestoes}>Aplicar seleção ({escolhidas.length})</button>
        </div>}
        {r.dados.conversas.at(-1)?.papel === "ia" && <p className="ac-ai-ultima" aria-live="polite">{r.dados.conversas.at(-1)?.texto.split("\n\nReferências desta análise")[0]}</p>}
        <details className="ac-growth-box ac-ai-detalhes"><summary>Perguntar ou ver histórico</summary>
          <div className="ac-messages">{r.dados.conversas.map((m, i) => <article key={`${m.em}-${i}`} className={`ac-message ${m.papel}`}><b>{m.papel === "ia" ? "Análise da IA" : "Equipe"}</b><p>{m.texto}</p></article>)}</div>
          {fontesIA.length > 0 && <ol className="ac-ai-sources">{fontesIA.map(f => <li key={f.id}><button type="button" disabled={alterado} onClick={() => onSelecionar(f.id)}>[{f.numero}] {dataBR(f.data)} · {f.titulo}</button></li>)}</ol>}
          <form onSubmit={e => { e.preventDefault(); void perguntar(); }}><label htmlFor="ac-question">Pergunte sobre este cliente</label><textarea id="ac-question" rows={2} maxLength={2000} value={pergunta} onChange={e => setPergunta(e.target.value)} /><button type="submit" className="btn" disabled={!!ocupado || pergunta.trim().length < 3}><MessageSquare size={16} />Consultar IA</button></form>
        </details>
      </> : <p>A IA depende da configuração do servidor.</p>}
    </section>
        <details className="ac-growth-box ac-pauta-campos">
          <summary>Registro detalhado <ChevronDown size={17} aria-hidden /></summary>
          <div className="ac-dates">
            <label>Data da revisão<input type="date" value={r.data} onChange={e => setR({ ...r, data: e.target.value })} /></label>
            <label>Balanço da semana<select value={r.dados.balanco ?? "Sem conclusão"} onChange={e => campo("balanco", e.target.value as FichaRevisao["balanco"])}>{["Melhorou", "Piorou", "Estável", "Sem conclusão"].map(v => <option key={v}>{v}</option>)}</select></label>
          </div>
          {textoCampo("O que funcionou", "acertos", 2)}{textoCampo("Hipótese para testar", "hipotese", 2)}
          {textoCampo("Instagram", "instagram", 2)}{textoCampo("Conteúdo", "conteudo", 2)}
          {textoCampo("Anúncios", "anuncios", 2)}{textoCampo("Cliques nos links", "cliques", 2)}{textoCampo("Leads e agendamentos", "leads", 2)}
          <label className="ac-field"><span>Fontes e publicações</span><textarea rows={2} value={r.dados.fontes.join("\n")} onChange={e => campo("fontes", e.target.value.split("\n").filter(Boolean))} placeholder="Um link HTTPS por linha" /></label>
          <div className="ac-source-links">{r.dados.fontes.filter(v => /^https:\/\//.test(v)).map((url, i) => <a href={url} target="_blank" rel="noreferrer" key={url}>Fonte {i + 1}<ExternalLink size={14} /></a>)}</div>
        </details>
      </div>}
      {aba === "reunioes" && <>
        <div className="ac-section-head"><h3>Histórico do cliente</h3><button type="button" className="btn" disabled={!!ocupado || alterado} onClick={() => void operar("nova", async () => {
          const { periodo_de, periodo_ate } = fichaVazia();
          const nova: Revisao = { ...r, id: crypto.randomUUID(), data: hoje(), titulo: "Revisão semanal", versao: 0, dados: { ...r.dados, periodo_de, periodo_ate, comparativo: undefined, reuniao: undefined, notas: "", transcricao: "", conversas: [], acoes: [] } };
          const { revisao } = await chamarAcompanhamento<{ revisao: Revisao }>({ acao: "salvar", revisao: nova });
          await qc.invalidateQueries({ queryKey: chave }); onSelecionar(revisao.id);
        })}><Plus size={16} />Nova rodada</button></div>
        <ul className="ac-history">{historico.map(v => <li key={v.id}><button type="button" disabled={alterado} onClick={() => onSelecionar(v.id)} aria-current={v.id === r.id ? "true" : undefined}><b>{dataBR(v.data)}</b> {v.titulo}<span>{v.dados.acoes.length} ações registradas</span></button></li>)}</ul>
        <ReuniaoParaExecucao revisao={r} ia={painel.ia} ocupado={!!ocupado}
          onVincular={vincularReuniao} onPreparar={prepararLista} />
        <label className="ac-field"><span>Título da reunião</span><input value={r.titulo} maxLength={200} onChange={e => setR({ ...r, titulo: e.target.value })} /></label>
        {textoCampo("Notas e decisões da reunião", "notas", 7)}{textoCampo("Transcrição", "transcricao", 8)}
        <label className="ac-file">Importar transcrição<input type="file" accept=".txt,.md,.docx,.vtt,.srt" onChange={e => { const file = e.target.files?.[0]; if (file) void operar("arquivo", async () => { const extraido = textoDoArquivo(file.name, new Uint8Array(await file.arrayBuffer())); campo("transcricao", extraido.texto); setAviso(extraido.cortado ? "Transcrição limitada a 60 mil caracteres. Salve a revisão." : "Transcrição importada. Salve a revisão."); }); }} /></label>

      </>}
      {aba === "acoes" && <>
        <div className="ac-section-head"><h3>Ações da semana</h3><button type="button" className="btn" onClick={() => campo("acoes", [...r.dados.acoes, novaAcao()])} disabled={!!ocupado || r.dados.acoes.length >= 20}><Plus size={16} />Adicionar ação</button></div>
        {anterior?.dados.acoes.some(a => a.estado !== "Concluído") && <div className="ac-growth-box"><h4>Pendências da revisão anterior</h4>
          <ul>{anterior.dados.acoes.filter(a => a.estado !== "Concluído").map(a => <li key={a.id}>
            {a.titulo} · {a.estado} · {a.responsavel || "Responsável a definir"} · {dataBR(a.prazo)}
          </li>)}</ul>
          <button type="button" className="btn" disabled={alterado} onClick={() => onSelecionar(anterior.id)}>Abrir revisão anterior</button>
        </div>}
        <label className="ac-field"><span>ID da lista no ClickUp</span><input value={listaClickUp} inputMode="numeric" placeholder="Lista que receberá a tarefa" onChange={e => setListaClickUp(e.target.value.replace(/\D/g, ""))} /><small>{painel.clickup ? "Confirme a ação e salve antes de enviar." : "Conexão ClickUp pendente no servidor. Você pode copiar a tarefa."}</small></label>
        <ListaDeExecucao revisao={r} painel={painel} nome={nome} ocupada={!!ocupado} alterada={alterado} lista={listaClickUp}
          onCopiar={texto => void operar("copiar", async () => {
            await navigator.clipboard.writeText(texto); setAviso("Lista de execução copiada.");
          })} onNotificar={notificarPessoa} onClickUp={criarTarefas} />
        <datalist id="ac-equipe">{painel.execucao?.pessoas.map(p => <option value={p.nome} key={p.id} />)}</datalist>
        {r.dados.acoes.length === 0 && <p>Adicione uma ação ou prepare as propostas na aba Reuniões.</p>}
        {r.dados.acoes.map(a => {
          const envio = painel.envios.find(v => v.revisao_id === r.id && v.acao_id === a.id);
          return <article className="ac-action" key={a.id}>
            {a.evidencia && <details className="ac-growth-box"><summary>Trecho que sustenta a ação</summary><p>{a.evidencia}</p></details>}
            <label className="ac-field"><span>Ação</span><input value={a.titulo} maxLength={200} onChange={e => acaoCampo(a.id, { titulo: e.target.value })} /></label>
            <label className="ac-field"><span>O que executar</span><textarea rows={3} value={a.descricao} onChange={e => acaoCampo(a.id, { descricao: e.target.value })} /></label>
            <div className="ac-dates"><label>Responsável<input list="ac-equipe" value={a.responsavel} maxLength={200} onChange={e => acaoCampo(a.id, { responsavel: e.target.value })} /></label><label>Prazo<input type="date" value={a.prazo ?? ""} onChange={e => acaoCampo(a.id, { prazo: e.target.value || null })} /></label><label>Status<select value={a.estado} onChange={e => acaoCampo(a.id, { estado: e.target.value as AcaoRevisao["estado"] })}>{ESTADOS_ACAO.map(v => <option key={v}>{v}</option>)}</select></label></div>
            <label className="ac-field"><span>Como conferir a conclusão</span><textarea rows={2} value={a.criterio} onChange={e => acaoCampo(a.id, { criterio: e.target.value })} /></label>
            <label className="ac-field"><span>Resultado na próxima revisão</span><textarea rows={2} value={a.resultado} onChange={e => acaoCampo(a.id, { resultado: e.target.value })} /></label>
            <div className="ac-action-buttons"><button type="button" className="btn" onClick={() => void operar("copiar", async () => { const t = tarefaDaAcao(r, a, nome); await navigator.clipboard.writeText(`${t.name}\n\n${t.description}`); setAviso("Tarefa copiada com contexto e fontes."); })}><Copy size={16} />Copiar tarefa</button>
              {envio?.tarefa_url ? <a className="btn" href={envio.tarefa_url} target="_blank" rel="noreferrer">Abrir no ClickUp<ExternalLink size={16} /></a> : <button type="button" className="btn" disabled={!!ocupado || !painel.clickup || alterado || a.estado === "A validar" || !a.prazo || !a.responsavel || !a.criterio || !listaClickUp || !!envio} onClick={() => void operar("clickup", async () => {
                await chamarAcompanhamento({ acao: "clickup", id: r.id, acao_id: a.id, versao: r.versao, lista_id: listaClickUp }); await qc.invalidateQueries({ queryKey: chave }); setAviso("Tarefa criada no ClickUp.");
              })}>Criar tarefa no ClickUp</button>}
            </div>{envio && envio.estado !== "criada" && <p role="status">Envio sem confirmação. Confira a lista no ClickUp antes de repetir.</p>}
          </article>;
        })}
      </>}
    </section>
</fieldset>
  </div>;
}
