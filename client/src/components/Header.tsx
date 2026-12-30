import { business } from '../../../shared/business.ts';
import { useLanguage } from '../i18n/language.tsx';
import { sections } from '../sections.ts';
import { LanguageSwitch } from './LanguageSwitch.tsx';
import styles from './Header.module.css';

export function Header() {
  const { language, text } = useLanguage();

  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        <a className={styles.name} href="#top">
          {business[language].name}
        </a>
        <nav aria-label={text.mainMenu} className={styles.menu}>
          <ul className={styles.links}>
            {sections.map(({ id }) => (
              <li key={id}>
                <a className={styles.link} href={`#${id}`}>
                  {text.sections[id].menu}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <LanguageSwitch />
      </div>
    </header>
  );
}
