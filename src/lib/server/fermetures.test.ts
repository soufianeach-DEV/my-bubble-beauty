// Fermer le cabinet (Admin › Horaires) : une fermeture retire tout de suite les créneaux de la réservation en ligne,
// et un rendez-vous déjà pris sur la période est signalé, jamais annulé. Sur une vraie base (TEST_DATABASE_URL), sinon sauté.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

registerHooks({
  resolve: (spec, ctx, next) =>
    spec === 'astro:env/server'
      ? { url: 'data:text/javascript,export const { DATABASE_URL, SITE_URL, ADMIN_EMAIL, ADMIN_TOTP_SECRET, PASSWORD_PEPPER, STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, RESEND_API_KEY, MAIL_FROM } = process.env;', shortCircuit: true }
      : next(spec, ctx),
  load: (u, ctx, next) => next(u, u.endsWith('.json') ? { ...ctx, importAttributes: { type: 'json' } } : ctx),
});
const url = process.env.TEST_DATABASE_URL;
if (url) process.env.DATABASE_URL = url;

test('fermeture : créneaux retirés, rendez-vous existants signalés sans annulation', { skip: !url && 'TEST_DATABASE_URL absente' }, async () => {
  const { sql } = await import('./db.ts');
  const { migrate } = await import('../../../db/migrate.mjs');
  const { slots } = await import('./slots.ts');
  const { addClosure, closureConflicts, deleteClosure } = await import('./admin.ts');
  await migrate(sql);
  const tag = `f${Date.now()}`;
  // Un lundi dans environ un mois (les créneaux en ligne vont jusqu'à 60 jours), sur une base de test sans autre rendez-vous
  const [{ day }] = await sql`SELECT to_char(d + ((8 - extract(isodow FROM d)::int) % 7), 'YYYY-MM-DD') AS day FROM (SELECT current_date + 30 AS d) x`;
  const [u] = await sql`INSERT INTO users (email, password_hash, name, email_verified_at, locale) VALUES (${`${tag}@test.local`}, 'x', 'Cliente Test', now(), 'fr') RETURNING id`;
  const [s] = await sql`INSERT INTO services (slug, category, name_fr, name_nl, name_en, duration_min, price_cents, active)
    VALUES (${`soin-${tag}`}, 'visage', 'Soin, Test', 'Soin, Test', 'Soin, Test', 60, 5000, true) RETURNING id`;
  const [h] = await sql`INSERT INTO opening_hours (weekday, opens, closes) VALUES (1, '10:00', '18:00') RETURNING id`;
  const closures: number[] = [];
  const close = async (fields: Record<string, string>) => {
    const f = new FormData();
    for (const [k, v] of Object.entries(fields)) f.set(k, v);
    const r = await addClosure(Number(u.id), f);
    assert.ok(r.ok, 'fermeture enregistrée');
    if (r.ok) closures.push(Number(r.id));
  };
  const heures = async () => (await slots(Number(s.id), day)).map((x) => x.label);
  try {
    assert.ok((await heures()).includes('12:00'), 'avant : 12:00 est proposé');

    // Quelques heures : 12:00 à 14:00 disparaissent, le matin reste
    await close({ jour: day, start_time: '12:00', end_time: '14:00', reason: 'Dentiste' });
    const partiel = await heures();
    assert.ok(!partiel.includes('12:00') && !partiel.includes('13:00'), 'plus de créneau entre 12:00 et 14:00');
    assert.ok(partiel.includes('10:00'), 'le matin reste ouvert');

    // Formulaire guidé : l'après-midi seulement, dès 13:00
    await close({ start_day: day, end_day: day, quand: 'aprem' });
    const aprem = await heures();
    assert.ok(!aprem.includes('15:00') && aprem.includes('10:00'), 'après-midi fermé, matin ouvert');

    // Un rendez-vous déjà pris à 15:00, puis la journée entière fermée : il est signalé, pas annulé
    const [{ at }] = await sql`SELECT (${day}::text || ' 15:00')::timestamp AT TIME ZONE 'Europe/Brussels' AS at`;
    const [b] = await sql`INSERT INTO bookings (user_id, service_id, starts_at, ends_at, status, price_cents)
      VALUES (${u.id}, ${s.id}, ${at}, ${new Date(at.getTime() + 3_600_000)}, 'confirmed', 5000) RETURNING id`;
    await close({ jour: day, reason: 'Congé' });
    assert.deepEqual(await heures(), [], 'journée fermée : aucun créneau');
    const conflits = (await closureConflicts()).filter((c) => Number(c.id) === Number(b.id));
    assert.equal(conflits.length, 1, 'le rendez-vous de 15:00 est signalé');
    const [still] = await sql`SELECT status FROM bookings WHERE id = ${b.id}`;
    assert.equal(still.status, 'confirmed', 'jamais annulé automatiquement');

    // Supprimer les fermetures d'un seul bouton (bloc regroupé) : les créneaux libres reviennent
    const f = new FormData();
    for (const id of closures.splice(0)) f.append('id', String(id));
    assert.ok((await deleteClosure(Number(u.id), f)).ok);
    assert.ok((await heures()).includes('10:00'), 'après suppression : le matin est de nouveau proposé');
  } finally {
    if (closures.length) await sql`DELETE FROM closures WHERE id = ANY(${closures})`;
    await sql`DELETE FROM bookings WHERE user_id = ${u.id}`;
    await sql`DELETE FROM opening_hours WHERE id = ${h.id}`;
    await sql`DELETE FROM services WHERE id = ${s.id}`;
    await sql`DELETE FROM audit_log WHERE user_id = ${u.id}`.catch(() => {});
    await sql`DELETE FROM users WHERE id = ${u.id}`;
    await sql.end();
  }
});
