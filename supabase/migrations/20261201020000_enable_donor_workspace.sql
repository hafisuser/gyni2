-- Extension des profils/messagerie aux donateurs. Registre de dons en lecture seule côté client.
BEGIN;
ALTER TABLE public.member_messages DROP CONSTRAINT member_messages_sender_role_check;
ALTER TABLE public.member_messages ADD CONSTRAINT member_messages_sender_role_check CHECK (sender_role IN ('participant','donateur','admin'));
DROP POLICY member_messages_send ON public.member_messages;
CREATE POLICY member_messages_send ON public.member_messages FOR INSERT TO authenticated WITH CHECK (
  sender_id=(SELECT auth.uid()) AND (
    (public.cms_is_admin() AND sender_role='admin') OR
    (NOT public.cms_is_admin() AND owner_id=(SELECT auth.uid()) AND (
      (coalesce(auth.jwt()->'app_metadata'->>'space','participant')='participant' AND sender_role='participant') OR
      (auth.jwt()->'app_metadata'->>'space'='donateur' AND sender_role='donateur')
    ))
  )
);

-- Les écritures proviendront exclusivement du backend de paiement privilégié / webhook vérifié.
-- Aucun paiement n'est créé ou confirmé par un navigateur. Pas de seed de transactions fictives.
CREATE TABLE public.donor_donations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  email text NOT NULL,
  campaign_id bigint NOT NULL CHECK (campaign_id > 0 AND campaign_id <= 9007199254740991),
  campaign_name text NOT NULL CHECK (length(btrim(campaign_name)) BETWEEN 1 AND 20000),
  amount numeric(12,2) NOT NULL CHECK (amount > 0 AND amount <= 1000000000),
  currency text NOT NULL DEFAULT 'EUR' CHECK (currency='EUR'),
  frequency text NOT NULL CHECK (frequency IN ('oneTime','monthly')),
  method text NOT NULL CHECK (method IN ('virement','card','crypto')),
  status text NOT NULL CHECK (status IN ('pending','confirmed','refunded')),
  -- Référence idempotente émise par le prestataire / backend de confiance, jamais un secret.
  provider_reference text NOT NULL UNIQUE CHECK (length(btrim(provider_reference)) BETWEEN 1 AND 500),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
-- Pas de FK vers le catalogue : supprimer une campagne ne doit pas effacer l’historique financier.
CREATE INDEX donor_donations_owner_date ON public.donor_donations(user_id,created_at DESC,id);
ALTER TABLE public.donor_donations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.donor_donations FROM anon,authenticated;
GRANT SELECT ON public.donor_donations TO authenticated;
CREATE POLICY donor_donations_read ON public.donor_donations FOR SELECT TO authenticated USING (user_id=(SELECT auth.uid()) OR public.cms_is_admin());
COMMIT;
