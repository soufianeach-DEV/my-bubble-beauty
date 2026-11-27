-- Retour arrière de 033_campagnes.sql : les bons déjà offerts restent (ils perdent seulement leur rattachement au rendez-vous).
DROP INDEX IF EXISTS gift_cards_offered_idx;
ALTER TABLE gift_cards DROP COLUMN IF EXISTS offered_by_booking_id;
DROP TABLE IF EXISTS campaigns;
DELETE FROM migrations WHERE name = '033_campagnes.sql';
