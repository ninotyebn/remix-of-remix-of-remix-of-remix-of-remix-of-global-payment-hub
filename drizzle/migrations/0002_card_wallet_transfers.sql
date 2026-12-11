CREATE TABLE public.card_transfers (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL DEFAULT auth.uid(),
 card_id uuid NOT NULL REFERENCES public.virtual_cards(id),
 direction text NOT NULL CHECK (direction IN ('topup','pullout')),
 amount numeric NOT NULL CHECK (amount > 0 AND amount = round(amount,2)),
 currency text NOT NULL,
 reference text NOT NULL DEFAULT ('CT' || upper(substr(md5(random()::text),1,10))),
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.card_transfers TO authenticated;
GRANT ALL ON public.card_transfers TO service_role;
ALTER TABLE public.card_transfers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners read card transfers" ON public.card_transfers FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE INDEX card_transfers_user_card_idx ON public.card_transfers(user_id,card_id);
CREATE FUNCTION public.transfer_card_funds(p_card_id uuid, p_direction text, p_amount numeric) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); c public.virtual_cards%ROWTYPE; available numeric; transfer_id uuid;
BEGIN
 IF uid IS NULL THEN RAISE EXCEPTION 'Sign in to transfer funds'; END IF;
 IF p_direction IS NULL OR p_direction NOT IN ('topup','pullout') OR p_amount IS NULL OR p_amount <= 0 OR p_amount <> round(p_amount,2) OR p_amount > 1000000000 THEN RAISE EXCEPTION 'Enter a positive amount with at most two decimal places'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(uid::text,0));
 IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id=uid AND verification_status='verified') THEN RAISE EXCEPTION 'Verify your account before transferring card funds'; END IF;
 SELECT * INTO c FROM public.virtual_cards WHERE id=p_card_id AND user_id=uid FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Card not found'; END IF;
 IF c.frozen THEN RAISE EXCEPTION 'Unfreeze the card before transferring funds'; END IF;
 IF p_direction='topup' THEN
  SELECT coalesce(sum(CASE WHEN kind='payin' THEN amount ELSE -amount END),0) INTO available FROM public.transactions WHERE user_id=uid AND currency=c.currency;
  SELECT available + coalesce(sum(CASE WHEN direction='topup' THEN -amount ELSE amount END),0) INTO available FROM public.card_transfers WHERE user_id=uid AND currency=c.currency;
 ELSE
  SELECT coalesce(sum(CASE WHEN direction='topup' THEN amount ELSE -amount END),0) INTO available FROM public.card_transfers WHERE user_id=uid AND card_id=c.id AND currency=c.currency;
  SELECT available - coalesce(sum(CASE WHEN kind='payin' THEN -amount ELSE amount END),0) INTO available FROM public.transactions WHERE user_id=uid AND card_id=c.id AND currency=c.currency;
 END IF;
 IF p_amount > available THEN RAISE EXCEPTION 'Insufficient % balance', CASE WHEN p_direction='topup' THEN 'wallet' ELSE 'card' END; END IF;
 INSERT INTO public.card_transfers(user_id,card_id,direction,amount,currency) VALUES(uid,c.id,p_direction,p_amount,c.currency) RETURNING id INTO transfer_id;
 RETURN transfer_id;
END;
$$;
REVOKE ALL ON FUNCTION public.transfer_card_funds(uuid,text,numeric) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.transfer_card_funds(uuid,text,numeric) TO authenticated;
