import { LANGUAGES, LOCALES, type Language } from '../../../shared/language.ts';
import { useLanguage } from '../i18n/language.tsx';
import styles from './LanguageSwitch.module.css';

// Each language is named in its own words, so anyone can find theirs.
const NAMES: Record<Language, string> = { en: 'English', fr: 'Français' };

export function LanguageSwitch() {
  const { language, setLanguage } = useLanguage();

  return (
    <div role="group" aria-label="Language / Langue" className={styles.switch}>
      {LANGUAGES.map((option) => (
        <button
          key={option}
          type="button"
          lang={LOCALES[option]}
          aria-label={NAMES[option]}
          className={styles.option}
          aria-pressed={option === language}
          onClick={() => setLanguage(option)}
        >
          <span className={styles.full}>{NAMES[option]}</span>
          <span className={styles.short}>{option.toUpperCase()}</span>
        </button>
      ))}
    </div>
  );
}
