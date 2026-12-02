-- Origine d'une réservation (Hook Board) : réseau et identifiant de la publication venus des liens (?utm_source=&utm_content=).
-- Facultatif, aucune donnée personnelle : un réseau d'une liste fermée et un identifiant court.
ALTER TABLE bookings
  ADD COLUMN source text CHECK (source IN ('instagram', 'facebook', 'tiktok', 'whatsapp', 'google', 'youtube', 'pinterest')),
  ADD COLUMN contenu text CHECK (contenu ~ '^[A-Za-z0-9_-]{1,40}$'),
  ADD CONSTRAINT bookings_contenu_source CHECK (contenu IS NULL OR source IS NOT NULL);
CREATE INDEX bookings_source_idx ON bookings (source, contenu) WHERE source IS NOT NULL;
