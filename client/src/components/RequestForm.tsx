import { useEffect, useRef, useState, type FormEvent } from 'react';
import { sendRequest, type FieldErrors } from '../api.ts';
import { business } from '../business.ts';
import { Field } from './Field.tsx';
import { PhotoPicker } from './PhotoPicker.tsx';
import { TimePicker } from './TimePicker.tsx';
import styles from './RequestForm.module.css';

export function RequestForm() {
  const [errors, setErrors] = useState<FieldErrors>({});
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [bbqSize, setBbqSize] = useState('');
  const [condition, setCondition] = useState('');
  const [startsAt, setStartsAt] = useState<string | null>(null);
  const photos = useRef<File[]>([]);
  const form = useRef<HTMLFormElement>(null);
  const alert = useRef<HTMLParagraphElement>(null);
  const thanks = useRef<HTMLHeadingElement>(null);

  // Take the customer to the first problem, or to the general message.
  useEffect(() => {
    const field = form.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
    (field ?? alert.current)?.focus();
  }, [errors]);

  useEffect(() => {
    if (sent) thanks.current?.focus();
  }, [sent]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) return;
    const data = new FormData(event.currentTarget);
    for (const photo of photos.current) data.append('photos', photo);
    setSending(true);
    const problems = await sendRequest(data);
    setSending(false);
    if (problems) setErrors(problems);
    else setSent(true);
  }

  if (sent) {
    return (
      <div className={styles.thanks}>
        <h3 ref={thanks} tabIndex={-1} className={styles.thanksTitle}>
          Thank you, we have your request
        </h3>
        <p>
          We will get back to you soon. If you need to change something, call us at{' '}
          <a href={business.phoneHref}>{business.phone}</a>.
        </p>
      </div>
    );
  }

  return (
    <form ref={form} className={styles.form} onSubmit={handleSubmit} noValidate>
      <p className={styles.wide}>
        Tell us about your barbecue and we will get back to you.
      </p>
      {errors.form && (
        <p ref={alert} tabIndex={-1} role="alert" className={`${styles.wide} ${styles.alert}`}>
          {errors.form}
        </p>
      )}

      <Field name="name" label="Name" error={errors.name}>
        {(props) => <input {...props} type="text" autoComplete="name" required />}
      </Field>
      <Field name="phone" label="Phone" error={errors.phone}>
        {(props) => <input {...props} type="tel" autoComplete="tel" required />}
      </Field>
      <Field name="email" label="Email" error={errors.email}>
        {(props) => <input {...props} type="email" autoComplete="email" required />}
      </Field>
      <Field name="address" label="Address" optional error={errors.address}>
        {(props) => <input {...props} type="text" autoComplete="street-address" />}
      </Field>
      <Field name="bbqSize" label="BBQ size" optional error={errors.bbqSize}>
        {(props) => (
          <select {...props} value={bbqSize} onChange={(e) => setBbqSize(e.target.value)}>
            <option value="">Not sure</option>
            <option value="small">Small: 1 or 2 burners</option>
            <option value="medium">Medium: 3 or 4 burners</option>
            <option value="large">Large: 5 or more, or built-in</option>
          </select>
        )}
      </Field>
      <Field name="condition" label="Condition" optional error={errors.condition}>
        {(props) => (
          <select {...props} value={condition} onChange={(e) => setCondition(e.target.value)}>
            <option value="">Not sure</option>
            <option value="normal">Normal use</option>
            <option value="very_dirty">Very dirty</option>
          </select>
        )}
      </Field>
      <div className={styles.wide}>
        <TimePicker
          bbqSize={bbqSize}
          condition={condition}
          value={startsAt}
          onChange={setStartsAt}
        />
      </div>
      <div className={styles.wide}>
        <Field name="message" label="Message" error={errors.message}>
          {(props) => <textarea {...props} rows={5} required />}
        </Field>
      </div>

      <div className={styles.wide}>
        <PhotoPicker
          error={errors.photos}
          onChange={(files) => {
            photos.current = files;
          }}
        />
      </div>

      <div className={styles.wide}>
        <button type="submit" className={styles.submit} aria-disabled={sending}>
          {sending ? 'Sending…' : 'Send request'}
        </button>
      </div>
    </form>
  );
}
