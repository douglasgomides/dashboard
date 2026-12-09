import { test, expect } from "@playwright/test";
import { CID, mockAccount } from "./fixtures";
import { fichaVazia, novaAcao } from "../../src/lib/acompanhamento";

for (const width of [375, 1600]) test(`Acompanhamento salva antes da IA e preserva proposta em ${width}px`, async ({ page, context }) => {
  await mockAccount(context, "admin");
  let revisao = { id: "44444444-4444-4444-8444-444444444444", client_id: CID, data: "2026-11-27", titulo: "Revisão semanal", prioridade: "Alta", proxima_checagem: "2026-12-04", versao: 0, clients: { name: "Clínica de teste" }, dados: { ...fichaVazia(), objetivo: "Aumentar agendamentos", acoes: [novaAcao()] } };
  const operacoes: string[] = [];
  await context.route("**/api/sync/manual?_central=acompanhamento", async route => {
    if (route.request().method() === "GET") return route.fulfill({ json: { revisoes: [revisao], clientes: [{ id: CID, name: "Clínica de teste", active: true }], envios: [], ia: true, clickup: false } });
    const p = route.request().postDataJSON(); operacoes.push(p.acao);
    if (p.acao === "salvar") { revisao = { ...p.revisao, clients: revisao.clients, versao: revisao.versao + 1 }; return route.fulfill({ json: { revisao } }); }
    expect(p.versao).toBe(revisao.versao);
    revisao = { ...revisao, versao: revisao.versao + 1, dados: { ...revisao.dados, conversas: [{ papel: "ia", texto: "Confira os agendamentos registrados [1].", em: new Date().toISOString() }] } };
    return route.fulfill({ json: { revisao, resposta: { sugestoes: ["Conferir a origem dos contatos"] }, fontes: [{ numero: 1, id: revisao.id, data: revisao.data, titulo: revisao.titulo }] } });
  });
  await page.setViewportSize({ width, height: 1000 });
  await page.goto("/admin/acompanhamento");
  await expect(page.getByRole("heading", { name: "Da análise à próxima ação" })).toBeVisible();
  await page.getByLabel("Objetivo do cliente").fill("Conferir os agendamentos por origem");
  await expect(page.getByRole("button", { name: "Nova revisão", exact: true })).toBeDisabled();
  await page.getByRole("button", { name: "O que mudou e merece atenção?", exact: true }).click();
  await expect(page.getByText("Confira os agendamentos registrados [1].", { exact: true })).toBeVisible();
  expect(operacoes).toEqual(["salvar", "perguntar"]);
  await page.getByRole("button", { name: "Usar como proposta" }).click();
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
  await expect(page.getByRole("row", { name: /Primeiras consultas realizadas Agenda/ })).toContainText("9");
  await expect(page.getByRole("row", { name: /Ocupação das vagas/ })).toContainText("75%");
  await expect(page.getByText("Comparativo anexado em", { exact: false })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
});
