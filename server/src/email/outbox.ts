import { and, asc, eq, isNull, lt, lte, sql } from 'drizzle-orm';
import type { Database } from '../db/client.ts';
import { emails } from '../db/schema.ts';
import { logError } from '../logError.ts';
import type { Message, Send } from './transport.ts';

const MINUTE = 60_000;

// Wait before each new try. After the last one, about a day later, we give up.
const RETRY_MINUTES = [1, 5, 30, 120, 360, 960];
export const MAX_ATTEMPTS = RETRY_MINUTES.length + 1;

// Longer than sending can take. If the server stops midway, the email is tried
// again after this. In rare cases that means it arrives twice, but never not at all.
const CLAIM_MINUTES = 5;

// Call inside the transaction that saves the related change, so that an email
// is sent only if the change was really saved.
export const queueEmail = (db: Pick<Database, 'insert'>, message: Message) =>
  db.insert(emails).values(message);

// Takes the next email that is due. Two servers can never take the same one.
async function claimNext(db: Database, now: Date) {
  const next = db
    .select({ id: emails.id })
    .from(emails)
    .where(
      and(
        isNull(emails.sentAt),
        lt(emails.attempts, MAX_ATTEMPTS),
        lte(emails.nextAttemptAt, now),
      ),
    )
    .orderBy(asc(emails.nextAttemptAt), asc(emails.id))
    .limit(1)
    .for('update', { skipLocked: true });
  const [email] = await db
    .update(emails)
    .set({
      attempts: sql`${emails.attempts} + 1`,
      nextAttemptAt: new Date(now.getTime() + CLAIM_MINUTES * MINUTE),
    })
    .where(eq(emails.id, sql`(${next})`))
    .returning();
  return email;
}

// Sends everything that is due and returns how many emails went out.
export async function sendDueEmails(db: Database, send: Send, now = new Date()) {
  let sent = 0;
  for (let email = await claimNext(db, now); email; email = await claimNext(db, now)) {
    try {
      await send(email);
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err);
      const wait = RETRY_MINUTES[email.attempts - 1];
      console.error(
        `Email ${email.id} failed (${wait ? `next try in ${wait} min` : 'giving up'}): ${reason}`,
      );
      await db
        .update(emails)
        .set({
          lastError: reason.slice(0, 500),
          ...(wait && { nextAttemptAt: new Date(now.getTime() + wait * MINUTE) }),
        })
        .where(eq(emails.id, email.id));
      continue;
    }
    await db
      .update(emails)
      .set({ sentAt: new Date(), lastError: null })
      .where(eq(emails.id, email.id));
    sent++;
  }
  return sent;
}

// Checks the outbox every few seconds for as long as the server runs.
export function startOutbox(db: Database, send: Send, everyMs = 5_000) {
  const check = async () => {
    try {
      await sendDueEmails(db, send);
    } catch (err) {
      logError('Could not check the outbox:', err);
    }
    setTimeout(check, everyMs).unref();
  };
  void check();
}
