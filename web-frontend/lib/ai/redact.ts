/**
 * Long digit runs (bank account, Aadhaar, card or phone numbers) are removed from questions before they
 * are matched, sent to the model or stored (plan EV-109, EV-113, EV-114). Shorter numbers such as
 * prices, acres or years are kept.
 */
const LONG_NUMBER = /(?<!\d)\d(?:[ -]?\d){8,18}(?!\d)/g;

export const REMOVED = '[number removed]';
export function redactNumbers(text: string): string {
  return text.replace(LONG_NUMBER, REMOVED);
}
