/*
# Member bank transfers: extend declarations to all member spaces

1. What changes
   - `declare_bank_transfer`: the authenticated-space guard now accepts
     'donateur', 'participant' and 'commercial' instead of 'donateur' only.
     Any approved member can declare a manual bank transfer from their space.

2. Security
   - Same guards as before: non-anonymous authenticated user, confirmed
     e-mail, valid amount (positive, 2 decimals, capped), existing campaign,
     idempotent reference check — every declaration stays tied to auth.uid().
   - No new grants: the function's EXECUTE list and the donor_donations
     policies are unchanged. Role metadata is read-only server-side input.

3. Notes
   - Application code (member spaces) already renders the declaration form
     and history for every member space; this aligns the server contract.
*/

CREATE OR REPLACE FUNCTION public.declare_bank_transfer(p_id uuid, p_campaign_id bigint, p_amount numeric)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_email text; v_name text; v_existing public.donor_donations%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL OR coalesce((auth.jwt()->>'is_anonymous')::boolean, false)
     OR coalesce(auth.jwt()->'app_metadata'->>'space', '') NOT IN ('donateur', 'participant', 'commercial') THEN
    RAISE EXCEPTION 'Compte membre authentifié requis';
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
