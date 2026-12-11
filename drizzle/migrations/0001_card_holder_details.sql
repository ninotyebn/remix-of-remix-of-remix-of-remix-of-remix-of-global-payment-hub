ALTER TABLE public.virtual_cards
  ADD COLUMN holder_name text, ADD COLUMN phone text, ADD COLUMN email text,
  ADD COLUMN billing_country text, ADD COLUMN billing_city text, ADD COLUMN billing_address text, ADD COLUMN postal_code text;