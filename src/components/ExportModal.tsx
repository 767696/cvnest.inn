import { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  Copy,
  Download,
  FileJson,
  IndianRupee,
  LogOut,
  Printer,
  Smartphone,
  UserCheck,
  X,
} from 'lucide-react';
import type { CVDocument } from '../types/cv';
import { cvToPlainText } from '../data/presets';
import {
  DOWNLOAD_PRICE_INR,
  UPI_ID,
  buildUpiUrl,
  clearLocalUser,
  getReceiptForCV,
  reportLoginToServer,
  reportPaymentToServer,
  saveLocalUser,
  savePaymentReceipt,
  type LocalUser,
  type PaymentReceipt,
} from '../lib/authLocal';

interface ExportModalProps {
  cv: CVDocument;
  user: LocalUser | null;
  onAuthChange: (user: LocalUser | null) => void;
  onClose: () => void;
}

export function ExportModal({ cv, user, onAuthChange, onClose }: ExportModalProps) {
  const [nameInput, setNameInput] = useState(user?.name ?? '');
  const [contactInput, setContactInput] = useState(user?.contact ?? '');
  const [loginError, setLoginError] = useState('');

  const [utrInput, setUtrInput] = useState('');
  const [paymentError, setPaymentError] = useState('');
  const [receipt, setReceipt] = useState<PaymentReceipt | null>(() =>
    user ? getReceiptForCV(cv.id, user.contact) : null,
  );
  const [step, setStep] = useState<1 | 2 | 3>(() => (user ? 2 : 1));

  const [qrDataUrl, setQrDataUrl] = useState('');
  const [upiCopied, setUpiCopied] = useState(false);
  const [textCopied, setTextCopied] = useState(false);
  const [autoTriggered, setAutoTriggered] = useState(false);

  const upiUrl = useMemo(() => buildUpiUrl(cv.title), [cv.title]);

  // Generate scannable UPI QR code whenever on payment step
  useEffect(() => {
    if (!user || step !== 2) return;
    let active = true;
    QRCode.toDataURL(upiUrl, {
      width: 220,
      margin: 2,
      color: { dark: '#0F172A', light: '#FFFFFF' },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [upiUrl, user, step]);

  const triggerPdfPrint = () => {
    onClose();
    window.setTimeout(() => {
      window.print();
    }, 150);
  };

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    const n = nameInput.trim();
    const c = contactInput.trim();
    if (n.length < 2) {
      setLoginError('Please enter your full name.');
      return;
    }
    const looksLikeEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c);
    const digits = c.replace(/\D/g, '');
    const looksLikePhone = digits.length >= 10 && digits.length <= 13;
    if (!looksLikeEmail && !looksLikePhone) {
      setLoginError('Please enter a valid email address or 10-digit mobile number.');
      return;
    }
    setLoginError('');
    const saved = saveLocalUser(n, c);
    reportLoginToServer(saved);
    onAuthChange(saved);
    const existingReceipt = getReceiptForCV(cv.id, saved.contact);
    setReceipt(existingReceipt);
    setStep(2);
  };

  const handleSignOut = () => {
    clearLocalUser();
    onAuthChange(null);
    setReceipt(null);
    setAutoTriggered(false);
    setNameInput('');
    setContactInput('');
    setUtrInput('');
    setPaymentError('');
    setStep(1);
  };

  const handleCopyUpi = async () => {
    try {
      await navigator.clipboard.writeText(UPI_ID);
      setUpiCopied(true);
      window.setTimeout(() => setUpiCopied(false), 2000);
    } catch {
      // Ignore
    }
  };

  const handleConfirmPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const cleaned = utrInput.trim().replace(/\s+/g, '');
    if (cleaned.length < 6 || !/^[a-zA-Z0-9]+$/.test(cleaned)) {
      setPaymentError('Please enter your UPI Reference / UTR number (at least 6 letters or numbers).');
      return;
    }
    setPaymentError('');
    const savedReceipt = savePaymentReceipt({
      cvId: cv.id,
      userContact: user.contact,
      utr: cleaned,
    });
    reportPaymentToServer({
      name: user.name,
      contact: user.contact,
      cvTitle: cv.title || 'CV Download',
      utr: cleaned,
    });
    setReceipt(savedReceipt);
    setAutoTriggered(true);
    setStep(3);

    // Automatically trigger CV PDF download right after confirmation
    window.setTimeout(() => {
      window.print();
    }, 350);
  };

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(cvToPlainText(cv));
      setTextCopied(true);
      window.setTimeout(() => setTextCopied(false), 2000);
    } catch {
      // Ignore
    }
  };

  const handleDownloadJson = () => {
    const slug = (cv.title || 'cvnest-resume').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const blob = new Blob([JSON.stringify(cv, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${slug}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const currentStep = !user ? 1 : step;

  return (
    <div
      className="no-print fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white border border-slate-200 rounded-xl shadow-xl p-6 max-h-[92vh] overflow-y-auto subtle-scroll"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="export-title" className="text-lg font-semibold text-slate-900">
              {currentStep === 1 && 'Login first to download'}
              {currentStep === 2 && `Pay ₹${DOWNLOAD_PRICE_INR} via UPI`}
              {currentStep === 3 && 'Ready to download'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Step {currentStep} of 3 ·{' '}
              {currentStep === 1 && 'Sign in to unlock your CV download'}
              {currentStep === 2 && `Direct UPI to ${UPI_ID}`}
              {currentStep === 3 && (autoTriggered ? 'Opening PDF download automatically' : 'Download or export anytime')}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close export dialog"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Labeled 3-step indicator bar */}
        <div className="mt-4 grid grid-cols-3 gap-2">
          {([
            { n: 1, label: 'Login' },
            { n: 2, label: 'Pay' },
            { n: 3, label: 'Download' },
          ] as const).map(({ n, label }) => {
            const active = currentStep === n;
            const completed = currentStep > n;
            const clickable =
              n === 1 || (n === 2 && Boolean(user)) || (n === 3 && Boolean(user && receipt));
            return (
              <button
                key={n}
                type="button"
                disabled={!clickable}
                onClick={() => clickable && setStep(n)}
                className="text-left group disabled:cursor-default"
              >
                <div
                  className={`h-1 rounded-full transition-colors ${
                    active || completed ? 'bg-[#1D4ED8]' : 'bg-slate-200'
                  }`}
                />
                <span
                  className={`mt-1 block text-[11px] font-medium ${
                    active
                      ? 'text-[#1D4ED8]'
                      : completed
                        ? 'text-slate-700 group-hover:text-slate-900'
                        : 'text-slate-400'
                  }`}
                >
                  {n}. {label}
                </span>
              </button>
            );
          })}
        </div>

        {/* STEP 1: LOGIN FIRST */}
        {currentStep === 1 && (
          <form onSubmit={handleLogin} className="mt-5 space-y-4">
            <div className="rounded-lg bg-blue-50/70 border border-blue-100 p-3.5 text-xs text-slate-700 leading-relaxed">
              Please login first to continue and download your CV as a print-ready A4 PDF.
            </div>

            <div>
              <label htmlFor="login-name" className="block text-xs font-medium text-slate-700 mb-1">
                Full name
              </label>
              <input
                id="login-name"
                type="text"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="Enter your name"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="login-contact" className="block text-xs font-medium text-slate-700 mb-1">
                Email or Mobile number
              </label>
              <input
                id="login-contact"
                type="text"
                value={contactInput}
                onChange={(e) => setContactInput(e.target.value)}
                placeholder="you@email.com or 9876543210"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>

            {loginError && (
              <p role="alert" className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {loginError}
              </p>
            )}

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors"
            >
              <UserCheck className="w-4 h-4" />
              Login &amp; continue
            </button>

            <p className="text-[11px] text-center text-slate-400">
              Your login stays saved locally in this browser.
            </p>
          </form>
        )}

        {/* STEP 2: DIRECT UPI PAYMENT (₹10 to arunlr108@ybl) */}
        {currentStep === 2 && user && (
          <div className="mt-5 space-y-4">
            <div className="flex items-center justify-between gap-2 text-xs text-slate-600 pb-2.5 border-b border-slate-100">
              <span className="truncate">
                Signed in as <strong className="font-medium text-slate-900">{user.name}</strong>
              </span>
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-800 shrink-0"
              >
                <LogOut className="w-3 h-3" />
                Switch
              </button>
            </div>

            {receipt && (
              <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2.5 flex items-center justify-between gap-3 text-xs text-emerald-900">
                <span className="truncate">
                  Already unlocked{receipt.utr ? ` (UTR: ${receipt.utr})` : ''}
                </span>
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="font-semibold text-emerald-800 hover:text-emerald-950 whitespace-nowrap shrink-0 underline"
                >
                  Download now
                </button>
              </div>
            )}

            {/* QR Code + UPI ID */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 flex flex-col items-center text-center gap-3">
              <div className="w-40 h-40 rounded-lg bg-white border border-slate-200 p-1.5 flex items-center justify-center">
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt={`Scan to pay ₹${DOWNLOAD_PRICE_INR} to ${UPI_ID}`}
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <span className="text-xs text-slate-400">Loading QR...</span>
                )}
              </div>

              <div className="space-y-1">
                <div className="inline-flex items-center gap-0.5 text-2xl font-semibold text-slate-900 tabular-nums">
                  <IndianRupee className="w-5 h-5" />
                  {DOWNLOAD_PRICE_INR}
                </div>
                <p className="text-xs text-slate-500">
                  Scan with PhonePe, Google Pay, Paytm, or BHIM
                </p>
              </div>

              <div className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white border border-slate-200">
                <span className="text-xs font-mono font-medium text-slate-900 truncate">
                  {UPI_ID}
                </span>
                <button
                  type="button"
                  onClick={handleCopyUpi}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#1D4ED8] hover:text-[#1E40AF] whitespace-nowrap shrink-0"
                >
                  {upiCopied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copy ID
                    </>
                  )}
                </button>
              </div>

              <a
                href={upiUrl}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-medium text-slate-900 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg transition-colors"
              >
                <Smartphone className="w-4 h-4 text-[#1D4ED8]" />
                Open UPI App (Pay ₹{DOWNLOAD_PRICE_INR})
              </a>
            </div>

            {/* Reference / UTR Number confirmation after paying */}
            <form onSubmit={handleConfirmPayment} className="space-y-3 pt-1">
              <div>
                <label htmlFor="upi-utr" className="block text-xs font-medium text-slate-700 mb-1">
                  After paying ₹{DOWNLOAD_PRICE_INR}, enter UPI Ref / UTR number
                </label>
                <input
                  id="upi-utr"
                  type="text"
                  value={utrInput}
                  onChange={(e) => {
                    setUtrInput(e.target.value);
                    if (paymentError) setPaymentError('');
                  }}
                  placeholder="e.g. 435218904321"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono text-slate-900 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none"
                />
                <p className="mt-1 text-[11px] text-slate-400">
                  Find the 12-digit UTR / Ref ID in your PhonePe, Google Pay, Paytm, or BHIM payment receipt.
                </p>
              </div>

              {paymentError && (
                <p role="alert" className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                  {paymentError}
                </p>
              )}

              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors"
              >
                <Download className="w-4 h-4" />
                I&apos;ve Paid ₹{DOWNLOAD_PRICE_INR} — Download CV
              </button>

              <p className="text-[11px] text-slate-500 leading-relaxed">
                Note: Direct personal UPI cannot auto-verify bank confirmation without a payment gateway. Entering your UTR reference records your payment claim and starts the CV download right away.
              </p>
            </form>
          </div>
        )}

        {/* STEP 3: UNLOCKED & AUTOMATICALLY DOWNLOADING */}
        {currentStep === 3 && user && receipt && (
          <div className="mt-5 space-y-4">
            <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-3.5 flex items-start gap-2.5">
              <Check className="w-4 h-4 text-emerald-700 mt-0.5 shrink-0" />
              <div className="text-xs text-emerald-900 leading-relaxed">
                <p className="font-semibold">
                  ₹{receipt.amount} payment recorded
                  {receipt.utr ? (
                    <>
                      {' '}
                      (UTR: <span className="font-mono">{receipt.utr}</span>)
                    </>
                  ) : null}
                </p>
                <p className="mt-0.5 text-emerald-800">
                  {autoTriggered
                    ? 'Your print/PDF dialog opened automatically. Click Save as PDF below anytime if needed.'
                    : 'This CV is unlocked for download. Click Save as PDF anytime.'}
                </p>
              </div>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={triggerPdfPrint}
                className="w-full flex items-center justify-between gap-3 p-3.5 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white transition-colors text-left"
              >
                <div className="flex items-center gap-3">
                  <Printer className="w-5 h-5 shrink-0" />
                  <div>
                    <div className="text-sm font-semibold">Save as PDF</div>
                    <div className="text-xs text-blue-100">Choose &ldquo;Save as PDF&rdquo; in the print window</div>
                  </div>
                </div>
                <Download className="w-4 h-4 shrink-0" />
              </button>

              <button
                type="button"
                onClick={handleCopyText}
                className="w-full flex items-center justify-between gap-3 p-3.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-900 transition-colors text-left"
              >
                <div className="flex items-center gap-3">
                  {textCopied ? <Check className="w-5 h-5 text-emerald-600 shrink-0" /> : <Copy className="w-5 h-5 text-slate-500 shrink-0" />}
                  <div>
                    <div className="text-sm font-medium">{textCopied ? 'Copied plain text' : 'Copy plain text'}</div>
                    <div className="text-xs text-slate-500">Ready to paste into job application portals</div>
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={handleDownloadJson}
                className="w-full flex items-center justify-between gap-3 p-3.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-900 transition-colors text-left"
              >
                <div className="flex items-center gap-3">
                  <FileJson className="w-5 h-5 text-slate-500 shrink-0" />
                  <div>
                    <div className="text-sm font-medium">Download JSON backup</div>
                    <div className="text-xs text-slate-500">Re-import your CV later on any device</div>
                  </div>
                </div>
              </button>
            </div>

            <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-100 text-xs text-slate-500">
              <span className="truncate">{user.name}</span>
              <div className="flex items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setStep(2);
                    setAutoTriggered(false);
                  }}
                  className="hover:text-slate-900"
                >
                  Show UPI
                </button>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="hover:text-red-600"
                >
                  Sign out
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
