-- Reserva atômica de entregas por ação, responsável e canal. O painel usa o mesmo acesso interno da ficha.
create table public.acompanhamento_notificacoes (
  revisao_id uuid not null references public.acompanhamento_revisoes(id),
  acao_id uuid not null,
  pessoa text not null check (pessoa ~ '^[a-z][a-z0-9_-]{1,39}$'),
  canal text not null check (canal in ('whatsapp', 'email')),
  envio_id uuid not null,
  estado text not null check (estado in ('enviando', 'confirmado', 'incerto')),
  criado_em timestamptz not null default now(),
  primary key (revisao_id, acao_id, pessoa, canal)
);
create index acompanhamento_notificacoes_envio on public.acompanhamento_notificacoes(envio_id);
alter table public.acompanhamento_notificacoes enable row level security;
revoke all on public.acompanhamento_notificacoes from public, anon, authenticated;
grant all on public.acompanhamento_notificacoes to service_role;
