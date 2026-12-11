CREATE OR REPLACE FUNCTION public.set_transaction_status()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.kind = 'payin' OR NEW.method = ANY (ARRAY['M-Pesa','Airtel Money','Tigo Pesa','HaloPesa','MTN MoMo','Vodafone Cash','AirtelTigo Money','Zamtel Kwacha','Opay','Paybill','Till number']) THEN
    NEW.status := 'successful';
  ELSE
    NEW.status := 'with bank';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS transactions_set_status ON public.transactions;
CREATE TRIGGER transactions_set_status BEFORE INSERT ON public.transactions
FOR EACH ROW EXECUTE FUNCTION public.set_transaction_status();

ALTER TABLE public.transactions ALTER COLUMN status SET DEFAULT 'successful';
UPDATE public.transactions SET status = 'successful' WHERE status = 'completed';