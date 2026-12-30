import { useEffect, useRef, useState, type FormEvent } from 'react';
import { sendRequest, type Booking, type FieldErrors } from '../api.ts';
import { business } from '../../../shared/business.ts';
import { SERVICES, type Service } from '../../../shared/services.ts';
import { capitalize, formatDay, formatTimeRange } from '../dates.ts';
import { useLanguage } from '../i18n/language.tsx';
import buttons from './Button.module.css';
import { Field } from './Field.tsx';
import { PhotoPicker } from './PhotoPicker.tsx';
import { TimePicker } from './TimePicker.tsx';
import styles from './RequestForm.module.css';

export function RequestForm() {
  const { language, text } = useLanguage();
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

  // The server wrote these in the previous language.
  useEffect(() => setErrors({}), [language]);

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
    const result = await sendRequest(data, language, text.form.failed);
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
          {booking ? text.form.thanksBooking : text.form.thanksRequest}
        </h3>
        {booking && (
          <p>
            <strong>
              {capitalize(formatDay(booking.startsAt.slice(0, 10), language))},{' '}
              {formatTimeRange(booking.startsAt, booking.minutes, booking.timeZone, language)}
            </strong>
            <br />
            {text.form.notConfirmed}
          </p>
        )}
        <p>
          {text.form.nextStep}
          <a href={business.phoneHref}>{business.phone}</a>.
        </p>
      </div>
    );
  }

  return (
    <form ref={form} className={styles.form} onSubmit={handleSubmit} noValidate>
      <p className={styles.intro}>{text.form.intro}</p>
      {errors.form && (
        <p ref={alert} tabIndex={-1} role="alert" className={styles.alert}>
          {errors.form}
        </p>
      )}

      <div className={styles.columns}>
        <div className={styles.details}>
          <Field name="name" label={text.form.name} error={errors.name}>
            {(props) => <input {...props} type="text" autoComplete="name" required />}
          </Field>
          <Field name="phone" label={text.form.phone} error={errors.phone}>
            {(props) => <input {...props} type="tel" autoComplete="tel" required />}
          </Field>
          <Field name="email" label={text.form.email} error={errors.email}>
            {(props) => <input {...props} type="email" autoComplete="email" required />}
          </Field>
          <Field name="address" label={text.form.address} optional={!startsAt} error={errors.address}>
            {(props) => <input {...props} type="text" autoComplete="street-address" required={Boolean(startsAt)} />}
          </Field>
          <div>
            <Field name="service" label={text.form.service} error={errors.service}>
              {(props) => (
                <select
                  {...props}
                  value={service}
                  onChange={(e) => setService(e.target.value as Service)}
                >
                  {Object.entries(SERVICES[language]).map(([value, label]) => (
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
              <Field name="bbqSize" label={text.form.bbqSize} optional error={errors.bbqSize}>
                {(props) => (
                  <select {...props} value={bbqSize} onChange={(e) => setBbqSize(e.target.value)}>
                    <option value="">{text.form.notSure}</option>
                    <option value="small">{text.sizes.small.option}</option>
                    <option value="medium">{text.sizes.medium.option}</option>
                    <option value="large">{text.sizes.large.option}</option>
                  </select>
                )}
              </Field>
              <Field name="condition" label={text.form.condition} optional error={errors.condition}>
                {(props) => (
                  <select {...props} value={condition} onChange={(e) => setCondition(e.target.value)}>
                    <option value="">{text.form.notSure}</option>
                    <option value="normal">{text.form.normal}</option>
                    <option value="very_dirty">{text.form.veryDirty}</option>
                  </select>
                )}
              </Field>
            </>
          )}
        </div>
        <div className={styles.schedule}>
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
      </div>

      <div className={styles.columns}>
        <div className={styles.message}>
          <Field name="message" label={text.form.message} optional={!needsMessage} error={errors.message}>
            {(props) => <textarea {...props} rows={5} required={needsMessage} />}
          </Field>
        </div>
        <div className={styles.photos}>
          <PhotoPicker
            error={errors.photos}
            onChange={(files) => {
              photos.current = files;
            }}
          />
        </div>
      </div>

      {/* A trap for spam programs. People and screen readers never meet it. */}
      <div className={styles.trap} aria-hidden="true">
        <label>
          {text.form.trap}
          <input type="text" name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      <div className={styles.send}>
        <button type="submit" className={buttons.primary} aria-disabled={sending}>
          {sending ? text.form.sending : text.form.send}
        </button>
      </div>
    </form>
  );
}
