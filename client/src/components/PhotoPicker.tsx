import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import type { Text } from '../i18n/en.ts';
import { useLanguage } from '../i18n/language.tsx';
import styles from './PhotoPicker.module.css';

const MAX_PHOTOS = 5;
const MAX_PHOTO_MB = 10;
const TYPES = ['image/jpeg', 'image/png', 'image/webp'];

type Photo = { file: File; preview: string };

// Kept as a function, so it follows a change of language.
type Problem = { describe: (text: Text['photos']) => string };

type Props = { error: string | undefined; onChange: (files: File[]) => void };

export function PhotoPicker({ error, onChange }: Props) {
  const { optional, photos: text } = useLanguage().text;
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [problem, setProblem] = useState<Problem>();
  const input = useRef<HTMLInputElement>(null);
  const latest = useRef(photos);

  useEffect(() => {
    latest.current = photos;
  }, [photos]);

  // Free the previews' memory when the form goes away.
  useEffect(() => () => latest.current.forEach((p) => URL.revokeObjectURL(p.preview)), []);

  function update(next: Photo[], problem?: Problem) {
    setPhotos(next);
    setProblem(problem);
    onChange(next.map((p) => p.file));
  }

  function add(event: ChangeEvent<HTMLInputElement>) {
    const chosen = [...(event.target.files ?? [])];
    // Lets the customer pick the same file again after removing it.
    event.target.value = '';

    let problem: Problem | undefined;
    const accepted = chosen.filter((file) => {
      if (!TYPES.includes(file.type)) {
        problem = { describe: (text) => text.wrongType(file.name) };
        return false;
      }
      if (file.size > MAX_PHOTO_MB * 1024 * 1024) {
        problem = { describe: (text) => text.tooLarge(file.name, MAX_PHOTO_MB) };
        return false;
      }
      return true;
    });
    const room = MAX_PHOTOS - photos.length;
    if (accepted.length > room) problem = { describe: (text) => text.tooMany(MAX_PHOTOS) };

    const added = accepted
      .slice(0, room)
      .map((file) => ({ file, preview: URL.createObjectURL(file) }));
    update([...photos, ...added], problem);
  }

  function remove(photo: Photo) {
    URL.revokeObjectURL(photo.preview);
    update(photos.filter((p) => p !== photo));
    input.current?.focus();
  }

  const shown = problem?.describe(text) ?? error;

  return (
    <div>
      <span className={styles.label}>
        {text.label} <span className={styles.optional}>{optional}</span>
      </span>
      <p id="photos-hint" className={styles.hint}>
        {text.hint(MAX_PHOTOS, MAX_PHOTO_MB)}
      </p>

      {photos.length > 0 && (
        <ul className={styles.previews}>
          {photos.map((photo) => (
            <li key={photo.preview} className={styles.preview}>
              <img className={styles.image} src={photo.preview} alt={photo.file.name} />
              <button
                type="button"
                className={styles.remove}
                onClick={() => remove(photo)}
                aria-label={text.removeNamed(photo.file.name)}
              >
                {text.remove}
              </button>
            </li>
          ))}
        </ul>
      )}

      <label className={styles.add}>
        <input
          ref={input}
          className={styles.input}
          type="file"
          accept={TYPES.join(',')}
          multiple
          onChange={add}
          aria-invalid={Boolean(shown)}
          aria-describedby={shown ? 'photos-hint photos-error' : 'photos-hint'}
        />
        {text.add}
      </label>
      {shown && (
        <p id="photos-error" role="alert" className={styles.error}>
          {shown}
        </p>
      )}
    </div>
  );
}
