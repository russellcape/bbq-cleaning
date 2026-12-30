// Database errors carry the values being saved, such as a customer's name and
// address. Log what went wrong, but never those values.
export function logError(context: string, err: unknown) {
  const cause = err instanceof Error && err.cause instanceof Error ? err.cause : err;
  if (!(cause instanceof Error)) {
    console.error(context, typeof cause);
    return;
  }
  const { code, constraint } = cause as { code?: string; constraint?: string };
  const extra = [code, constraint].filter(Boolean).join(' ');
  console.error(`${context} ${extra ? `[${extra}] ` : ''}${cause.stack ?? cause.message}`);
}
