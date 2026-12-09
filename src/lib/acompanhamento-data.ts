import { supabase } from "@/integrations/supabase/client";
import type { EnvioClickUp, Revisao } from "./acompanhamento";
import type { DestinoExecucao, NotificacaoExecucao } from "./acompanhamento-execucao";
export interface PainelAcompanhamento {
  revisoes: Revisao[];
  clientes: { id: string; name: string; active: boolean }[];
  envios: EnvioClickUp[];
  ia: boolean;
  clickup: boolean;
  execucao?: { lista?: string; pessoas: DestinoExecucao[]; notificacoes: NotificacaoExecucao[] };
}
export async function chamarAcompanhamento<T>(body?: unknown, revisaoId?: string, reunioesCliente?: string): Promise<T> {
  const { data } = await supabase.auth.getSession();
  if (!data.session) throw new Error("Entre novamente para continuar.");
  const params = new URLSearchParams({ _central: "acompanhamento" });
  if (revisaoId) params.set("revisao", revisaoId);
  if (reunioesCliente) params.set("reunioes", reunioesCliente);
  const response = await fetch(`/api/sync/manual?${params}`, {
    method: body ? "POST" : "GET", headers: { Authorization: `Bearer ${data.session.access_token}`, ...(body ? { "Content-Type": "application/json" } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok) throw new Error(result?.error ?? "Não foi possível carregar o acompanhamento.");
  return result as T;
}

export type ReuniaoDaClinica = { id: string; data: string; titulo: string; processada_em: string | null };
