/*
# Manual bank transfer declarations

1. New table
   - `donor_transfer_confirmations`: links a donor donation to the admin who
     confirmed the bank transfer declaration. One row per confirmed transfer.

2. New functions (both SECURITY DEFINER, empty search_path)
   - `declare_bank_transfer(p_id uuid, p_campaign_id bigint, p_amount numeric)`:
     called by an authenticated donor account. Inserts a pending donation row
     with method 'virement' and a deterministic provider_reference. Idempotent
     on p_id so a lost response can be retried without duplicates. Validates
     amount (positive, max 2 decimals, max 1e9), confirmed donor email, and
     that the campaign exists.
   - `confirm_bank_transfer(p_id uuid)`: called by an authenticated admin
     (cms_is_admin). Moves the pending transfer declaration to 'confirmed' and
     records the confirmation row. Errors if not found or already processed.

3. Security
   - RLS enabled on donor_transfer_confirmations, no policies: clients never
     read/write it directly; only the SECURITY DEFINER function touches it.
   - All privileges revoked from PUBLIC/anon/authenticated on the table.
   - EXECUTE revoked from PUBLIC/anon on both functions, granted to
     authenticated only. Amounts are validated server-side.

4. Notes
   - No client-side writes to donor_donations for bank transfers: the
     declaration goes through the function so the status stays 'pending'
     until an admin confirms.
   - Begin/commit statements intentionally omitted (Bolt wraps migrations).
*/

CREATE TABLE IF NOT EXISTS public.donor_transfer_confirmations (
  donation_id uuid PRIMARY KEY REFERENCES public.donor_donations(id) ON DELETE RESTRICT,
  confirmed_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  confirmed_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.donor_transfer_confirmations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.donor_transfer_confirmations FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.declare_bank_transfer(p_id uuid, p_campaign_id bigint, p_amount numeric)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_email text; v_name text; v_existing public.donor_donations%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL OR coalesce((auth.jwt()->>'is_anonymous')::boolean, false)
     OR coalesce(auth.jwt()->'app_metadata'->>'space', '') <> 'donateur' THEN
    RAISE EXCEPTION 'Compte donateur authentifié requis';
  END IF;
  SELECT email INTO v_email FROM auth.users WHERE id = auth.uid()
    AND email_confirmed_at IS NOT NULL AND NOT coalesce(is_anonymous, false);
  IF v_email IS NULL THEN RAISE EXCEPTION 'Adresse e-mail confirmée requise'; END IF;
  IF p_id IS NULL OR p_amount IS NULL OR p_amount <= 0 OR p_amount > 1000000000
     OR p_amount <> trunc(p_amount, 2) THEN RAISE EXCEPTION 'Montant invalide'; END IF;
  SELECT content->'name'->>'fr' INTO v_name FROM public.cms_campaigns WHERE id = p_campaign_id;
  IF v_name IS NULL THEN RAISE EXCEPTION 'Campagne introuvable'; END IF;
  INSERT INTO public.donor_donations
    (id, user_id, email, campaign_id, campaign_name, amount, frequency, method, status, provider_reference)
  VALUES (p_id, auth.uid(), v_email, p_campaign_id, v_name, p_amount, 'oneTime', 'virement', 'pending', 'declaration:' || p_id::text)
  ON CONFLICT (id) DO NOTHING;
  SELECT * INTO v_existing FROM public.donor_donations WHERE id = p_id;
  IF v_existing.user_id <> auth.uid() OR v_existing.provider_reference <> 'declaration:' || p_id::text
     OR v_existing.campaign_id <> p_campaign_id OR v_existing.amount <> p_amount THEN
    RAISE EXCEPTION 'Référence de déclaration déjà utilisée';
  END IF;
  RETURN p_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.confirm_bank_transfer(p_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF auth.uid() IS NULL OR coalesce((auth.jwt()->>'is_anonymous')::boolean, false)
     OR NOT public.cms_is_admin() OR NOT EXISTS (
       SELECT 1 FROM auth.users WHERE id = auth.uid() AND email_confirmed_at IS NOT NULL AND NOT coalesce(is_anonymous, false)
     ) THEN RAISE EXCEPTION 'Administrateur authentifié requis'; END IF;
  UPDATE public.donor_donations SET status = 'confirmed', updated_at = now()
    WHERE id = p_id AND status = 'pending' AND method = 'virement'
      AND provider_reference = 'declaration:' || id::text;
  IF NOT FOUND THEN RAISE EXCEPTION 'Déclaration introuvable ou déjà traitée'; END IF;
  INSERT INTO public.donor_transfer_confirmations(donation_id, confirmed_by) VALUES (p_id, auth.uid());
END;
$$;

REVOKE ALL ON FUNCTION public.declare_bank_transfer(uuid,bigint,numeric) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.confirm_bank_transfer(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.declare_bank_transfer(uuid,bigint,numeric) TO authenticated;
GRANT EXECUTE ON FUNCTION public.confirm_bank_transfer(uuid) TO authenticated;
