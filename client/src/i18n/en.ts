import type { Service } from '../../../shared/services.ts';
import type { ServiceIconName } from '../components/ServiceIcon.tsx';

type Item = { icon: ServiceIconName; name: string; detail: string };

const services: Item[] = [
  {
    icon: 'grates',
    name: 'Cooking grates & warming racks',
    detail: 'Scraped and scrubbed to remove burnt-on food, grease and carbon buildup.',
  },
  {
    icon: 'burners',
    name: 'Burners',
    detail: 'Surface grease, carbon buildup and loose debris carefully brushed away.',
  },
  {
    icon: 'heatPlates',
    name: 'Heat plates',
    detail: 'Scraped and degreased to remove accumulated grease and carbon deposits.',
  },
  {
    icon: 'interior',
    name: 'Interior deep cleaning',
    detail: 'Cookbox, interior walls and lid thoroughly cleaned to remove grease, debris and flaking carbon.',
  },
  {
    icon: 'tray',
    name: 'Grease tray & drip pan',
    detail: 'Emptied, scraped and degreased to remove accumulated grease and residue.',
  },
  {
    icon: 'exterior',
    name: 'Exterior cleaning & polishing',
    detail: 'Lid, handles, panels and side shelves cleaned and polished where appropriate.',
  },
];

const otherServices: Item[] = [
  {
    icon: 'charcoal',
    name: 'Charcoal BBQs',
    detail: 'Charcoal barbecues cleaned inside and out, including egg-style (kamado) models.',
  },
  {
    icon: 'gasket',
    name: 'Charcoal BBQ gasket replacement',
    detail:
      'For egg-style (kamado) barbecues: worn gasket around the rim removed and replaced with a new one.',
  },
  {
    icon: 'kitchen',
    name: 'Outdoor kitchens',
    detail: 'Complete outdoor kitchen setups cleaned, including the built-in barbecue.',
  },
];

// What the customer should know about the time we set aside.
function lengthNote(service: Service, isDescribed: boolean, hours: string) {
  if (service === 'outdoor_kitchen') {
    return `Outdoor kitchens vary a lot, so we set aside ${hours}. Tell us what you have in the message, and we will adjust the length if needed.`;
  }
  if (service === 'bbq' && !isDescribed) {
    return `We set aside ${hours} until we know more about the job. Choosing your BBQ size and condition above can show more times.`;
  }
  return `This takes about ${hours}.`;
}

// Everything customers read on the site. French has to match this shape.
export const en = {
  description:
    'We clean your barbecue at your home, anywhere in Montreal. Send photos and book a time online.',
  mainMenu: 'Main',
  optional: '(optional)',
  requestCleaning: 'Request a cleaning',
  call: (phone: string) => `Call ${phone}`,
  open: (hours: string) => `Open ${hours}`,
  sections: {
    services: { title: 'Services', menu: 'Services' },
    'how-it-works': { title: 'How it works', menu: 'How it works' },
    sizes: { title: 'BBQ sizes', menu: 'Sizes' },
    request: { title: 'Request a cleaning', menu: 'Request' },
    contact: { title: 'Contact', menu: 'Contact' },
  },
  services: {
    intro: 'Every cleaning covers the whole barbecue, inside and out.',
    items: services,
    otherTitle: 'Other services',
    // The link to the form follows.
    chooseBefore: 'Choose one of these under “Service” in the ',
    chooseLink: 'request form',
    otherItems: otherServices,
  },
  steps: [
    { title: 'Tell us about your BBQ', detail: 'Send a written request, and add a photo if you can.' },
    { title: 'Pick a time', detail: 'Choose an open time on the calendar. We hold it for you.' },
    { title: 'Get your confirmation', detail: 'We review your request and confirm the appointment.' },
    { title: 'We come and clean it', detail: 'We do the work at your home, so there is nothing to move.' },
  ],
  sizes: {
    small: {
      name: 'Small',
      description: '1 or 2 burners',
      time: 'Estimated 2 to 3 hours',
      option: 'Small: 1 or 2 burners',
    },
    medium: {
      name: 'Medium',
      description: '3 or 4 burners',
      time: 'Estimated 3 to 4 hours',
      option: 'Medium: 3 or 4 burners',
    },
    large: {
      name: 'Large',
      description: '5 or more burners, or built-in',
      time: 'Estimated 4+ hours',
      option: 'Large: 5 or more, or built-in',
    },
    note: 'A very dirty small or medium barbecue can take longer.',
  },
  contact: { phone: 'Phone', hours: 'Hours', serviceArea: 'Service area' },
  form: {
    intro: 'Tell us about your barbecue and we will get back to you.',
    name: 'Name',
    phone: 'Phone',
    email: 'Email',
    address: 'Address',
    service: 'Service',
    bbqSize: 'BBQ size',
    condition: 'Condition',
    notSure: 'Not sure',
    normal: 'Normal use',
    veryDirty: 'Very dirty',
    message: 'Message',
    trap: 'Leave this empty',
    send: 'Send request',
    sending: 'Sending…',
    failed: 'We could not send your request. Please try again, or call us instead.',
    thanksBooking: 'Thank you, we are holding your time',
    thanksRequest: 'Thank you, we have your request',
    notConfirmed: 'This appointment is not confirmed yet. We will review your request first.',
    // The phone number follows.
    nextStep: 'We will get back to you soon. If you need to change something, call us at ',
  },
  photos: {
    label: 'Photos',
    hint: (count: number, mb: number) => `Up to ${count} photos, ${mb} MB each.`,
    add: 'Add photos',
    remove: 'Remove',
    removeNamed: (name: string) => `Remove ${name}`,
    wrongType: (name: string) => `“${name}” is not a JPEG, PNG or WebP photo.`,
    tooLarge: (name: string, mb: number) => `“${name}” is larger than ${mb} MB.`,
    tooMany: (count: number) => `You can add up to ${count} photos.`,
  },
  time: {
    title: 'Appointment time',
    loading: 'Loading open times…',
    failed: 'We could not load the open times.',
    tryAgain: 'Try again',
    pick: 'Pick a day, then when we should arrive.',
    arrivalOn: (day: string) => `Arrival on ${day}`,
    lengthNote,
    notOpen: 'The time you picked is not open for this service. Please pick another.',
    yours: 'Your time:',
    clear: 'Clear time',
  },
  calendar: {
    weekdays: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
    previous: 'Previous month',
    next: 'Next month',
    openTimes: (count: number) => `${count || 'no'} open ${count === 1 ? 'time' : 'times'}`,
    empty: 'No open times this month.',
  },
};

export type Text = typeof en;
