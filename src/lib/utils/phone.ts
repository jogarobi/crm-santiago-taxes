/** Formats a US phone number for display; returns the input unchanged otherwise. */
export function formatPhoneNumber(phoneNumber: string): string {
  const cleaned = phoneNumber.replace(/\D/g, '');

  if (cleaned.length === 10) {
    return `(${cleaned.slice(0, 3)}) ${cleaned.slice(3, 6)}-${cleaned.slice(6)}`;
  } else if (cleaned.length === 11 && cleaned[0] === '1') {
    return `+1 (${cleaned.slice(1, 4)}) ${cleaned.slice(4, 7)}-${cleaned.slice(7)}`;
  }

  return phoneNumber;
}

/** The 10 digits of a US phone number (a leading 1 is dropped), or null. */
export function phoneDigits(
  phoneNumber: string | null | undefined,
): string | null {
  if (!phoneNumber) return null;
  let digits = phoneNumber.replace(/\D/g, '');
  if (digits.length === 11 && digits[0] === '1') digits = digits.slice(1);
  return digits.length === 10 ? digits : null;
}

/** A US phone number in E.164 form (+1XXXXXXXXXX), or null. */
export function toE164(phoneNumber: string | null | undefined): string | null {
  const digits = phoneDigits(phoneNumber);
  return digits ? `+1${digits}` : null;
}
