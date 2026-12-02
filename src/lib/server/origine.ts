// Origine d'une réservation (Hook Board) : de quel réseau et de quelle publication vient la cliente.
// Les liens des publications portent ?utm_source=instagram&utm_content=E01. Le code voyage dans l'URL d'une étape à l'autre
// (liens, formulaires, retour après connexion) : ni cookie ni stockage dans le navigateur, donc rien à consentir (ePrivacy art. 5.3),
// et aucune donnée personnelle : seulement un réseau d'une liste fermée et un identifiant court de publication.
export const SOURCES = ['instagram', 'facebook', 'tiktok', 'whatsapp', 'google', 'youtube', 'pinterest'] as const;
export type Source = (typeof SOURCES)[number];
export type Origin = { source: Source; contenu: string | null };
const CONTENU = /^[A-Za-z0-9_-]{1,40}$/;

// Lit et filtre le code ; réseau hors liste = pas d'origine du tout, identifiant invalide = réseau seul
export function readOrigin(get: (k: string) => unknown): Origin | null {
  const raw = get('utm_source');
  const source = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  if (!(SOURCES as readonly string[]).includes(source)) return null;
  const c = get('utm_content');
  return { source: source as Source, contenu: typeof c === 'string' && CONTENU.test(c.trim()) ? c.trim() : null };
}

// Paramètres à recoller aux liens du parcours : '' sans origine
export const originQuery = (o: Origin | null) =>
  o ? `utm_source=${o.source}${o.contenu ? `&utm_content=${encodeURIComponent(o.contenu)}` : ''}` : '';

// Export du tableau « Réservations par publication » pour le Hook Board (séparateur ;, lu tel quel par Excel en français)
export type PublicationRow = { semaine: string; source: string; contenu: string | null; n: number };
const cell = (v: string) => (/[";\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
export const publicationsCsv = (rows: PublicationRow[]) =>
  ['semaine;reseau;contenu;reservations', ...rows.map((r) => [r.semaine, r.source, r.contenu ?? '', String(r.n)].map(cell).join(';'))].join('\r\n') + '\r\n';
