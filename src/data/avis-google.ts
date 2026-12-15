// Avis de la fiche Google « MyBubbleBeauty » recopiés à la main, relevé du 14/12/2026 (fiche : 4,6 sur 5, 43 avis).
// Les 8 avis avec texte les plus récents, dans l'ordre de Google (« Avis les plus récents »), sans choix ni correction.
// Ignoré au relevé : un avis sans texte (5 étoiles, il y a 7 mois), il n'y a rien à recopier.
// Google n'affiche que « il y a N mois » : le mois est calculé depuis la date du relevé.
// Nom : prénom et initiale du nom. more : avis coupé, lien « Lire sur Google ».
// Pour remplacer : refaire le relevé, changer la liste et la date ci-dessus. Liste vide : seule la note Google s'affiche.
export type AvisGoogle = { author: string; rating: number; date: string; text: string; more?: boolean };

export const AVIS_GOOGLE: AvisGoogle[] = [
  { author: 'Rosa', rating: 5, date: '2026-12-07', text: "Tout est impeccable.\nAcceuil chaleureux, prise au soins, à l'écoute et donne conseille.\nAmbiance relaxant." },
  { author: 'Nasira E.', rating: 5, date: '2026-08-14', text: 'Une professionnelle qui connaît très bien son métier.\nMinutieuse, hygiénique, et sympathique 😍\nChaque soin est un pur moment de plaisir et de détente garanti!\nLes produits à utilisés à la maison sont minutieusement préparés et personnalisés en fonction de la peau.' },
  { author: 'Lilagrace H.', rating: 5, date: '2026-06-14', text: 'Une esthéticienne au top ! Très douce, attentive et professionnelle. Super service et moment toujours agréable. Merci encore !' },
  { author: 'Isso C.', rating: 5, date: '2026-06-14', text: 'Service parfait avec le sourire et la bonne humeur 🤍 …' },
  { author: 'Sandra B.', rating: 5, date: '2026-05-14', more: true, text: 'Une expérience absolument exceptionnelle du début à la fin !\nJe suis venue pour une épilation du visage et des sourcils et honnêtement… je n’ai jamais été aussi satisfaite. L’accueil est chaleureux, bienveillant et tellement professionnel qu’on se sent immédiatement en confiance. …' },
  { author: 'jams', rating: 5, date: '2026-05-14', more: true, text: "Soin a la hauteur de mes espérances. Je me suis déconnecté l'instant d'un soin. Personne très professionnelle et très a l'écoute. Je recommande a 100% et j'y retournerais sans aucun doute. …" },
  { author: 'Anne G.', rating: 5, date: '2026-05-14', text: 'Gentillesse et professionnalisme, à conseiller vivement!' },
  { author: 'Naima D.', rating: 5, date: '2026-04-14', more: true, text: 'Une esthéticienne invroyable qui connaît et maîtrise parfaitement sa passion.\nUn acceuil et une hospitalité digne d’une princesse. Dès l\'entrée, on se sent privilégiée et unique.\nLe soin hydrofacial était incroyable. Elle prend soin d\'expliquer les étapes, les produits utilisés et s\'assure que la cliente soit rassurée. J’ai adoré. …' },
];
