import type { ComponentType } from 'react';
import { BbqSizes } from './components/BbqSizes.tsx';
import { Contact } from './components/Contact.tsx';
import { HowItWorks } from './components/HowItWorks.tsx';
import { RequestForm } from './components/RequestForm.tsx';
import { Services } from './components/Services.tsx';

type PageSection = { id: string; title: string; menuTitle?: string; Content: ComponentType };

// Page sections in order. The header navigation is built from this list.
export const sections: PageSection[] = [
  { id: 'services', title: 'Services', Content: Services },
  { id: 'how-it-works', title: 'How it works', Content: HowItWorks },
  { id: 'sizes', title: 'BBQ sizes', menuTitle: 'Sizes', Content: BbqSizes },
  { id: 'request', title: 'Request a cleaning', menuTitle: 'Request', Content: RequestForm },
  { id: 'contact', title: 'Contact', Content: Contact },
];
