import { test, expect } from "@playwright/test";
import { CID, mockAccount } from "./fixtures";
import { fichaVazia, novaAcao } from "../../src/lib/acompanhamento";

for (const width of [375, 1600]) test(`Pauta traz indicadores e aplica só as sugestões selecionadas em ${width}px`, async ({ page, context }) => {
  await mockAccount(context, "admin");
  let revisao = { id: "44444444-4444-4444-8444-444444444444", client_id: CID, data: "2026-11-27", titulo: "Revisão semanal", prioridade: "Alta", proxima_checagem: "2026-12-04", versao: 0, clients: { name: "Clínica de teste" }, dados: { ...fichaVazia(), objetivo: "Aumentar agendamentos", acoes: [novaAcao()] } };
  const operacoes: string[] = [];
  await context.route("**/api/sync/manual?_central=acompanhamento", async route => {
    if (route.request().method() === "GET") return route.fulfill({ json: { revisoes: [revisao], clientes: [{ id: CID, name: "Clínica de teste", active: true }], envios: [], ia: true, clickup: false } });
    const p = route.request().postDataJSON(); operacoes.push(p.acao);
    if (p.acao === "salvar") { revisao = { ...p.revisao, clients: revisao.clients, versao: revisao.versao + 1 }; return route.fulfill({ json: { revisao } }); }
    expect(p.versao).toBe(revisao.versao);
    expect(p.indicadores.metricas.gasto.atual).toBe(185);
    revisao = { ...revisao, versao: revisao.versao + 1, dados: { ...revisao.dados, conversas: [{ papel: "ia", texto: "Confira os agendamentos registrados [1].", em: new Date().toISOString() }] } };
    return route.fulfill({ json: { revisao, resposta: { sugestoes: [], preenchimento: [
      { destino: "acao", texto: "Conferir a origem dos contatos", fonte: 1 },
      { destino: "decisao", texto: "Revisar o formulário de entrada", fonte: 1 },
      { destino: "problemas", texto: "Trecho deixado de fora", fonte: 1 },
    ] }, fontes: [{ numero: 1, id: revisao.id, data: revisao.data, titulo: revisao.titulo }] } });
  });
  await context.route("**/rest/v1/rpc/ads_resumo", route => route.fulfill({
    json: [{ dias: 7, impressoes: 1000, cliques_link: 32, conversas: 5, gasto: 185 }],
  }));
  await page.setViewportSize({ width, height: 1000 });
  await page.goto("/admin/acompanhamento");
  await expect(page.getByRole("navigation", { name: "Pauta de até 40 minutos" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Indicadores da reunião" })).toBeVisible();
  await expect(page.getByRole("article", { name: "Investimento" })).toContainText(/185,00/);
  await page.screenshot({ path: `/tmp/nexo-pauta-${width}.png`, fullPage: true });
  await page.getByLabel("Objetivo da reunião").fill("Conferir os agendamentos por origem");
  await expect(page.getByRole("button", { name: "Nova revisão", exact: true })).toBeDisabled();
  await page.getByRole("button", { name: "Sugerir pauta e decisões", exact: true }).click();
  await expect(page.getByText("Confira os agendamentos registrados [1].", { exact: true }).filter({ visible: true })).toBeVisible();
  expect(operacoes).toEqual(["salvar", "perguntar"]);
  await expect(page.getByRole("button", { name: "Aplicar seleção (0)" })).toBeDisabled();
  await page.getByRole("checkbox", { name: /Conferir a origem dos contatos/ }).check();
  await page.getByRole("checkbox", { name: /Revisar o formulário de entrada/ }).check();
  await page.getByRole("button", { name: "Aplicar seleção (2)" }).click();
  await expect(page.getByLabel("Mudanças aprovadas ou a decidir")).toHaveValue("Revisar o formulário de entrada");
  await expect(page.getByLabel("O que precisa mudar", { exact: true })).toHaveValue("");
  await page.getByRole("button", { name: "Revisar ações" }).click();
  await expect(page.getByLabel("Ação", { exact: true }).last()).toHaveValue("Conferir a origem dos contatos");
  await expect(page.getByRole("combobox", { name: "Status", exact: true }).last()).toHaveValue("A validar");
  await expect(page.getByRole("button", { name: "Criar tarefa no ClickUp" }).last()).toBeDisabled();
  await page.getByRole("button", { name: "Salvar", exact: true }).click();
  await expect(page.getByText("Revisão salva.", { exact: true })).toBeVisible();
  expect(revisao.dados.acoes).toHaveLength(2);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  await page.screenshot({ path: `/tmp/acompanhamento-${width}.png`, fullPage: true });
});

test("Compara duas semanas, registra agenda e reabre a revisão pelo link", async ({ page, context }) => {
  await mockAccount(context, "admin");
  const id = "77777777-7777-4777-8777-777777777777";
  let revisao = { id, client_id: CID, data: "2026-11-29", titulo: "Revisão de teste", prioridade: "Média", proxima_checagem: null,
    versao: 0, clients: { name: "Clínica de teste" }, dados: { ...fichaVazia(), periodo_de: "2026-11-20", periodo_ate: "2026-11-26" } };
  await context.route("**/api/sync/manual*", async route => {
    const url = new URL(route.request().url());
    if (url.searchParams.has("_central")) {
      if (route.request().method() === "POST") {
        const p = route.request().postDataJSON();
        revisao = { ...p.revisao, versao: revisao.versao + 1 };
        return route.fulfill({ json: { revisao } });
      }
      expect(url.searchParams.get("revisao")).toBe(id);
      return route.fulfill({ json: { revisoes: [revisao], clientes: [{ id: CID, name: "Clínica de teste", active: true }], envios: [], ia: false, clickup: false } });
    }
    const p = route.request().postDataJSON();
    const atual = p.de === "2026-11-20";
    return route.fulfill({ json: { ok: true, dados: { de: p.de, ate: p.ate, dias: 7, recortado: false, alcance_unico: atual ? 920 : 800, interacoes: atual ? 180 : 120 } } });
  });
  await context.route("**/rest/v1/rpc/ads_resumo", async route => {
    const p = route.request().postDataJSON();
    return route.fulfill({ json: [{ dias: 7, impressoes: 1000, cliques_link: p.p_start === "2026-11-20" ? 34 : 20, conversas: 5, gasto: 100 }] });
  });
  await page.setViewportSize({ width: 375, height: 900 });
  await page.goto(`/admin/acompanhamento?revisao=${id}&aba=indicadores`);
  await expect(page.getByRole("heading", { name: "Acompanhamento de crescimento" })).toBeVisible();
  await expect(page.locator(".ac-growth-windows")).toContainText("13/11/2026 a 19/11/2026");
  await expect(page.getByRole("article", { name: "CTR de link" })).toContainText("3,4%");
  await page.getByText("Todos os indicadores e fontes", { exact: true }).click();
  const ctr = page.getByRole("row", { name: /CTR de link Meta Ads/ });
  await expect(ctr).toContainText("+1,4 p.p.");
  const atual = page.locator("details").filter({ hasText: "Agenda e receita · 20/11/2026 a 26/11/2026" });
  await atual.locator("summary").click();
  await atual.getByLabel("Vagas oferecidas").fill("12");
  await atual.getByLabel("Primeiras consultas realizadas", { exact: true }).fill("9");
  await atual.getByLabel("Fonte ou responsável pela confirmação").fill("Agenda de teste");
  await page.getByRole("button", { name: "Anexar comparativo ao relatório" }).click();
  await page.getByRole("button", { name: "Salvar", exact: true }).click();
  await expect(page.getByText("Revisão salva.", { exact: true })).toBeVisible();
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.getByRole("button", { name: "Copiar link da revisão" }).click();
  await expect(page.getByText("Link copiado.", { exact: false })).toBeVisible();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  expect(link).toContain(`/admin/acompanhamento?revisao=${id}&aba=indicadores`);
  await page.goto(link);
  await page.getByRole("button", { name: "Apresentar comparativo" }).click();
  await page.getByText("Todos os indicadores e fontes", { exact: true }).click();
  await expect(page.getByRole("row", { name: /Primeiras consultas realizadas Agenda/ })).toContainText("9");
  await expect(page.getByRole("row", { name: /Ocupação das vagas/ })).toContainText("75%");
  await expect(page.getByText("Comparativo anexado em", { exact: false })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
});

test("Vincula reunião da clínica, confere propostas e encaminha apenas as ações confirmadas", async ({ page, context }) => {
  await mockAccount(context, "admin");
  const id = "99999999-9999-4999-8999-999999999999";
  const reuniaoId = "77777777-7777-4777-8777-777777777777";
  const acaoId = "88888888-8888-4888-8888-888888888888";
  const reuniao = { id: reuniaoId, data: "2026-11-23", titulo: "Reunião fictícia de conteúdo", resumo: "Revisar os roteiros da clínica.",
    combinados: ["Aprovar o conteúdo antes de publicar"], acoes_clinica: [], pendencias: [],
    entregas: [{ titulo: "Roteiros do mês", detalhe: "Revisar guias", tipo: "conteudo" }], materiais: [] };
  let revisao = { id, client_id: CID, data: "2026-11-23", titulo: "Revisão fictícia", prioridade: "Média", proxima_checagem: null,
    versao: 0, clients: { name: "Clínica de teste" }, dados: fichaVazia() };
  const operacoes: string[] = [];
  const envios: { revisao_id: string; acao_id: string; estado: string; tarefa_url: string }[] = [];
  const notificacoes: { revisao_id: string; acao_id: string; pessoa: string; canal: string; estado: string }[] = [];
  const execucao = { lista: "123", pessoas: [{ id: "rita", nome: "Rita", aliases: [], canais: ["email"], clickup: true }], notificacoes };
  await context.route("**/api/sync/manual?_central=acompanhamento*", async route => {
    const url = new URL(route.request().url());
    if (route.request().method() === "GET") {
      if (url.searchParams.has("reunioes")) {
        expect(url.searchParams.get("reunioes")).toBe(CID);
        return route.fulfill({ json: { reunioes: [{ id: reuniaoId, data: reuniao.data, titulo: reuniao.titulo, processada_em: null }] } });
      }
      return route.fulfill({ json: { revisoes: [revisao], clientes: [{ id: CID, name: "Clínica de teste", active: true }], envios, ia: true, clickup: true, execucao } });
    }
    const p = route.request().postDataJSON();
    operacoes.push(p.acao);
    expect(p.versao ?? p.revisao?.versao).toBe(revisao.versao);
    if (p.acao === "salvar") {
      revisao = { ...p.revisao, versao: revisao.versao + 1 };
      return route.fulfill({ json: { revisao } });
    }
    if (p.acao === "vincular_reuniao") {
      expect(p.reuniao_id).toBe(reuniaoId);
      revisao = { ...revisao, versao: revisao.versao + 1, dados: { ...revisao.dados, reuniao } };
      return route.fulfill({ json: { revisao } });
    }
    if (p.acao === "preparar_execucao") {
      revisao = { ...revisao, versao: revisao.versao + 1, dados: { ...revisao.dados, acoes: [{
        id: acaoId, titulo: "Revisar roteiro", descricao: "Conferir a pauta aprovada", responsavel: "Rita",
        prazo: "2026-12-15", criterio: "Registrar o link", evidencia: "Rita, revise o roteiro e registre o link.", resultado: "", estado: "A validar",
      }] } };
      return route.fulfill({ json: { revisao, adicionadas: 1, semEvidencia: 0, repetidas: 0, semEspaco: 0 } });
    }
    if (p.acao === "notificar_execucao") {
      expect(p).toMatchObject({ id, acoes: [acaoId], pessoa: "rita", canal: "email" });
      expect(revisao.dados.acoes[0].estado).toBe("Planejado");
      notificacoes.push({ revisao_id: id, acao_id: acaoId, pessoa: p.pessoa, canal: p.canal, estado: "confirmado" });
      return route.fulfill({ json: { quantidade: 1 } });
    }
    expect(p).toMatchObject({ acao: "clickup", id, acao_id: acaoId, lista_id: "123", mapeado: true });
    const envio = { revisao_id: id, acao_id: acaoId, estado: "criada", tarefa_url: "https://app.clickup.com/t/exemplo" };
    envios.push(envio);
    return route.fulfill({ json: { envio } });
  });

  await page.setViewportSize({ width: 375, height: 900 });
  await page.goto(`/admin/acompanhamento?revisao=${id}&aba=reunioes`);
  await page.getByRole("combobox", { name: "Reunião registrada", exact: true }).selectOption(reuniaoId);
  await page.getByRole("button", { name: "Vincular reunião" }).click();
  await expect(page.getByText("Reunião vinculada à ficha.")).toBeVisible();
  await page.getByText("Reunião fictícia de conteúdo · resumo e materiais").click();
  await expect(page.getByText(/Roteiros do mês/)).toBeVisible();
  await page.getByRole("button", { name: "Preparar lista de execução" }).click();
  await expect(page.getByLabel("Ação", { exact: true })).toHaveValue("Revisar roteiro");
  await expect(page.getByRole("combobox", { name: "Status", exact: true })).toHaveValue("A validar");
  await expect(page.getByRole("button", { name: /Revisar envio por/ })).toHaveCount(0);
  await page.getByRole("combobox", { name: "Status", exact: true }).selectOption("Planejado");
  await page.getByRole("button", { name: "Salvar", exact: true }).click();
  await expect(page.getByText("Revisão salva.", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: /Revisar envio por E-mail/ }).click();
  expect(operacoes).toEqual(["vincular_reuniao", "preparar_execucao", "salvar"]);
  await page.getByRole("button", { name: "Confirmar envio" }).click();
  await expect(page.getByText("Envio por E-mail confirmado para 1 ação.")).toBeVisible();
  await page.getByRole("button", { name: "Criar tarefas no ClickUp (1)", exact: true }).click();
  await expect(page.getByRole("link", { name: "Abrir no ClickUp" })).toHaveAttribute("href", "https://app.clickup.com/t/exemplo");
  await expect(page.getByRole("button", { name: "Criar tarefas no ClickUp (0)", exact: true })).toBeDisabled();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
});
