import type { ComponentType } from 'react';
import { BbqSizes } from './components/BbqSizes.tsx';
import { Contact } from './components/Contact.tsx';
import { HowItWorks } from './components/HowItWorks.tsx';
import { RequestForm } from './components/RequestForm.tsx';
import { Services } from './components/Services.tsx';
import type { Text } from './i18n/en.ts';

type PageSection = { id: keyof Text['sections']; Content: ComponentType };

// Page sections in order. The header navigation is built from this list, and
// their titles are in the i18n folder.
export const sections: PageSection[] = [
  { id: 'services', Content: Services },
  { id: 'how-it-works', Content: HowItWorks },
  { id: 'sizes', Content: BbqSizes },
  { id: 'request', Content: RequestForm },
  { id: 'contact', Content: Contact },
];
