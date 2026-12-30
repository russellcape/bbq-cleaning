import { Footer } from './components/Footer.tsx';
import { Header } from './components/Header.tsx';
import { Hero } from './components/Hero.tsx';
import { Section } from './components/Section.tsx';
import { sections } from './sections.ts';

export function App() {
  return (
    <>
      <Header />
      <main id="top">
        <Hero />
        {sections.map(({ id, title, Content }) => (
          <Section key={id} id={id} title={title}>
            {Content ? <Content /> : <p>Content coming soon.</p>}
          </Section>
        ))}
      </main>
      <Footer />
    </>
  );
}
