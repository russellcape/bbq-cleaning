import type { bookings, requests } from '../db/schema.ts';

// Nobody can own an address here: names ending in .example are reserved. That
// makes sample entries safe to recognise, and safe to delete.
export const SAMPLE_DOMAIN = 'sample.example';

type SampleCustomer = Pick<
  typeof requests.$inferInsert,
  'name' | 'address' | 'message' | 'service' | 'bbqSize' | 'condition'
> & {
  sentDaysAgo: number;
  handled?: true;
  photos?: string[]; // files in ./photos
  // Days from today, negative for the past, and when the arrival window starts.
  booking?: { day: number; time: string; status: (typeof bookings.$inferSelect)['status'] };
};

export const sampleCustomers: SampleCustomer[] = [
  {
    name: 'Marie Tremblay',
    address: '4521 rue Saint-Denis',
    message: 'The grates have not been cleaned since last summer. The gate is on the left side.',
    bbqSize: 'medium',
    condition: 'very_dirty',
    sentDaysAgo: 1,
    photos: ['front.jpg', 'grates.jpg'],
    booking: { day: 4, time: '08:00', status: 'pending' },
  },
  {
    name: 'Kevin Nguyen',
    address: '1180 avenue Bernard',
    message: 'Second floor balcony. Please ring twice.',
    bbqSize: 'small',
    condition: 'normal',
    sentDaysAgo: 2,
    photos: ['small.jpg'],
    booking: { day: 6, time: '14:00', status: 'pending' },
  },
  {
    name: 'Sofia Rossi',
    message: 'We have two barbecues in the same yard. Can you clean both on one visit?',
    sentDaysAgo: 3,
  },
  {
    name: 'David Cohen',
    address: '5302 chemin Queen-Mary',
    bbqSize: 'large',
    condition: 'normal',
    sentDaysAgo: 5,
    booking: { day: 3, time: '08:00', status: 'confirmed' },
  },
  {
    name: 'Amina Diallo',
    address: '2045 rue Ontario Est',
    message: 'The barbecue is in the back alley.',
    bbqSize: 'small',
    condition: 'very_dirty',
    sentDaysAgo: 6,
    booking: { day: 4, time: '14:00', status: 'confirmed' },
  },
  {
    name: 'Luc Gagnon',
    address: '760 rue de Liège',
    message: 'Built-in gas barbecue, side burner, sink and two counters.',
    service: 'outdoor_kitchen',
    sentDaysAgo: 4,
    booking: { day: 9, time: '08:00', status: 'confirmed' },
  },
  {
    name: 'Priya Patel',
    address: '3410 boulevard Décarie',
    service: 'charcoal',
    sentDaysAgo: 14,
    booking: { day: -5, time: '11:00', status: 'confirmed' },
  },
  {
    name: 'Thomas Bélanger',
    address: '88 rue Wellington',
    bbqSize: 'large',
    condition: 'very_dirty',
    sentDaysAgo: 12,
    booking: { day: -3, time: '11:00', status: 'cancelled' },
  },
  {
    name: 'Emily Clarke',
    address: '612 avenue Victoria',
    service: 'gasket',
    sentDaysAgo: 8,
    booking: { day: 3, time: '14:00', status: 'declined' },
  },
  {
    name: 'Omar Haddad',
    message: 'Do you also clean smokers?',
    sentDaysAgo: 10,
    handled: true,
  },
];
