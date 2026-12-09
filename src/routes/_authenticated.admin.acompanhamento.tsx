import { createFileRoute } from "@tanstack/react-router";
import { Acompanhamento } from "@/components/acompanhamento";

export const Route = createFileRoute("/_authenticated/admin/acompanhamento")({
  validateSearch: (s: Record<string, unknown>) => ({
    revisao: typeof s.revisao === "string" && /^[0-9a-f-]{36}$/i.test(s.revisao) ? s.revisao : undefined,
    aba: s.aba === "revisao" || s.aba === "indicadores" || s.aba === "reunioes" || s.aba === "acoes" ? s.aba : undefined,
  }),
  component: PaginaAcompanhamento,
});

function PaginaAcompanhamento() {
  const { revisao, aba } = Route.useSearch();
  return <Acompanhamento key={`${revisao ?? ""}:${aba ?? ""}`} revisaoId={revisao} abaInicial={aba} />;
}
