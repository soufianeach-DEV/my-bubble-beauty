-- Campagnes de promotion : bandeau du site et ruban sur l'image d'accueil entre deux dates (heure de Bruxelles), textes FR, NL, EN,
-- et soin offert : un rendez-vous confirmé sur ce soin pendant la campagne crée un bon cadeau pour le même soin, envoyé à la cliente.
-- Première campagne : l'offre d'hiver Hydra Signature du 30/11 au 11/12/2026. Retour arrière : db/migrations/annuler/033_campagnes.sql.
CREATE TABLE campaigns (
  id bigserial PRIMARY KEY,
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9-]{3,40}$'),
  starts_on date NOT NULL,
  ends_on date NOT NULL,
  title_fr text NOT NULL CHECK (char_length(title_fr) BETWEEN 1 AND 80),
  title_nl text NOT NULL CHECK (char_length(title_nl) BETWEEN 1 AND 80),
  title_en text NOT NULL CHECK (char_length(title_en) BETWEEN 1 AND 80),
  offer_fr text NOT NULL DEFAULT '' CHECK (char_length(offer_fr) <= 120),
  offer_nl text NOT NULL DEFAULT '' CHECK (char_length(offer_nl) <= 120),
  offer_en text NOT NULL DEFAULT '' CHECK (char_length(offer_en) <= 120),
  -- Vide : pas de ruban sur l'image d'accueil
  ribbon_fr text NOT NULL DEFAULT '' CHECK (char_length(ribbon_fr) <= 30),
  ribbon_nl text NOT NULL DEFAULT '' CHECK (char_length(ribbon_nl) <= 30),
  ribbon_en text NOT NULL DEFAULT '' CHECK (char_length(ribbon_en) <= 30),
  -- Null : campagne d'affichage seulement, sans soin offert. Soin retiré de la carte : la campagne reste, sans soin offert
  gift_service_id bigint REFERENCES services ON DELETE SET NULL,
  gift_until date,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (starts_on <= ends_on),
  CHECK (gift_service_id IS NULL OR gift_until > ends_on)
);
ALTER TABLE campaigns ENABLE ROW LEVEL SECURITY;

-- Bon créé par une campagne : rattaché au rendez-vous qui l'a déclenché, un seul par rendez-vous ; annulé si ce rendez-vous l'est
ALTER TABLE gift_cards ADD COLUMN offered_by_booking_id bigint REFERENCES bookings ON DELETE SET NULL;
CREATE UNIQUE INDEX gift_cards_offered_idx ON gift_cards (offered_by_booking_id) WHERE offered_by_booking_id IS NOT NULL;

INSERT INTO campaigns (slug, starts_on, ends_on, title_fr, title_nl, title_en, offer_fr, offer_nl, offer_en, ribbon_fr, ribbon_nl, ribbon_en, gift_service_id, gift_until)
VALUES ('hiver-2026', '2026-11-30', '2026-12-11',
  'Un soin réservé, un second offert', 'Eén behandeling geboekt, een tweede cadeau', 'Book one treatment, receive a second',
  'Hydra Signature, jusqu''au 11 décembre', 'Hydra Signature, tot 11 december', 'Hydra Signature, until 11 December',
  'Promo d''hiver', 'Winterpromo', 'Winter offer',
  (SELECT id FROM services WHERE slug = 'hydra-hydra-signature'), '2027-03-11');
