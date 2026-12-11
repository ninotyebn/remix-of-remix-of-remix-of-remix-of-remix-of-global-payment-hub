alter table public.virtual_cards
  add column if not exists "number" text not null default ('9000' || lpad(((floor(random() * 1000000000000))::bigint)::text, 12, '0')),
  add column if not exists expiry text not null default to_char(now() + interval '3 years', 'MM/YY');

alter table public.virtual_cards drop constraint if exists virtual_cards_number_format;
alter table public.virtual_cards add constraint virtual_cards_number_format check ("number" ~ '^[0-9]{16}$');

alter table public.virtual_cards drop constraint if exists virtual_cards_expiry_format;
alter table public.virtual_cards add constraint virtual_cards_expiry_format check (expiry ~ '^(0[1-9]|1[0-2])/[0-9]{2}$');