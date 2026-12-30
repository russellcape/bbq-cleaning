import { useEffect } from 'react';
import { Footer } from './components/Footer.tsx';
import { Header } from './components/Header.tsx';
import { Hero } from './components/Hero.tsx';
import { Section } from './components/Section.tsx';
import { sections } from './sections.ts';

export function App() {
  // Links such as /#request arrive before the sections exist, so go there now.
  useEffect(() => {
    document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'instant' });
  }, []);

  return (
    <>
      <Header />
      <main id="top">
        <Hero />
        {sections.map(({ id, title, Content }) => (
          <Section key={id} id={id} title={title}>
            <Content />
          </Section>
        ))}
      </main>
      <Footer />
    </>
  );
}
