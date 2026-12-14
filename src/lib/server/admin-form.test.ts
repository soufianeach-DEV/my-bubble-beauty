import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addDays, agendaForm, centsInput, closureForm, closureGroups, closureLabel, closurePlan, hoursForm, monday, newBookingForm, promoForm, quickClosure, serviceForm, toCents, totpForm, bulkServiceForm } from './admin-form.ts';

test('formulaire guidé : du … au …, journée, matin, après-midi, de … à …', () => {
  const plan = (o: Record<string, string>) => { const r = closurePlan(o); return r.ok ? r.list.map((c) => `${c.starts}>${c.ends}`) : r.error; };
  // Toute la journée : une seule fermeture, « Au » vide = un jour
  assert.deepEqual(plan({ start_day: '2026-12-22', end_day: '2026-12-24', quand: 'jour' }), ['2026-12-22 00:00>2026-12-25 00:00']);
  assert.deepEqual(plan({ start_day: '2026-12-22', quand: 'jour' }), ['2026-12-22 00:00>2026-12-23 00:00']);
  // Une partie de journée sur plusieurs jours : une fermeture par jour, les nuits restent hors fermeture
  assert.deepEqual(plan({ start_day: '2026-12-22', end_day: '2026-12-23', quand: 'aprem' }), ['2026-12-22 13:00>2026-12-23 00:00', '2026-12-23 13:00>2026-12-24 00:00']);
  assert.deepEqual(plan({ start_day: '2026-12-22', quand: 'matin' }), ['2026-12-22 00:00>2026-12-22 13:00']);
  assert.deepEqual(plan({ start_day: '2026-12-22', end_day: '2026-12-23', quand: 'heures', start_time: '12:00', end_time: '14:00' }), ['2026-12-22 12:00>2026-12-22 14:00', '2026-12-23 12:00>2026-12-23 14:00']);
  // Anciens formulaires (agenda, boutons « Fermer aujourd'hui ») : sans « quand »
  assert.deepEqual(plan({ jour: '2026-12-22' }), ['2026-12-22 00:00>2026-12-23 00:00']);
  assert.deepEqual(plan({ jour: '2026-12-22', start_time: '12:00', end_time: '14:00' }), ['2026-12-22 12:00>2026-12-22 14:00']);
  // Refus
  assert.equal(plan({ start_day: '2026-12-22', quand: 'heures', start_time: '12:00' }), "Indiquez l'heure de début et l'heure de fin.");
  assert.equal(plan({ start_day: '2026-12-24', end_day: '2026-12-22', quand: 'jour' }), 'La fin de la fermeture doit suivre son début.');
  assert.match(String(plan({ start_day: '2026-01-01', end_day: '2026-12-31', quand: 'matin' })), /trop longue/);
});

test('fermetures à venir : mêmes heures sur des jours qui se suivent = un seul bloc', () => {
  // Hiver : Bruxelles = UTC+1
  const row = (id: number, s: string, e: string, reason = '') => ({ id, starts_at: new Date(s), ends_at: new Date(e), reason });
  const g = closureGroups([
    row(1, '2026-12-22T12:00:00Z', '2026-12-22T23:00:00Z', 'Fêtes'),
    row(2, '2026-12-23T12:00:00Z', '2026-12-23T23:00:00Z', 'Fêtes'),
    row(3, '2026-12-24T12:00:00Z', '2026-12-24T23:00:00Z', 'Fêtes'),
    row(4, '2026-12-28T23:00:00Z', '2026-12-29T23:00:00Z'),
    row(5, '2026-12-29T23:00:00Z', '2026-12-30T23:00:00Z'),
    row(6, '2027-01-05T11:00:00Z', '2027-01-05T13:00:00Z', 'Dentiste'),
  ]);
  assert.deepEqual(g.map((x) => [x.ids, x.label]), [
    [[1, 2, 3], "Du mardi 22 décembre au jeudi 24 décembre, l'après-midi, dès 13:00"],
    [[4], 'Journée du mardi 29 décembre'],
    [[5], 'Journée du mercredi 30 décembre'],
    [[6], 'Mardi 5 janvier, de 12:00 à 14:00'],
  ]);
});

test('fermer le cabinet : un jour, quelques heures, une période, et leur libellé', () => {
  // Un jour de congé : un seul champ jour, journée entière
  assert.deepEqual(closureForm.safeParse(quickClosure({ jour: '2026-12-07', reason: '' })).data, { starts: '2026-12-07 00:00', ends: '2026-12-08 00:00', reason: '' });
  // Quelques heures ce jour-là
  assert.deepEqual(closureForm.safeParse(quickClosure({ jour: '2026-12-08', start_time: '12:00', end_time: '14:00' })).data, { starts: '2026-12-08 12:00', ends: '2026-12-08 14:00', reason: '' });
  // Une période : début et fin donnés, le raccourci ne touche à rien
  assert.deepEqual(closureForm.safeParse(quickClosure({ start_day: '2026-12-24', end_day: '2026-12-31' })).data?.ends, '2027-01-01 00:00');
  assert.ok(!closureForm.safeParse(quickClosure({ jour: '2026-12-08', start_time: '14:00', end_time: '12:00' })).success);
  // Libellés à l'heure de Bruxelles (hiver : UTC+1)
  assert.equal(closureLabel(new Date('2026-12-06T23:00:00Z'), new Date('2026-12-07T23:00:00Z')), 'Journée du lundi 7 décembre');
  assert.equal(closureLabel(new Date('2026-12-23T23:00:00Z'), new Date('2026-12-31T23:00:00Z')), 'Du jeudi 24 décembre au jeudi 31 décembre');
  assert.equal(closureLabel(new Date('2026-12-08T11:00:00Z'), new Date('2026-12-08T13:00:00Z')), 'Mardi 8 décembre, de 12:00 à 14:00');
});

const err = (r: { success: boolean; error?: { issues: { message: string }[] } }) => (r.success ? null : r.error!.issues[0].message);

test('montants saisis en euros : virgule ou point, au centime, sans flottant', () => {
  assert.equal(toCents('35'), 3500);
  assert.equal(toCents(' 12,50 '), 1250);
  assert.equal(toCents('12.5'), 1250);
  assert.equal(toCents('0,29'), 29);
  assert.equal(toCents('0'), 0);
  for (const bad of ['', '-5', '1,234', '12,', ',5', '1e3', '100000', '12 €', '0x10']) assert.equal(toCents(bad), null, bad);
  assert.equal(centsInput(3500), '35');
  assert.equal(centsInput(1250), '12,50');
  assert.equal(toCents(centsInput(29)), 29);
});

test('jours voisins et lundi, changements d\'heure et fin d\'année compris', () => {
  assert.equal(addDays('2026-10-24', 1), '2026-10-25');
  assert.equal(addDays('2026-10-25', 1), '2026-10-26');
  assert.equal(addDays('2027-03-28', -1), '2027-03-27');
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(monday('2026-10-25'), '2026-10-19'); // dimanche
  assert.equal(monday('2026-10-19'), '2026-10-19');
});

test('prestation : durée exigée pour l\'ouvrir, montants convertis', () => {
  const base = { id: '7', name_fr: 'Soin', name_nl: 'Verzorging', name_en: 'Care', duration: '', price: '35', sort: '0' };
  const off = serviceForm.safeParse(base);
  assert.ok(off.success);
  assert.deepEqual(off.data, { ...base, id: 7, duration: null, buffer: 0, price: 3500, sort: 0, active: false });
  // Temps tampon : 0 à 120 minutes
  assert.equal(serviceForm.safeParse({ ...base, buffer: '15' }).data?.buffer, 15);
  assert.match(err(serviceForm.safeParse({ ...base, buffer: '121' }))!, /tampon/);
  assert.match(err(serviceForm.safeParse({ ...base, active: 'on' }))!, /durée/);
  assert.equal(serviceForm.safeParse({ ...base, duration: '45', active: 'on' }).data?.active, true);
  assert.match(err(serviceForm.safeParse({ ...base, price: '-1' }))!, /Prix/);
  assert.match(err(serviceForm.safeParse({ ...base, duration: '4' }))!, /Durée/);
  assert.match(err(serviceForm.safeParse({ ...base, name_fr: 'a\nb' }))!, /Nom français/);
  assert.match(err(serviceForm.safeParse({ ...base, id: '1 OR 1=1' }))!, /Identifiant/);
});

test('plages et fermetures : fin après début, journée entière par défaut', () => {
  assert.match(err(hoursForm.safeParse({ weekday: '1', opens: '18:00', closes: '09:00' }))!, /fermeture/);
  assert.deepEqual(hoursForm.safeParse({ weekday: '7', opens: '09:00', closes: '12:30:00' }).data, { weekday: 7, opens: '09:00', closes: '12:30' });
  assert.ok(!hoursForm.safeParse({ weekday: '8', opens: '09:00', closes: '12:00' }).success);
  assert.deepEqual(closureForm.safeParse({ start_day: '2026-12-24', end_day: '2026-12-31', reason: ' Congés ' }).data, { starts: '2026-12-24 00:00', ends: '2027-01-01 00:00', reason: 'Congés' });
  assert.deepEqual(closureForm.safeParse({ start_day: '2026-11-02', start_time: '12:00', end_day: '2026-11-02', end_time: '14:00' }).data?.ends, '2026-11-02 14:00');
  assert.match(err(closureForm.safeParse({ start_day: '2026-11-02', start_time: '14:00', end_day: '2026-11-02', end_time: '12:00' }))!, /fin/);
  assert.ok(!closureForm.safeParse({ start_day: '2026-02-30', end_day: '2026-03-01' }).success);
});

test('codes promo : format, bornes de la remise, dates, prestations ciblées', () => {
  const base = { code: ' noel-26 ', kind: 'percent', value: '20', services: [] };
  const ok = promoForm.safeParse(base);
  assert.deepEqual(ok.data, { id: null, code: 'NOEL-26', kind: 'percent', value: 20, starts_on: null, ends_on: null, max_uses: null, once_per_user: false, active: false, service_ids: null });
  assert.match(err(promoForm.safeParse({ ...base, value: '101' }))!, /Pourcentage/);
  assert.match(err(promoForm.safeParse({ ...base, value: '0' }))!, /Pourcentage/);
  assert.equal(promoForm.safeParse({ ...base, kind: 'amount', value: '7,5' }).data?.value, 750);
  assert.match(err(promoForm.safeParse({ ...base, kind: 'amount', value: '0' }))!, /Montant/);
  assert.match(err(promoForm.safeParse({ ...base, code: 'AB' }))!, /Code/);
  assert.match(err(promoForm.safeParse({ ...base, code: 'NOËL' }))!, /Code/);
  assert.match(err(promoForm.safeParse({ ...base, starts_on: '2026-12-31', ends_on: '2026-12-01' }))!, /fin/);
  assert.deepEqual(promoForm.safeParse({ ...base, services: ['3', '5', '3'], max_uses: '10', active: 'on', once_per_user: 'on' }).data?.service_ids, [3, 5]);
  assert.ok(!promoForm.safeParse({ ...base, services: ['x'] }).success);
  assert.ok(!promoForm.safeParse({ ...base, kind: 'gift' }).success);
});

test('agenda, saisie manuelle et code admin', () => {
  assert.deepEqual(agendaForm.safeParse({ action: 'cancel', id: '4', refund: 'on' }).data, { action: 'cancel', id: 4, refund: true, day: null, time: null });
  // Déplacer exige la nouvelle date et l'heure
  assert.ok(!agendaForm.safeParse({ action: 'move', id: '4', day: '2026-12-01' }).success);
  assert.deepEqual(agendaForm.safeParse({ action: 'move', id: '4', day: '2026-12-01', time: '10:30' }).data, { action: 'move', id: 4, refund: false, day: '2026-12-01', time: '10:30' });
  assert.ok(!agendaForm.safeParse({ action: 'delete', id: '4' }).success);
  const b = { service: '3', day: '2026-10-25', time: '02:30', name: ' Mme Dupont ', phone: '+32 484 11 83 95' };
  assert.deepEqual(newBookingForm.safeParse(b).data, { service: 3, day: '2026-10-25', time: '02:30', client: '', name: 'Mme Dupont', phone: '+32 484 11 83 95', force: false });
  assert.match(err(newBookingForm.safeParse({ ...b, name: '' }))!, /Choisissez une cliente/);
  assert.equal(newBookingForm.safeParse({ ...b, name: '', client: 'Léa <lea@example.com>' }).success, true);
  assert.equal(newBookingForm.safeParse({ ...b, phone: undefined }).data?.phone, '');
  assert.equal(newBookingForm.safeParse({ ...b, force: 'on' }).data?.force, true);
  assert.match(err(newBookingForm.safeParse({ ...b, phone: 'javascript:alert(1)' }))!, /Téléphone/);
  assert.match(err(newBookingForm.safeParse({ ...b, name: 'x'.repeat(101) }))!, /Nom/);
  assert.match(err(newBookingForm.safeParse({ ...b, service: '' }))!, /prestation/);
  assert.equal(totpForm.safeParse({ code: '123 456' }).data?.code, '123456');
  assert.ok(!totpForm.safeParse({ code: '12345' }).success);
  assert.ok(!totpForm.safeParse({}).success);
});

test('prestations en lot : au moins une case, en ligne ou hors ligne, durée facultative', () => {
  assert.deepEqual(bulkServiceForm.safeParse({ ids: ['3', '8'], bulk: 'on', duration: '' }).data, { ids: [3, 8], bulk: true, duration: null });
  assert.deepEqual(bulkServiceForm.safeParse({ ids: ['3'], bulk: 'off', duration: '45' }).data, { ids: [3], bulk: false, duration: 45 });
  assert.match(err(bulkServiceForm.safeParse({ ids: [], bulk: 'on', duration: '' }))!, /Cochez/);
  assert.match(err(bulkServiceForm.safeParse({ ids: ['3'], bulk: 'peut-être', duration: '' }))!, /en ligne/);
  assert.match(err(bulkServiceForm.safeParse({ ids: ['3'], bulk: 'on', duration: '4' }))!, /Durée/);
  assert.match(err(bulkServiceForm.safeParse({ ids: ['x'], bulk: 'on', duration: '' }))!, /Identifiant/);
});
