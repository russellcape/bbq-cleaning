import type { Service } from '../../../shared/services.ts';
import type { Text } from './en.ts';

function lengthNote(service: Service, isDescribed: boolean, hours: string) {
  if (service === 'outdoor_kitchen') {
    return `Les cuisines extérieures varient beaucoup, alors nous réservons ${hours}. Décrivez la vôtre dans le message et nous ajusterons la durée au besoin.`;
  }
  if (service === 'bbq' && !isDescribed) {
    return `Nous réservons ${hours} en attendant d’en savoir plus. Indiquer la taille et l’état de votre BBQ ci-dessus peut faire apparaître plus d’heures.`;
  }
  return `Il faut compter environ ${hours}.`;
}

// Quebec French. '\u00a0' is a space that never breaks the line: it goes before
// a colon, inside « » and between a number and its unit.
export const fr: Text = {
  description:
    'Nous nettoyons votre barbecue chez vous, partout à Montréal. Envoyez des photos et réservez une heure en ligne.',
  mainMenu: 'Principal',
  optional: '(facultatif)',
  requestCleaning: 'Demander un nettoyage',
  call: (phone) => `Appeler le ${phone}`,
  open: (hours) => `Ouvert ${hours}`,
  sections: {
    services: { title: 'Services', menu: 'Services' },
    'how-it-works': { title: 'Comment ça fonctionne', menu: 'Étapes' },
    sizes: { title: 'Tailles de BBQ', menu: 'Tailles' },
    request: { title: 'Demander un nettoyage', menu: 'Demande' },
    contact: { title: 'Nous joindre', menu: 'Contact' },
  },
  services: {
    intro: 'Chaque nettoyage couvre tout le barbecue, à l’intérieur comme à l’extérieur.',
    items: [
      {
        icon: 'grates',
        name: 'Grilles de cuisson et grilles de réchaud',
        detail: 'Grattées et frottées pour enlever les aliments brûlés, la graisse et la suie.',
      },
      {
        icon: 'burners',
        name: 'Brûleurs',
        detail: 'Graisse de surface, suie et débris délicatement enlevés à la brosse.',
      },
      {
        icon: 'heatPlates',
        name: 'Plaques de chaleur',
        detail: 'Grattées et dégraissées pour enlever la graisse et la suie accumulées.',
      },
      {
        icon: 'interior',
        name: 'Nettoyage en profondeur de l’intérieur',
        detail:
          'Cuve, parois intérieures et couvercle nettoyés à fond pour enlever la graisse, les débris et la suie qui s’écaille.',
      },
      {
        icon: 'tray',
        name: 'Plateau et bac à graisse',
        detail: 'Vidés, grattés et dégraissés pour enlever la graisse et les résidus accumulés.',
      },
      {
        icon: 'exterior',
        name: 'Nettoyage et polissage de l’extérieur',
        detail: 'Couvercle, poignées, panneaux et tablettes nettoyés, et polis lorsque la surface s’y prête.',
      },
    ],
    otherTitle: 'Autres services',
    chooseBefore: 'Choisissez l’un de ces services sous «\u00a0Service\u00a0» dans le ',
    chooseLink: 'formulaire de demande',
    otherItems: [
      {
        icon: 'charcoal',
        name: 'BBQ au charbon de bois',
        detail:
          'Barbecues au charbon de bois nettoyés à l’intérieur et à l’extérieur, y compris les modèles en forme d’œuf (kamado).',
      },
      {
        icon: 'gasket',
        name: 'Remplacement du joint d’un BBQ au charbon de bois',
        detail:
          'Pour les barbecues en forme d’œuf (kamado)\u00a0: joint usé du rebord enlevé et remplacé par un neuf.',
      },
      {
        icon: 'kitchen',
        name: 'Cuisines extérieures',
        detail: 'Cuisines extérieures complètes nettoyées, y compris le barbecue encastré.',
      },
    ],
  },
  steps: [
    {
      title: 'Parlez-nous de votre BBQ',
      detail: 'Envoyez une demande écrite et ajoutez une photo si possible.',
    },
    {
      title: 'Choisissez une heure',
      detail: 'Choisissez une heure libre dans le calendrier. Nous vous la réservons.',
    },
    {
      title: 'Recevez votre confirmation',
      detail: 'Nous examinons votre demande et confirmons le rendez-vous.',
    },
    {
      title: 'Nous venons le nettoyer',
      detail: 'Nous faisons le travail chez vous, alors vous n’avez rien à déplacer.',
    },
  ],
  sizes: {
    small: {
      name: 'Petit',
      description: '1 ou 2 brûleurs',
      time: 'Estimation\u00a0: 2 à 3\u00a0h',
      option: 'Petit\u00a0: 1 ou 2 brûleurs',
    },
    medium: {
      name: 'Moyen',
      description: '3 ou 4 brûleurs',
      time: 'Estimation\u00a0: 3 à 4\u00a0h',
      option: 'Moyen\u00a0: 3 ou 4 brûleurs',
    },
    large: {
      name: 'Grand',
      description: '5 brûleurs ou plus, ou encastré',
      time: 'Estimation\u00a0: 4\u00a0h et plus',
      option: 'Grand\u00a0: 5 ou plus, ou encastré',
    },
    note: 'Un petit ou moyen barbecue très sale peut demander plus de temps.',
  },
  contact: { phone: 'Téléphone', hours: 'Heures d’ouverture', serviceArea: 'Secteur desservi' },
  form: {
    intro: 'Parlez-nous de votre barbecue et nous vous répondrons.',
    name: 'Nom',
    phone: 'Téléphone',
    email: 'Courriel',
    address: 'Adresse',
    service: 'Service',
    bbqSize: 'Taille du BBQ',
    condition: 'État',
    notSure: 'Je ne sais pas',
    normal: 'Usage normal',
    veryDirty: 'Très sale',
    message: 'Message',
    trap: 'Laissez ce champ vide',
    send: 'Envoyer la demande',
    sending: 'Envoi en cours…',
    failed: 'Nous n’avons pas pu envoyer votre demande. Veuillez réessayer ou nous appeler.',
    thanksBooking: 'Merci, nous vous réservons cette heure',
    thanksRequest: 'Merci, nous avons reçu votre demande',
    notConfirmed:
      'Ce rendez-vous n’est pas encore confirmé. Nous allons d’abord examiner votre demande.',
    nextStep: 'Nous vous répondrons bientôt. Pour changer quelque chose, appelez-nous au ',
  },
  photos: {
    label: 'Photos',
    hint: (count, mb) => `Jusqu’à ${count} photos, ${mb}\u00a0Mo chacune.`,
    add: 'Ajouter des photos',
    remove: 'Retirer',
    removeNamed: (name) => `Retirer ${name}`,
    wrongType: (name) => `«\u00a0${name}\u00a0» n’est pas une photo JPEG, PNG ou WebP.`,
    tooLarge: (name, mb) => `«\u00a0${name}\u00a0» dépasse ${mb}\u00a0Mo.`,
    tooMany: (count) => `Vous pouvez ajouter jusqu’à ${count} photos.`,
  },
  time: {
    title: 'Heure du rendez-vous',
    loading: 'Chargement des heures libres…',
    failed: 'Nous n’avons pas pu charger les heures libres.',
    tryAgain: 'Réessayer',
    pick: 'Choisissez un jour, puis une plage d’arrivée.',
    arrivalOn: (day) => `Arrivée le ${day}`,
    lengthNote,
    notOpen: 'L’heure choisie n’est pas libre pour ce service. Veuillez en choisir une autre.',
    yours: 'Votre rendez-vous\u00a0:',
    clear: 'Effacer l’heure',
  },
  calendar: {
    weekdays: ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'],
    previous: 'Mois précédent',
    next: 'Mois suivant',
    openTimes: (count) =>
      count === 0 ? 'aucune heure libre' : `${count} ${count === 1 ? 'heure libre' : 'heures libres'}`,
    empty: 'Aucune heure libre ce mois-ci.',
  },
};
