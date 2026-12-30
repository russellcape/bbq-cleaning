import { useEffect, useRef, useState, type FormEvent } from 'react';
import { sendRequest, type Booking, type FieldErrors } from '../api.ts';
import { business } from '../../../shared/business.ts';
import { SERVICES, type Service } from '../../../shared/services.ts';
import { formatDay, formatTimeRange } from '../dates.ts';
import buttons from './Button.module.css';
import { Field } from './Field.tsx';
import { PhotoPicker } from './PhotoPicker.tsx';
import { TimePicker } from './TimePicker.tsx';
import styles from './RequestForm.module.css';

export function RequestForm() {
  const [errors, setErrors] = useState<FieldErrors>({});
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [service, setService] = useState<Service>('bbq');
  const [bbqSize, setBbqSize] = useState('');
  const [condition, setCondition] = useState('');
  const [startsAt, setStartsAt] = useState<string | null>(null);
  const [booking, setBooking] = useState<Booking | null>(null);
  const [conflicts, setConflicts] = useState(0);
  // For jobs that vary, the message has to say what there is to do.
  const needsMessage =
    !startsAt ||
    service === 'outdoor_kitchen' ||
    (service === 'bbq' && (!bbqSize || !condition));
  const photos = useRef<File[]>([]);
  const form = useRef<HTMLFormElement>(null);
  const alert = useRef<HTMLParagraphElement>(null);
  const thanks = useRef<HTMLHeadingElement>(null);

  // Take the customer to the first problem, or to the general message.
  useEffect(() => {
    const field = form.current?.querySelector<HTMLElement>(
      '[aria-invalid="true"], [data-form-error]',
    );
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
    if (startsAt) data.append('startsAt', startsAt);
    setSending(true);
    const result = await sendRequest(data);
    setSending(false);
    if (result.errors) {
      setErrors(result.errors);
      if (result.errors.startsAt) {
        setStartsAt(null);
        setConflicts((count) => count + 1);
      }
    } else {
      setBooking(result.booking);
      setSent(true);
    }
  }

  function chooseTime(start: string | null) {
    setStartsAt(start);
    if (start && errors.startsAt) setErrors({});
  }

  if (sent) {
    return (
      <div className={styles.thanks}>
        <h3 ref={thanks} tabIndex={-1} className={styles.thanksTitle}>
          {booking ? 'Thank you, we are holding your time' : 'Thank you, we have your request'}
        </h3>
        {booking && (
          <p>
            <strong>
              {formatDay(booking.startsAt.slice(0, 10))},{' '}
              {formatTimeRange(booking.startsAt, booking.minutes, booking.timeZone)}
            </strong>
            <br />
            This appointment is not confirmed yet. We will review your request first.
          </p>
        )}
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
      <Field name="address" label="Address" optional={!startsAt} error={errors.address}>
        {(props) => <input {...props} type="text" autoComplete="street-address" required={Boolean(startsAt)} />}
      </Field>
      <div className={styles.wide}>
        <Field name="service" label="Service" error={errors.service}>
          {(props) => (
            <select
              {...props}
              value={service}
              onChange={(e) => setService(e.target.value as Service)}
            >
              {Object.entries(SERVICES).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          )}
        </Field>
      </div>
      {service === 'bbq' && (
        <>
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
        </>
      )}
      <div className={styles.wide}>
        <TimePicker
          service={service}
          bbqSize={bbqSize}
          condition={condition}
          value={startsAt}
          onChange={chooseTime}
          error={errors.startsAt}
          refresh={conflicts}
        />
      </div>
      <div className={styles.wide}>
        <Field name="message" label="Message" optional={!needsMessage} error={errors.message}>
          {(props) => <textarea {...props} rows={5} required={needsMessage} />}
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

      {/* A trap for spam programs. People and screen readers never meet it. */}
      <div className={styles.trap} aria-hidden="true">
        <label>
          Leave this empty
          <input type="text" name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      <div className={styles.wide}>
        <button type="submit" className={buttons.primary} aria-disabled={sending}>
          {sending ? 'Sending…' : 'Send request'}
        </button>
      </div>
    </form>
  );
}
