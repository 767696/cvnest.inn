export const UPI_ID = 'arunlr108@ybl';
export const DOWNLOAD_PRICE_INR = 10;

export interface LocalUser {
  name: string;
  contact: string; // email or phone
  signedInAt: string;
}

export interface PaymentReceipt {
  cvId: string;
  userContact: string;
  utr?: string;
  amount: number;
  upiId: string;
  paidAt: string;
}

const USER_KEY = 'foliocv_local_user_v1';
const RECEIPTS_KEY = 'foliocv_upi_receipts_v1';

export function getLocalUser(): LocalUser | null {
  try {
    const raw = localStorage.getItem(USER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LocalUser>;
    if (!parsed?.name || !parsed?.contact) return null;
    return {
      name: String(parsed.name),
      contact: String(parsed.contact),
      signedInAt: String(parsed.signedInAt ?? new Date().toISOString()),
    };
  } catch {
    return null;
  }
}

export function saveLocalUser(name: string, contact: string): LocalUser {
  const user: LocalUser = {
    name: name.trim(),
    contact: contact.trim(),
    signedInAt: new Date().toISOString(),
  };
  try {
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  } catch {
    // Ignore storage errors gracefully
  }
  return user;
}

export function clearLocalUser(): void {
  try {
    localStorage.removeItem(USER_KEY);
  } catch {
    // Ignore
  }
}

export function getReceipts(): PaymentReceipt[] {
  try {
    const raw = localStorage.getItem(RECEIPTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as PaymentReceipt[]) : [];
  } catch {
    return [];
  }
}

export function getReceiptForCV(cvId: string, userContact: string): PaymentReceipt | null {
  const list = getReceipts();
  return (
    list.find(
      (r) => r.cvId === cvId && r.userContact.toLowerCase() === userContact.toLowerCase(),
    ) ?? null
  );
}

export function savePaymentReceipt(params: {
  cvId: string;
  userContact: string;
  utr?: string;
}): PaymentReceipt {
  const cleanedUtr = params.utr?.trim();
  const receipt: PaymentReceipt = {
    cvId: params.cvId,
    userContact: params.userContact.trim(),
    ...(cleanedUtr ? { utr: cleanedUtr } : {}),
    amount: DOWNLOAD_PRICE_INR,
    upiId: UPI_ID,
    paidAt: new Date().toISOString(),
  };
  const next = [receipt, ...getReceipts().filter((r) => !(r.cvId === receipt.cvId && r.userContact.toLowerCase() === receipt.userContact.toLowerCase()))];
  try {
    localStorage.setItem(RECEIPTS_KEY, JSON.stringify(next));
  } catch {
    // Ignore
  }
  return receipt;
}

export function buildUpiUrl(cvTitle: string): string {
  const note = `CVNest - ${cvTitle || 'CV Download'}`.slice(0, 48);
  return `upi://pay?pa=${encodeURIComponent(UPI_ID)}&pn=${encodeURIComponent('CVNest')}&am=${DOWNLOAD_PRICE_INR}&cu=INR&tn=${encodeURIComponent(note)}`;
}

export function reportLoginToServer(user: { name: string; contact: string }): void {
  fetch('/api/auth/record-login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: user.name, contact: user.contact }),
  }).catch(() => {
    // Keep client sign-in smooth even if temporarily offline
  });
}

export function reportPaymentToServer(params: {
  name: string;
  contact: string;
  cvTitle: string;
  utr: string;
}): void {
  fetch('/api/auth/record-payment', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  }).catch(() => {
    // Keep client flow smooth even if temporarily offline
  });
}
