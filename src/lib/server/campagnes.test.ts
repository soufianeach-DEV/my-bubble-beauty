import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

// campagnes.ts importe mail.ts, qui lit astro:env/server : même stub que les autres tests, sans base de données
registerHooks({
  resolve: (spec, ctx, next) =>
    spec === 'astro:env/server'
      ? { url: 'data:text/javascript,export const { DATABASE_URL, SITE_URL, ADMIN_EMAIL, ADMIN_TOTP_SECRET, PASSWORD_PEPPER, STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, RESEND_API_KEY, MAIL_FROM } = process.env;', shortCircuit: true }
      : next(spec, ctx),
  load: (u, ctx, next) => next(u, u.endsWith('.json') ? { ...ctx, importAttributes: { type: 'json' } } : ctx),
});
// La base de test, si elle est donnée, doit être connue avant l'import de db.ts
if (process.env.TEST_DATABASE_URL) process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
const { campaignForm, campaignState, giftApplies, giftMessage } = await import('./campagnes.ts');

const base = { slug: 'hiver-2026', starts_on: '2026-11-30', ends_on: '2026-12-11', title_fr: 'Un soin réservé, un second offert', title_nl: 'Eén geboekt, een tweede cadeau', title_en: 'Book one, receive a second' };

test('état de la campagne selon le jour', () => {
  assert.equal(campaignState({ starts_on: '2026-11-30', ends_on: '2026-12-11', active: true }, '2026-11-27'), 'a-venir');
  assert.equal(campaignState({ starts_on: '2026-11-30', ends_on: '2026-12-11', active: true }, '2026-11-30'), 'en-cours');
  assert.equal(campaignState({ starts_on: '2026-11-30', ends_on: '2026-12-11', active: true }, '2026-12-11'), 'en-cours');
  assert.equal(campaignState({ starts_on: '2026-11-30', ends_on: '2026-12-11', active: true }, '2026-12-12'), 'terminee');
  assert.equal(campaignState({ starts_on: '2026-11-30', ends_on: '2026-12-11', active: false }, '2026-12-01'), 'desactivee');
});

test('formulaire : dates cohérentes, bon après la fin, champs vides acceptés', () => {
  const ok = campaignForm.safeParse({ ...base, gift_service_id: '12', gift_until: '2027-03-11', active: 'on' });
  assert.ok(ok.success, JSON.stringify(ok.error?.issues));
  assert.deepEqual([ok.data.gift_service_id, ok.data.gift_until, ok.data.active, ok.data.offer_fr, ok.data.ribbon_nl], [12, '2027-03-11', true, '', '']);
  const none = campaignForm.safeParse({ ...base, gift_service_id: '', gift_until: '' });
  assert.ok(none.success, JSON.stringify(none.error?.issues));
  assert.deepEqual([none.data.gift_service_id, none.data.gift_until, none.data.active], [null, null, false]);
  assert.ok(!campaignForm.safeParse({ ...base, ends_on: '2026-11-29' }).success);
  assert.ok(!campaignForm.safeParse({ ...base, gift_service_id: '12', gift_until: '2026-12-11' }).success);
  assert.ok(!campaignForm.safeParse({ ...base, gift_service_id: '12', gift_until: '' }).success);
  assert.ok(!campaignForm.safeParse({ ...base, slug: 'Hiver 2026' }).success);
  assert.ok(!campaignForm.safeParse({ ...base, title_fr: '' }).success);
});

test('mention « +1 » : le soin offert, pendant la fenêtre seulement', () => {
  const txt = { fr: '', nl: '', en: '' };
  const c = { slug: 'hiver-2026', start: '2026-11-29T23:00:00.000Z', end: '2026-12-11T23:00:00.000Z', gift: 'hydra-hydra-signature', title: txt, offer: txt, ribbon: txt };
  const pendant = Date.parse('2026-12-05T10:00:00Z');
  assert.equal(giftApplies(c, 'hydra-hydra-signature', pendant), true);
  assert.equal(giftApplies(c, 'ongles-manucure', pendant), false, 'autre prestation : pas de mention');
  assert.equal(giftApplies(c, 'hydra-hydra-signature', Date.parse('2026-12-12T08:00:00Z')), false, 'après la fin : plus rien');
  assert.equal(giftApplies({ ...c, gift: null }, 'hydra-hydra-signature', pendant), false);
  assert.equal(giftApplies(null, 'hydra-hydra-signature', pendant), false);
});

test('message du bon offert, date à Bruxelles dans la langue de la cliente', () => {
  const d = new Date('2026-12-03T13:30:00Z');
  assert.equal(giftMessage('fr', d), 'Offert avec votre rendez-vous du 3 décembre 2026, à réserver après celui-ci. Pour vous, ou pour une personne qui vous est chère.');
  assert.match(giftMessage('nl', d), /^Aangeboden bij uw afspraak van 3 december 2026,/);
  assert.match(giftMessage('en', d), /^Offered with your appointment of 3 December 2026,/);
});

// Sur une base jetable (TEST_DATABASE_URL=… npm test) : bon offert à la confirmation, une seule fois, annulé avec le rendez-vous
const url = process.env.TEST_DATABASE_URL;
test('bon offert par une campagne, sur une vraie base', { skip: !url && 'TEST_DATABASE_URL absente' }, async () => {
  process.env.DATABASE_URL = url;
  const { sql } = await import('./db.ts');
  const { migrate } = await import('../../../db/migrate.mjs');
  const { offerGift, cancelOfferedGift } = await import('./campagnes.ts');
  const { checkGift } = await import('./cadeaux.ts');
  const tag = `c${Date.now()}`;
  await migrate(sql);
  const [u] = await sql`INSERT INTO users (email, password_hash, name, email_verified_at, locale) VALUES (${`${tag}@test.local`}, 'x', 'Cliente Test', now(), 'fr') RETURNING id`;
  const [s] = await sql`INSERT INTO services (slug, category, name_fr, name_nl, name_en, duration_min, price_cents, active)
    VALUES (${`hydra-${tag}`}, 'visage', 'Soins Hydra, Test', 'Hydra, Test', 'Hydra, Test', 90, 17500, true) RETURNING id`;
  const [other] = await sql`INSERT INTO services (slug, category, name_fr, name_nl, name_en, duration_min, price_cents, active)
    VALUES (${`autre-${tag}`}, 'visage', 'Autre, Test', 'Autre, Test', 'Autre, Test', 30, 5000, true) RETURNING id`;
  await sql`INSERT INTO campaigns (slug, starts_on, ends_on, title_fr, title_nl, title_en, gift_service_id, gift_until)
    VALUES (${`test-${tag}`}, current_date, current_date + 7, 'Test', 'Test', 'Test', ${s.id}, (current_date + 100)::date)`;
  // Deux rendez-vous à des jours différents (une seule praticienne, jamais de chevauchement), loin des dates des autres tests ; tout est effacé à la fin
  const book = async (service: number, days: number) => {
    const at = new Date(Date.UTC(2031, 5, days, 9, 0));
    return (await sql`INSERT INTO bookings (user_id, service_id, starts_at, ends_at, status, price_cents)
      VALUES (${u.id}, ${service}, ${at}, ${new Date(at.getTime() + 5_400_000)}, 'confirmed', 17500) RETURNING id`)[0].id as number;
  };
  try {
  const b = await book(s.id, 1);
  const giftId = await offerGift(b);
  assert.ok(giftId, 'un bon est créé');
  assert.equal(await offerGift(b), null, 'jamais deux bons pour le même rendez-vous');
  const [g] = await sql`SELECT code, recipient, recipient_email, user_id, service_id, expires_on::text, message, offered_by_booking_id, cancelled_at FROM gift_cards WHERE id = ${giftId}`;
  assert.match(g.code, /^CADEAU-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
  assert.deepEqual([g.recipient, g.recipient_email, Number(g.user_id), Number(g.service_id), Number(g.offered_by_booking_id), g.cancelled_at], ['Cliente Test', `${tag}@test.local`, Number(u.id), Number(s.id), b, null]);
  assert.match(g.message, /^Offert avec votre rendez-vous du /);
  // Tant que le rendez-vous d'origine n'a pas eu lieu, le bon ne se réserve pas ; une fois passé et honoré, il se réserve
  assert.deepEqual(await checkGift(sql, g.code, Number(s.id)), { problem: 'not_started' });
  await sql`UPDATE bookings SET starts_at = now() - interval '3 hours', ends_at = now() - interval '1 hour' WHERE id = ${b}`;
  assert.deepEqual(await checkGift(sql, g.code, Number(s.id)), { id: giftId });
  await sql`UPDATE bookings SET no_show = true WHERE id = ${b}`;
  assert.deepEqual(await checkGift(sql, g.code, Number(s.id)), { problem: 'not_started' });
  await sql`UPDATE bookings SET no_show = false WHERE id = ${b}`;
  // Un autre soin pendant la campagne : rien
  assert.equal(await offerGift(await book(other.id, 2)), null);
  // Rendez-vous annulé : le bon tombe
  await cancelOfferedGift(b);
  const [after] = await sql`SELECT cancelled_at FROM gift_cards WHERE id = ${giftId}`;
  assert.ok(after.cancelled_at);
  const [j] = await sql`SELECT count(*)::int AS n FROM audit_log WHERE action IN ('gift_offered', 'gift_offered_cancelled') AND booking_id = ${b}`;
  assert.equal(j.n, 2);
  } finally {
    await sql`DELETE FROM gift_cards WHERE user_id = ${u.id}`;
    await sql`DELETE FROM bookings WHERE user_id = ${u.id}`;
    await sql`DELETE FROM campaigns WHERE slug = ${`test-${tag}`}`;
    await sql`DELETE FROM services WHERE id IN (${s.id}, ${other.id})`;
    await sql`DELETE FROM users WHERE id = ${u.id}`;
    await sql.end();
  }
});
