// Campagnes de promotion (table campaigns) : bandeau et ruban du site public entre deux dates, et soin offert.
// Un rendez-vous confirmé sur le soin de la campagne, pendant la campagne, crée un bon cadeau pour le même soin (même code que les
// bons de l'admin, même champ à la réservation) et l'envoie à la cliente. Le bon ne se réserve qu'une fois ce rendez-vous passé et honoré
// (checkGift), et il est annulé si ce rendez-vous est annulé.
// Ni « gratuit » ni pourcentage dans les textes : un soin offert n'est pas une annonce de réduction (CDE art. VI.18).
import { z } from 'astro/zod';
import { sql } from './db.ts';
import { journal } from './journal.ts';
import { giftMail, sendMail } from './mail.ts';
import { newGiftCode } from './cadeaux.ts';
import type { Result } from './admin.ts';
import type { Lang } from '../site.ts';

export type Campaign = {
  id: number; slug: string; starts_on: string; ends_on: string;
  title_fr: string; title_nl: string; title_en: string; offer_fr: string; offer_nl: string; offer_en: string; ribbon_fr: string; ribbon_nl: string; ribbon_en: string;
  gift_service_id: number | null; gift_until: string | null; active: boolean;
};
export type CampaignState = 'a-venir' | 'en-cours' | 'terminee' | 'desactivee';
export const STATE_LABELS: Record<CampaignState, string> = { 'a-venir': 'À venir', 'en-cours': 'En cours', terminee: 'Terminée', desactivee: 'Désactivée' };
export const campaignState = (c: Pick<Campaign, 'starts_on' | 'ends_on' | 'active'>, today: string): CampaignState =>
  !c.active ? 'desactivee' : today < c.starts_on ? 'a-venir' : today > c.ends_on ? 'terminee' : 'en-cours';

// Ce que le site public reçoit (/api/campagne) : textes des trois langues, bornes en instants UTC (minuit à Bruxelles, fin de journée incluse)
export type PublicCampaign = {
  slug: string; start: string; end: string; gift: string | null;
  title: Record<Lang, string>; offer: Record<Lang, string>; ribbon: Record<Lang, string>;
};
const toPublic = (c: Campaign & { start: Date; end: Date; gift: string | null }): PublicCampaign => ({
  slug: c.slug, start: c.start.toISOString(), end: c.end.toISOString(), gift: c.gift,
  title: { fr: c.title_fr, nl: c.title_nl, en: c.title_en },
  offer: { fr: c.offer_fr, nl: c.offer_nl, en: c.offer_en },
  ribbon: { fr: c.ribbon_fr, nl: c.ribbon_nl, en: c.ribbon_en },
});

// Campagne en cours aujourd'hui (jour de Bruxelles). preview : sinon la prochaine à venir, pour relire le bandeau avant la date.
export async function publicCampaign(preview = false): Promise<PublicCampaign | null> {
  const [c] = await sql<(Campaign & { start: Date; end: Date; gift: string | null })[]>`
    SELECT c.slug, c.starts_on::text, c.ends_on::text, c.title_fr, c.title_nl, c.title_en, c.offer_fr, c.offer_nl, c.offer_en, c.ribbon_fr, c.ribbon_nl, c.ribbon_en,
      (c.starts_on::timestamp AT TIME ZONE 'Europe/Brussels') AS start, ((c.ends_on + 1)::timestamp AT TIME ZONE 'Europe/Brussels') AS "end", s.slug AS gift
    FROM campaigns c LEFT JOIN services s ON s.id = c.gift_service_id
    WHERE c.active AND c.ends_on >= current_date ${preview ? sql`` : sql`AND c.starts_on <= current_date`}
    ORDER BY c.starts_on, c.id LIMIT 1`;
  return c ? toPublic(c) : null;
}

// La mention « +1 » de la réservation : seulement le soin offert de la campagne, pendant sa fenêtre (bornes de /api/campagne).
export const giftApplies = (c: PublicCampaign | null, serviceSlug: string, now = Date.now()): boolean =>
  !!c?.gift && c.gift === serviceSlug && now >= Date.parse(c.start) && now <= Date.parse(c.end);

const MESSAGE: Record<Lang, (day: string) => string> = {
  fr: (d) => `Offert avec votre rendez-vous du ${d}, à réserver après celui-ci. Pour vous, ou pour une personne qui vous est chère.`,
  nl: (d) => `Aangeboden bij uw afspraak van ${d}, te boeken na die afspraak. Voor u, of voor iemand die u lief is.`,
  en: (d) => `Offered with your appointment of ${d}, to be booked after it. For you, or for someone dear to you.`,
};
const LOCALE: Record<Lang, string> = { fr: 'fr-BE', nl: 'nl-BE', en: 'en-GB' };
export const giftMessage = (lang: Lang, startsAt: Date) =>
  MESSAGE[lang](new Intl.DateTimeFormat(LOCALE[lang], { timeZone: 'Europe/Brussels', dateStyle: 'long' }).format(startsAt));

// Rendez-vous confirmé : si une campagne en cours offre ce soin, un bon pour le même soin part à la cliente.
// Rejouable : l'index unique sur le rendez-vous empêche un second bon. Rien pour une invitée sans compte, ni pour un rendez-vous déjà offert ou pris sur un forfait.
export async function offerGift(bookingId: number): Promise<number | null> {
  const [b] = await sql<{ user_id: number; service_id: number; starts_at: Date; email: string; name: string | null; locale: Lang; campaign_id: number; gift_until: string; name_fr: string; name_nl: string; name_en: string }[]>`
    SELECT b.user_id, b.service_id, b.starts_at, u.email, u.name, u.locale, c.id AS campaign_id, c.gift_until::text, s.name_fr, s.name_nl, s.name_en
    FROM bookings b JOIN users u ON u.id = b.user_id JOIN services s ON s.id = b.service_id
    JOIN campaigns c ON c.active AND c.gift_service_id = b.service_id AND current_date BETWEEN c.starts_on AND c.ends_on
    WHERE b.id = ${bookingId} AND b.status = 'confirmed' AND b.gift_card_id IS NULL AND b.package_id IS NULL
    ORDER BY c.starts_on DESC LIMIT 1`;
  if (!b) return null;
  const message = giftMessage(b.locale, b.starts_at);
  for (let i = 0; i < 5; i++) {
    const code = newGiftCode();
    if ((await sql`SELECT 1 FROM promo_codes WHERE code = ${code}`).length) continue;
    const [g] = await sql<{ id: number }[]>`
      INSERT INTO gift_cards (code, recipient, recipient_email, user_id, service_id, message, expires_on, offered_by_booking_id)
      VALUES (${code}, ${b.name || b.email}, ${b.email}, ${b.user_id}, ${b.service_id}, ${message}, ${b.gift_until}, ${bookingId})
      ON CONFLICT DO NOTHING RETURNING id`;
    if (!g) {
      // Collision de code : nouvel essai ; bon déjà offert pour ce rendez-vous : rien à faire
      if ((await sql`SELECT 1 FROM gift_cards WHERE offered_by_booking_id = ${bookingId}`).length) return null;
      continue;
    }
    journal('gift_offered', { client: b.user_id, booking: bookingId, details: { gift_id: g.id, campaign_id: b.campaign_id } });
    const service = { fr: b.name_fr, nl: b.name_nl, en: b.name_en }[b.locale].replace(/^[^,]+, /, '');
    sendMail(b.email, giftMail(b.locale, { recipient: b.name || b.email, service, code, expires_on: b.gift_until, message }));
    return g.id;
  }
  return null;
}

// Rendez-vous annulé : le bon qu'il avait fait gagner est annulé, sauf s'il a déjà servi (rendez-vous pris dessus, ou noté utilisé)
export async function cancelOfferedGift(bookingId: number): Promise<void> {
  const rows = await sql<{ id: number }[]>`UPDATE gift_cards g SET cancelled_at = now() WHERE g.offered_by_booking_id = ${bookingId} AND g.used_at IS NULL AND g.cancelled_at IS NULL
    AND NOT EXISTS (SELECT 1 FROM bookings b WHERE b.gift_card_id = g.id AND b.status IN ('pending_payment', 'confirmed')) RETURNING g.id`;
  for (const r of rows) journal('gift_offered_cancelled', { booking: bookingId, details: { gift_id: r.id } });
}

// Admin
export const listCampaigns = () => sql<(Campaign & { service: string | null; gifts: number })[]>`
  SELECT c.id, c.slug, c.starts_on::text, c.ends_on::text, c.title_fr, c.title_nl, c.title_en, c.offer_fr, c.offer_nl, c.offer_en, c.ribbon_fr, c.ribbon_nl, c.ribbon_en,
    c.gift_service_id, c.gift_until::text, c.active, s.name_fr AS service,
    (SELECT count(*)::int FROM gift_cards g JOIN bookings b ON b.id = g.offered_by_booking_id WHERE b.service_id = c.gift_service_id AND g.issued_on BETWEEN c.starts_on AND c.ends_on) AS gifts
  FROM campaigns c LEFT JOIN services s ON s.id = c.gift_service_id ORDER BY c.starts_on DESC, c.id DESC`;

const day = z.string({ error: 'Date invalide.' }).regex(/^\d{4}-\d{2}-\d{2}$/, 'Date invalide.');
const text = (max: number, label: string, min = 0) => z.string({ error: `${label} : ${max} caractères au plus.` }).trim().min(min, `${label} : à remplir.`).max(max, `${label} : ${max} caractères au plus.`).regex(/^\P{Cc}*$/u, `${label} : caractères interdits.`);
const blank = (v: unknown) => (v === '' || v == null ? null : v);
export const campaignForm = z.object({
  id: z.coerce.number().int().min(1).max(2_000_000_000).optional(),
  slug: z.string({ error: 'Identifiant : 3 à 40 caractères, minuscules, chiffres ou tirets.' }).trim().toLowerCase().regex(/^[a-z0-9-]{3,40}$/, 'Identifiant : 3 à 40 caractères, minuscules, chiffres ou tirets.'),
  starts_on: day, ends_on: day,
  title_fr: text(80, 'Titre FR', 1), title_nl: text(80, 'Titre NL', 1), title_en: text(80, 'Titre EN', 1),
  offer_fr: text(120, 'Ligne FR').default(''), offer_nl: text(120, 'Ligne NL').default(''), offer_en: text(120, 'Ligne EN').default(''),
  ribbon_fr: text(30, 'Ruban FR').default(''), ribbon_nl: text(30, 'Ruban NL').default(''), ribbon_en: text(30, 'Ruban EN').default(''),
  gift_service_id: z.preprocess(blank, z.coerce.number().int().min(1).max(2_000_000_000).nullable()),
  gift_until: z.preprocess(blank, day.nullable()),
  active: z.preprocess((v) => v === 'on', z.boolean()),
}).refine((c) => c.starts_on <= c.ends_on, { message: 'La fin est avant le début.', path: ['ends_on'] })
  .refine((c) => !c.gift_service_id || (c.gift_until && c.gift_until > c.ends_on), { message: 'Un soin offert demande une date limite du bon, après la fin de la campagne.', path: ['gift_until'] });

export async function saveCampaign(actor: number, form: FormData): Promise<Result> {
  const p = campaignForm.safeParse(Object.fromEntries(form));
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message ?? 'Saisie invalide.' };
  const { id, ...row } = p.data;
  if (row.gift_service_id && !(await sql`SELECT 1 FROM services WHERE id = ${row.gift_service_id} AND retired_at IS NULL`).length) return { ok: false, error: 'Soin introuvable.' };
  try {
    const [r] = id ? await sql`UPDATE campaigns SET ${sql(row)} WHERE id = ${id} RETURNING id` : await sql`INSERT INTO campaigns ${sql(row)} RETURNING id`;
    if (!r) return { ok: false, error: 'Campagne introuvable.' };
    journal('admin_action', { actor, details: { action: id ? 'campaign_updated' : 'campaign_created', campaign_id: r.id, slug: row.slug, active: row.active } });
    return { ok: true, id: r.id };
  } catch (e) {
    if ((e as { code?: string })?.code === '23505') return { ok: false, error: 'Cet identifiant existe déjà.' };
    throw e;
  }
}

export async function toggleCampaign(actor: number, form: FormData): Promise<Result> {
  const p = z.object({ id: z.coerce.number().int().min(1), active: z.preprocess((v) => v === 'on', z.boolean()) }).safeParse(Object.fromEntries(form));
  if (!p.success) return { ok: false, error: 'Saisie invalide.' };
  const [r] = await sql`UPDATE campaigns SET active = ${p.data.active} WHERE id = ${p.data.id} RETURNING id`;
  if (!r) return { ok: false, error: 'Campagne introuvable.' };
  journal('admin_action', { actor, details: { action: p.data.active ? 'campaign_enabled' : 'campaign_disabled', campaign_id: r.id } });
  return { ok: true, id: r.id };
}
