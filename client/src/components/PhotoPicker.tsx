import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import styles from './PhotoPicker.module.css';

const MAX_PHOTOS = 5;
const MAX_PHOTO_MB = 10;
const TYPES = ['image/jpeg', 'image/png', 'image/webp'];

type Photo = { file: File; preview: string };

type Props = { error: string | undefined; onChange: (files: File[]) => void };

export function PhotoPicker({ error, onChange }: Props) {
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [problem, setProblem] = useState<string>();
  const input = useRef<HTMLInputElement>(null);
  const latest = useRef(photos);

  useEffect(() => {
    latest.current = photos;
  }, [photos]);

  // Free the previews' memory when the form goes away.
  useEffect(() => () => latest.current.forEach((p) => URL.revokeObjectURL(p.preview)), []);

  function update(next: Photo[], message?: string) {
    setPhotos(next);
    setProblem(message);
    onChange(next.map((p) => p.file));
  }

  function add(event: ChangeEvent<HTMLInputElement>) {
    const chosen = [...(event.target.files ?? [])];
    // Lets the customer pick the same file again after removing it.
    event.target.value = '';

    let message: string | undefined;
    const accepted = chosen.filter((file) => {
      if (!TYPES.includes(file.type)) {
        message = `“${file.name}” is not a JPEG, PNG or WebP photo.`;
        return false;
      }
      if (file.size > MAX_PHOTO_MB * 1024 * 1024) {
        message = `“${file.name}” is larger than ${MAX_PHOTO_MB} MB.`;
        return false;
      }
      return true;
    });
    const room = MAX_PHOTOS - photos.length;
    if (accepted.length > room) message = `You can add up to ${MAX_PHOTOS} photos.`;

    const added = accepted
      .slice(0, room)
      .map((file) => ({ file, preview: URL.createObjectURL(file) }));
    update([...photos, ...added], message);
  }

  function remove(photo: Photo) {
    URL.revokeObjectURL(photo.preview);
    update(photos.filter((p) => p !== photo));
    input.current?.focus();
  }

  const shown = problem ?? error;

  return (
    <div>
      <span className={styles.label}>
        Photos <span className={styles.optional}>(optional)</span>
      </span>
      <p id="photos-hint" className={styles.hint}>
        Up to {MAX_PHOTOS} photos, {MAX_PHOTO_MB} MB each.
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
                aria-label={`Remove ${photo.file.name}`}
              >
                Remove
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
        Add photos
      </label>
      {shown && (
        <p id="photos-error" role="alert" className={styles.error}>
          {shown}
        </p>
      )}
    </div>
  );
}
