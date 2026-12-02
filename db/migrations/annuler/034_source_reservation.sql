-- Retour arrière de 034 : retire l'origine des réservations (les valeurs enregistrées sont perdues)
DROP INDEX IF EXISTS bookings_source_idx;
ALTER TABLE bookings DROP CONSTRAINT IF EXISTS bookings_contenu_source, DROP COLUMN IF EXISTS contenu, DROP COLUMN IF EXISTS source;
