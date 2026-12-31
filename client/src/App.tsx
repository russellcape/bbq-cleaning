import { useEffect } from 'react';
import { Footer } from './components/Footer.tsx';
import { Header } from './components/Header.tsx';
import { Hero } from './components/Hero.tsx';
import { Section } from './components/Section.tsx';
import { useLanguage } from './i18n/language.tsx';
import { sections } from './sections.ts';
import { useVisitReports } from './visit.ts';

export function App() {
  const { language, text } = useLanguage();
  useVisitReports(language);

  // Links such as /#request arrive before the sections exist, so go there now.
  useEffect(() => {
    document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'instant' });
  }, []);

  return (
    <>
      <Header />
      <main id="top">
        <Hero />
        {sections.map(({ id, Content }) => (
          <Section key={id} id={id} title={text.sections[id].title}>
            <Content />
          </Section>
        ))}
      </main>
      <Footer />
    </>
  );
}
