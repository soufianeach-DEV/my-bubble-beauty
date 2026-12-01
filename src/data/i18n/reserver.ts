// Textes de la prise de rendez-vous (FR / NL / EN).
import type { Lang } from '../../lib/site';
import { euros, type PromoProblem } from '../../lib/server/pricing.ts';

type Texts = {
  locale: string;
  metaTitle: string;
  description: string;
  h1: string;
  step: (n: number) => string;
  chooseService: string;
  minutes: (n: number) => string;
  chooseDay: string;
  plusOne: string;
  change: string;
  day: string;
  showSlots: string;
  prevDay: string;
  nextDay: string;
  slotsOf: (day: string) => string;
  brussels: string;
  noSlot: string;
  soon: string;
  soonJoin: string;
  recap: string;
  service: string;
  date: string;
  time: string;
  duration: string;
  price: string;
  discount: (code: string) => string;
  final: string;
  rest: string;
  code: string;
  apply: string;
  applied: (code: string) => string;
  package: (left: number) => string;
  cgv: [before: string, link: string, after: string];
  newTab: string;
  pay: (cents: number) => string;
  confirm: string;
  payNote: string;
  cancelRule: string;
  myBookings: string;
  otherTime: string;
  /** Récapitulatif sans compte : le choix est gardé, la connexion ou l'inscription vient en dernier */
  account: { title: string; text: string; register: string; login: string };
  err: { unavailable: string; limit: (n: number) => string; payment: string; busy: string; cgv: string; invalid: string; service: string; day: (last: string) => string };
  promo: Record<PromoProblem | 'blocked', string>;
};

export const RESERVER: Record<Lang, Texts> = {
  fr: {
    locale: 'fr-BE',
    metaTitle: 'Prendre rendez-vous - My Bubble Beauty',
    description: 'Réservez votre soin en ligne chez My Bubble Beauty à Dilbeek.',
    h1: 'Prendre rendez-vous',
    step: (n) => `Étape ${n} sur 3`,
    chooseService: 'Choisissez votre prestation',
    minutes: (n) => `${n} min`,
    chooseDay: 'Choisissez un jour et une heure',
    plusOne: '+1 offert',
    change: 'Changer de prestation',
    day: 'Jour',
    showSlots: 'Voir les créneaux',
    prevDay: 'Jour précédent',
    nextDay: 'Jour suivant',
    slotsOf: (d) => `Créneaux libres le ${d}`,
    brussels: 'Heures de Bruxelles.',
    noSlot: 'Aucun créneau libre ce jour-là. Essayez un autre jour.',
    soon: 'Les réservations en ligne ouvrent bientôt. En attendant, appelez-nous au',
    soonJoin: 'Créez votre compte dès maintenant : vous serez prête à réserver en ligne dès l’ouverture. En attendant, appelez-nous ou écrivez-nous sur WhatsApp.',
    recap: 'Vérifiez votre rendez-vous',
    service: 'Prestation',
    date: 'Date',
    time: 'Heure',
    duration: 'Durée',
    price: 'Prix',
    discount: (code) => `Remise (${code})`,
    final: 'Prix après remise',
    rest: 'À régler au salon',
    code: 'Code promo ou bon cadeau (facultatif)',
    apply: 'Appliquer',
    applied: (code) => `Le code ${code} est appliqué.`,
    package: (n) => `Séance prise sur votre forfait (${n} restante${n > 1 ? 's' : ''} ensuite).`,
    cgv: ["J'accepte les ", 'conditions générales', '.'],
    newTab: '(nouvel onglet)',
    pay: (c) => `Réserver et payer l'acompte (${euros(c, 'fr')})`,
    confirm: 'Confirmer la réservation',
    payNote: "L'acompte se paie sur la page sécurisée de Stripe, par Bancontact ou par carte.",
    cancelRule: "Annulation gratuite depuis votre compte jusqu'à 24 heures avant le rendez-vous.",
    myBookings: 'Voir mes rendez-vous',
    otherTime: 'Choisir un autre créneau',
    account: { title: 'Dernière étape : votre compte', text: "Pour confirmer ce rendez-vous, créez votre compte ou connectez-vous. Votre choix est gardé : vous revenez ici juste après. Rien n'est réservé avant.", register: 'Créer mon compte', login: "J'ai déjà un compte" },
    err: {
      unavailable: "Ce créneau n'est plus libre. Choisissez-en un autre.",
      limit: (n) => `Vous avez déjà ${n} rendez-vous à venir. Vous pourrez en prendre un autre après l'un d'eux, ou appelez-nous.`,
      payment: 'Le paiement en ligne est indisponible pour le moment. Réessayez dans quelques minutes ou appelez-nous.',
      busy: 'Trop de réservations depuis cette connexion. Réessayez dans une heure ou appelez-nous.',
      cgv: 'Cochez la case pour accepter les conditions générales.',
      invalid: "Votre demande n'a pas pu être lue. Recommencez par le choix de la prestation.",
      service: "Cette prestation ne se réserve pas en ligne. Choisissez-en une dans la liste.",
      day: (last) => `Choisissez un jour entre aujourd'hui et le ${last}.`,
    },
    promo: {
      unknown: "Ce code promo n'est pas valable.",
      inactive: "Ce code promo n'est pas valable.",
      not_started: "Ce code promo n'est pas valable.",
      expired: "Ce code promo n'est pas valable.",
      service: "Ce code promo n'est pas valable.",
      exhausted: "Ce code promo n'est pas valable.",
      used: 'Vous avez déjà utilisé ce code promo.',
      blocked: 'Trop de codes essayés. Réessayez dans une heure.',
    },
  },
  nl: {
    locale: 'nl-BE',
    metaTitle: 'Afspraak maken - My Bubble Beauty',
    description: 'Boek uw behandeling online bij My Bubble Beauty in Dilbeek.',
    h1: 'Afspraak maken',
    step: (n) => `Stap ${n} van 3`,
    chooseService: 'Kies uw behandeling',
    minutes: (n) => `${n} min`,
    chooseDay: 'Kies een dag en een uur',
    plusOne: '+1 cadeau',
    change: 'Andere behandeling kiezen',
    day: 'Dag',
    showSlots: 'Toon de tijdstippen',
    prevDay: 'Vorige dag',
    nextDay: 'Volgende dag',
    slotsOf: (d) => `Vrije tijdstippen op ${d}`,
    brussels: 'Uren in Brusselse tijd.',
    noSlot: 'Geen vrij tijdstip op die dag. Probeer een andere dag.',
    soon: 'Online reserveren kan binnenkort. Bel ons intussen op',
    soonJoin: 'Maak nu al uw account aan: zo kunt u online reserveren zodra het kan. Bel ons intussen of stuur een bericht via WhatsApp.',
    recap: 'Controleer uw afspraak',
    service: 'Behandeling',
    date: 'Datum',
    time: 'Uur',
    duration: 'Duur',
    price: 'Prijs',
    discount: (code) => `Korting (${code})`,
    final: 'Prijs na korting',
    rest: 'Te betalen in het salon',
    code: 'Promotiecode of cadeaubon (optioneel)',
    apply: 'Toepassen',
    applied: (code) => `De code ${code} is toegepast.`,
    package: (n) => `Sessie van uw pakket (daarna nog ${n} over).`,
    cgv: ['Ik ga akkoord met de ', 'algemene voorwaarden', '.'],
    newTab: '(nieuw tabblad)',
    pay: (c) => `Reserveren en voorschot betalen (${euros(c, 'nl')})`,
    confirm: 'Reservering bevestigen',
    payNote: 'U betaalt het voorschot op de beveiligde pagina van Stripe, met Bancontact of met een kaart.',
    cancelRule: 'Gratis annuleren via uw account tot 24 uur voor de afspraak.',
    myBookings: 'Mijn afspraken bekijken',
    otherTime: 'Ander tijdstip kiezen',
    account: { title: 'Laatste stap: uw account', text: 'Maak een account aan of meld u aan om deze afspraak te bevestigen. Uw keuze blijft bewaard: u komt meteen hierheen terug. Er wordt niets gereserveerd vóór die stap.', register: 'Mijn account aanmaken', login: 'Ik heb al een account' },
    err: {
      unavailable: 'Dit tijdstip is niet meer vrij. Kies een ander tijdstip.',
      limit: (n) => `U hebt al ${n} geplande afspraken. U kunt een nieuwe maken na een ervan, of bel ons.`,
      payment: 'Online betalen is momenteel niet mogelijk. Probeer het over enkele minuten opnieuw of bel ons.',
      busy: 'Te veel boekingen vanaf deze verbinding. Probeer het over een uur opnieuw of bel ons.',
      cgv: 'Vink het vakje aan om akkoord te gaan met de algemene voorwaarden.',
      invalid: 'Uw aanvraag kon niet gelezen worden. Begin opnieuw bij de keuze van de behandeling.',
      service: 'Deze behandeling kan niet online geboekt worden. Kies er een uit de lijst.',
      day: (last) => `Kies een dag tussen vandaag en ${last}.`,
    },
    promo: {
      unknown: 'Deze promotiecode is niet geldig.',
      inactive: 'Deze promotiecode is niet geldig.',
      not_started: 'Deze promotiecode is niet geldig.',
      expired: 'Deze promotiecode is niet geldig.',
      service: 'Deze promotiecode is niet geldig.',
      exhausted: 'Deze promotiecode is niet geldig.',
      used: 'U hebt deze promotiecode al gebruikt.',
      blocked: 'Te veel codes geprobeerd. Probeer het over een uur opnieuw.',
    },
  },
  en: {
    locale: 'en-GB',
    metaTitle: 'Book an appointment - My Bubble Beauty',
    description: 'Book your treatment online at My Bubble Beauty in Dilbeek.',
    h1: 'Book an appointment',
    step: (n) => `Step ${n} of 3`,
    chooseService: 'Choose your treatment',
    minutes: (n) => `${n} min`,
    chooseDay: 'Choose a day and a time',
    plusOne: '+1 offered',
    change: 'Choose another treatment',
    day: 'Day',
    showSlots: 'Show times',
    prevDay: 'Previous day',
    nextDay: 'Next day',
    slotsOf: (d) => `Free times on ${d}`,
    brussels: 'Brussels time.',
    noSlot: 'No free time on that day. Try another day.',
    soon: 'Online booking opens soon. In the meantime, call us on',
    soonJoin: 'Create your account now: you will be ready to book online as soon as it opens. In the meantime, call us or message us on WhatsApp.',
    recap: 'Check your appointment',
    service: 'Treatment',
    date: 'Date',
    time: 'Time',
    duration: 'Duration',
    price: 'Price',
    discount: (code) => `Discount (${code})`,
    final: 'Price after discount',
    rest: 'To pay at the salon',
    code: 'Promo code or gift voucher (optional)',
    apply: 'Apply',
    applied: (code) => `Code ${code} applied.`,
    package: (n) => `Session taken from your package (${n} left afterwards).`,
    cgv: ['I accept the ', 'terms and conditions', '.'],
    newTab: '(new tab)',
    // « €35 » sur ce bouton seulement, comme demandé ; le reste de la page garde l'écriture des tarifs du site
    pay: (c) => `Book and pay the deposit (€${euros(c, 'en').replace(/\s€$/, '')})`,
    confirm: 'Confirm the booking',
    payNote: "You pay the deposit on Stripe's secure page, by Bancontact or card.",
    cancelRule: 'Free cancellation from your account up to 24 hours before the appointment.',
    myBookings: 'See my appointments',
    otherTime: 'Choose another time',
    account: { title: 'Last step: your account', text: 'To confirm this appointment, create your account or log in. Your choice is kept: you come straight back here. Nothing is booked before that.', register: 'Create my account', login: 'I already have an account' },
    err: {
      unavailable: 'This time is no longer free. Please choose another one.',
      limit: (n) => `You already have ${n} upcoming appointments. You can book another one after one of them, or call us.`,
      payment: 'Online payment is unavailable right now. Please try again in a few minutes or call us.',
      busy: 'Too many bookings from this connection. Please try again in an hour or call us.',
      cgv: 'Tick the box to accept the terms and conditions.',
      invalid: 'Your request could not be read. Please start again from the choice of treatment.',
      service: 'This treatment cannot be booked online. Please choose one from the list.',
      day: (last) => `Choose a day between today and ${last}.`,
    },
    promo: {
      unknown: 'This promo code is not valid.',
      inactive: 'This promo code is not valid.',
      not_started: 'This promo code is not valid.',
      expired: 'This promo code is not valid.',
      service: 'This promo code is not valid.',
      exhausted: 'This promo code is not valid.',
      used: 'You have already used this promo code.',
      blocked: 'Too many codes tried. Please try again in an hour.',
    },
  },
};
