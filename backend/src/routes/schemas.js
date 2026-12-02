export const idParams = {
  type: 'object',
  properties: { id: { type: 'string', format: 'uuid' } },
};

export const price = { type: 'number', minimum: 0, maximum: 9999999999 };

export const isoDate = { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$' };

export const FUTURE_DATE_MESSAGE = 'The sale date cannot be in the future.';

/** One day of slack: a user east of UTC can already be on "tomorrow" by the server's clock. */
export function isFutureDate(date, now = Date.now()) {
  return date > new Date(now + 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}
