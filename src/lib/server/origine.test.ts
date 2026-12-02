// Origine des réservations (Hook Board) : capture du code d'une publication, filtrage, conservation jusqu'à la confirmation, export.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { originQuery, publicationsCsv, readOrigin } from './origine.ts';

registerHooks({
  resolve: (spec, ctx, next) =>
    spec === 'astro:env/server'
      ? { url: 'data:text/javascript,export const { DATABASE_URL, SITE_URL, ADMIN_EMAIL, ADMIN_TOTP_SECRET, PASSWORD_PEPPER, STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, RESEND_API_KEY, MAIL_FROM } = process.env;', shortCircuit: true }
      : next(spec, ctx),
  load: (u, ctx, next) => next(u, u.endsWith('.json') ? { ...ctx, importAttributes: { type: 'json' } } : ctx),
});
const url = process.env.TEST_DATABASE_URL;
if (url) process.env.DATABASE_URL = url;
const from = (q: string) => { const p = new URLSearchParams(q); return (k: string) => p.get(k); };

test('capture du code : réseau en liste fermée, identifiant court filtré', () => {
  assert.deepEqual(readOrigin(from('utm_source=instagram&utm_medium=reel&utm_content=E01')), { source: 'instagram', contenu: 'E01' });
  assert.deepEqual(readOrigin(from('utm_source=TikTok&utm_content=reel_12-b')), { source: 'tiktok', contenu: 'reel_12-b' }, 'casse du réseau ignorée');
  assert.deepEqual(readOrigin(from('utm_source=facebook')), { source: 'facebook', contenu: null });
  assert.equal(readOrigin(from('utm_source=evil&utm_content=E01')), null, 'réseau hors liste : rien');
  assert.equal(readOrigin(from('utm_content=E01')), null);
  for (const bad of ['E 01', '<script>', 'a'.repeat(41), 'é01', 'E01;DROP']) assert.equal(readOrigin(from(`utm_source=instagram&utm_content=${encodeURIComponent(bad)}`))?.contenu, null, bad);
  assert.equal(readOrigin(from(`utm_source=instagram&utm_content=${'a'.repeat(40)}`))?.contenu, 'a'.repeat(40));
  // Formulaire POST (valeurs non textuelles ignorées)
  assert.deepEqual(readOrigin((k) => ({ utm_source: 'whatsapp', utm_content: 'E07' } as Record<string, unknown>)[k]), { source: 'whatsapp', contenu: 'E07' });
  assert.equal(readOrigin((k) => ({ utm_source: 42 } as Record<string, unknown>)[k]), null);
});

test('conservation : le code recollé aux liens se relit à l\'étape suivante', () => {
  const o = readOrigin(from('utm_source=instagram&utm_content=E01'));
  const etape2 = `/fr/reserver?${originQuery(o)}&service=16`;
  const etape3 = `/fr/reserver?${originQuery(readOrigin(from(etape2.split('?')[1])))}&service=16&debut=2026-12-10T09%3A00%3A00.000Z`;
  // Retour après connexion : ?retour= encodé puis décodé
  const retour = decodeURIComponent(encodeURIComponent(etape3));
  assert.deepEqual(readOrigin(from(retour.split('?')[1])), o);
  assert.equal(originQuery(null), '');
  assert.equal(originQuery({ source: 'facebook', contenu: null }), 'utm_source=facebook');
});

test('export CSV : en-tête, séparateur ;, contenu vide sans publication', () => {
  const csv = publicationsCsv([
    { semaine: '2026-11-30', source: 'instagram', contenu: 'E01', n: 3 },
    { semaine: '2026-11-30', source: 'facebook', contenu: null, n: 1 },
  ]);
  assert.equal(csv, 'semaine;reseau;contenu;reservations\r\n2026-11-30;instagram;E01;3\r\n2026-11-30;facebook;;1\r\n');
  assert.equal(publicationsCsv([]), 'semaine;reseau;contenu;reservations\r\n');
});

test('confirmation : l\'origine est enregistrée avec la réservation et comptée par semaine', { skip: !url && 'TEST_DATABASE_URL absente' }, async () => {
  const { sql } = await import('./db.ts');
  const { migrate } = await import('../../../db/migrate.mjs');
  const { createBooking } = await import('./booking.ts');
  const { publications } = await import('./metrics.ts');
  await migrate(sql);
  const tag = `o${Date.now()}`;
  const [u] = await sql`INSERT INTO users (email, password_hash, name, email_verified_at, locale) VALUES (${`${tag}@test.local`}, 'x', 'Cliente Test', now(), 'fr') RETURNING id`;
  const [s] = await sql`INSERT INTO services (slug, category, name_fr, name_nl, name_en, duration_min, price_cents, deposit_cents, active)
    VALUES (${`soin-${tag}`}, 'visage', 'Soin, Test', 'Soin, Test', 'Soin, Test', 60, 5000, 0, true) RETURNING id`;
  // Toute la journée ouverte, un jour dans 3 semaines (les créneaux en ligne vont jusqu'à 60 jours)
  const [{ day, wd }] = await sql`SELECT to_char(current_date + 21, 'YYYY-MM-DD') AS day, extract(isodow FROM current_date + 21)::int AS wd`;
  const [h] = await sql`INSERT INTO opening_hours (weekday, opens, closes) VALUES (${wd}, '09:00', '19:00') RETURNING id`;
  try {
    const [{ at }] = await sql`SELECT (${day}::text || ' 10:00')::timestamp AT TIME ZONE 'Europe/Brussels' AS at`;
    const r = await createBooking({ userId: Number(u.id), serviceId: Number(s.id), startsAt: at, lang: 'fr', origin: { source: 'instagram', contenu: 'E01' } });
    assert.ok(r.ok, `réservation créée (${JSON.stringify(r)})`);
    if (!r.ok) return;
    const [b] = await sql`SELECT source, contenu, status FROM bookings WHERE id = ${r.id}`;
    assert.deepEqual([b.source, b.contenu, b.status], ['instagram', 'E01', 'confirmed']);
    // Sans origine : colonnes vides
    const [{ at2 }] = await sql`SELECT (${day}::text || ' 14:00')::timestamp AT TIME ZONE 'Europe/Brussels' AS at2`;
    const r2 = await createBooking({ userId: Number(u.id), serviceId: Number(s.id), startsAt: at2, lang: 'fr' });
    assert.ok(r2.ok);
    if (r2.ok) assert.deepEqual(Object.values((await sql`SELECT source, contenu FROM bookings WHERE id = ${r2.id}`)[0]), [null, null]);
    // La base refuse un identifiant hors format, même sans passer par le site
    await assert.rejects(sql`UPDATE bookings SET contenu = 'E 01' WHERE id = ${r.id}`);
    const rows = (await publications(30)).filter((p) => p.contenu === 'E01' && p.source === 'instagram');
    assert.equal(rows.reduce((t, p) => t + p.n, 0), 1, 'comptée une fois dans le tableau');
  } finally {
    await sql`DELETE FROM bookings WHERE user_id = ${u.id}`;
    await sql`DELETE FROM opening_hours WHERE id = ${h.id}`;
    await sql`DELETE FROM services WHERE id = ${s.id}`;
    await sql`DELETE FROM audit_log WHERE user_id = ${u.id}`.catch(() => {});
    await sql`DELETE FROM users WHERE id = ${u.id}`;
    await sql.end();
  }
});
