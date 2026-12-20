import { useCallback, useEffect, useState } from 'react';
import {
  Download,
  Eye,
  EyeOff,
  Lock,
  LogOut,
  RefreshCw,
  Search,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';

interface OwnerDashboardModalProps {
  onClose: () => void;
}

interface TrackedUser {
  name: string;
  contact: string;
  loginCount: number;
  firstLoginAt: string;
  lastLoginAt: string;
}

interface TrackedPayment {
  id: string;
  name: string;
  contact: string;
  cvTitle: string;
  utr: string;
  amount: number;
  paidAt: string;
}

interface AdminStats {
  totalUniqueUsers: number;
  totalLogins: number;
  totalPaymentClaims: number;
  users: TrackedUser[];
  payments: TrackedPayment[];
}

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  const formulaSafe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${formulaSafe.replace(/"/g, '""')}"`;
}

function formatDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function OwnerDashboardModal({ onClose }: OwnerDashboardModalProps) {
  // Admin Bearer token lives strictly in React memory — never in localStorage/sessionStorage
  const [token, setToken] = useState<string | null>(null);
  const [statusLoading, setStatusLoading] = useState(true);
  const [configured, setConfigured] = useState(true);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [error, setError] = useState('');

  const [stats, setStats] = useState<AdminStats | null>(null);
  const [statsLoading, setStatsLoading] = useState(false);
  const [activeView, setActiveView] = useState<'users' | 'payments'>('users');
  const [query, setQuery] = useState('');

  useEffect(() => {
    let active = true;
    fetch('/api/admin/status')
      .then((res) => res.json() as Promise<{ configured?: boolean }>)
      .then((data) => {
        if (active) setConfigured(Boolean(data?.configured));
      })
      .catch(() => {
        if (active) setError('Could not reach the server right now.');
      })
      .finally(() => {
        if (active) setStatusLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const loadStats = useCallback(async (bearerToken: string) => {
    setStatsLoading(true);
    setError('');
    try {
      const res = await fetch('/api/admin/stats', {
        headers: { Authorization: `Bearer ${bearerToken}` },
      });
      if (res.status === 401) {
        setToken(null);
        setStats(null);
        setError('Session expired. Please sign in again.');
        return;
      }
      if (!res.ok) {
        setError('Could not load login records.');
        return;
      }
      const data = (await res.json()) as AdminStats;
      setStats(data);
    } catch {
      setError('Could not reach the server right now.');
    } finally {
      setStatsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (token) {
      void loadStats(token);
    }
  }, [token, loadStats]);

  const handleSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    const p = password.trim();
    if (p.length < 6) {
      setError('Choose an owner password with at least 6 characters.');
      return;
    }
    if (p !== confirmPassword.trim()) {
      setError('Passwords do not match.');
      return;
    }
    setAuthBusy(true);
    setError('');
    try {
      const res = await fetch('/api/admin/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: p }),
      });
      const data = (await res.json()) as { token?: string; error?: string };
      if (!res.ok || !data.token) {
        setError(data.error || 'Could not save owner password.');
        return;
      }
      setConfigured(true);
      setPassword('');
      setConfirmPassword('');
      setToken(data.token);
    } catch {
      setError('Could not reach the server right now.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const p = password.trim();
    if (!p) {
      setError('Please enter your owner password.');
      return;
    }
    setAuthBusy(true);
    setError('');
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: p }),
      });
      const data = (await res.json()) as { token?: string; error?: string };
      if (!res.ok || !data.token) {
        setError(data.error || 'Incorrect owner password.');
        return;
      }
      setPassword('');
      setToken(data.token);
    } catch {
      setError('Could not reach the server right now.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogout = async () => {
    const activeToken = token;
    setToken(null);
    setStats(null);
    setPassword('');
    setError('');
    if (activeToken) {
      fetch('/api/admin/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${activeToken}` },
      }).catch(() => {
        // Ignore
      });
    }
  };

  const handleExportCsv = () => {
    if (!stats) return;
    const rows =
      activeView === 'users'
        ? [
            ['Name', 'Email / Mobile', 'Login Count', 'First Login', 'Last Login'],
            ...stats.users.map((u) => [u.name, u.contact, u.loginCount, u.firstLoginAt, u.lastLoginAt]),
          ]
        : [
            ['Name', 'Email / Mobile', 'CV Title', 'Amount (INR)', 'UTR / Reference', 'Recorded At'],
            ...stats.payments.map((p) => [p.name, p.contact, p.cvTitle, p.amount, p.utr, p.paidAt]),
          ];
    const csv = rows.map((row) => row.map(escapeCsvCell).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = activeView === 'users' ? 'cvnest-users.csv' : 'cvnest-payments.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const q = query.trim().toLowerCase();
  const filteredUsers = (stats?.users ?? []).filter(
    (u) => !q || u.name.toLowerCase().includes(q) || u.contact.toLowerCase().includes(q),
  );
  const filteredPayments = (stats?.payments ?? []).filter(
    (p) =>
      !q ||
      p.name.toLowerCase().includes(q) ||
      p.contact.toLowerCase().includes(q) ||
      p.utr.toLowerCase().includes(q) ||
      p.cvTitle.toLowerCase().includes(q),
  );

  return (
    <div
      className="no-print fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="owner-dashboard-title"
      onClick={onClose}
    >
      <div
        className={`w-full ${token ? 'max-w-3xl' : 'max-w-sm'} bg-white border border-slate-200 rounded-xl shadow-xl p-6 max-h-[90vh] overflow-y-auto subtle-scroll`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center shrink-0">
              {token ? (
                <ShieldCheck className="w-4 h-4 text-[#1D4ED8]" />
              ) : (
                <Lock className="w-4 h-4 text-slate-600" />
              )}
            </div>
            <div>
              <h2 id="owner-dashboard-title" className="text-lg font-semibold text-slate-900">
                {token ? 'Owner Login Dashboard' : configured ? 'Owner access' : 'Set owner password'}
              </h2>
              <p className="text-xs text-slate-500">
                {token
                  ? 'Private view — only you can see how many people logged in.'
                  : configured
                    ? 'Enter your private owner password to view login stats.'
                    : 'Create your private owner password once to lock this view.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close owner dashboard"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Loading initial status */}
        {statusLoading && (
          <p className="mt-6 text-sm text-slate-500 text-center">Checking access status...</p>
        )}

        {/* First-run owner password setup */}
        {!statusLoading && !token && !configured && (
          <form onSubmit={handleSetup} className="mt-5 space-y-4">
            <div className="rounded-lg bg-blue-50/70 border border-blue-100 p-3 text-xs text-slate-700 leading-relaxed">
              This is a one-time setup. Once you choose your password, only you can view the login count and user list.
            </div>

            <div>
              <label htmlFor="owner-new-password" className="block text-xs font-medium text-slate-700 mb-1">
                Create owner password
              </label>
              <div className="relative">
                <input
                  id="owner-new-password"
                  type={showPassword ? 'text' : 'password'}
                  autoFocus
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="At least 6 characters"
                  className="w-full rounded-lg border border-slate-300 pl-3 pr-9 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="owner-confirm-password" className="block text-xs font-medium text-slate-700 mb-1">
                Confirm password
              </label>
              <input
                id="owner-confirm-password"
                type={showPassword ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  if (error) setError('');
                }}
                placeholder="Re-enter password"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>

            {error && (
              <p role="alert" className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={authBusy}
              className="w-full py-2.5 px-4 text-sm font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors disabled:opacity-60"
            >
              {authBusy ? 'Saving...' : 'Lock & open owner dashboard'}
            </button>
          </form>
        )}

        {/* Owner sign-in */}
        {!statusLoading && !token && configured && (
          <form onSubmit={handleLogin} className="mt-5 space-y-4">
            <div>
              <label htmlFor="owner-password" className="block text-xs font-medium text-slate-700 mb-1">
                Owner password
              </label>
              <div className="relative">
                <input
                  id="owner-password"
                  type={showPassword ? 'text' : 'password'}
                  autoFocus
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="Enter your owner password"
                  className="w-full rounded-lg border border-slate-300 pl-3 pr-9 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {error && (
              <p role="alert" className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={authBusy}
              className="w-full py-2.5 px-4 text-sm font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors disabled:opacity-60"
            >
              {authBusy ? 'Verifying...' : 'Unlock dashboard'}
            </button>
          </form>
        )}

        {/* Authenticated private dashboard */}
        {token && (
          <div className="mt-5 space-y-5">
            {/* Summary numbers */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <p className="text-xs font-medium text-slate-500 flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-[#1D4ED8]" />
                  People logged in
                </p>
                <p className="mt-1.5 text-2xl font-semibold text-slate-900 tabular-nums">
                  {stats?.totalUniqueUsers ?? 0}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <p className="text-xs font-medium text-slate-500">Total logins</p>
                <p className="mt-1.5 text-2xl font-semibold text-slate-900 tabular-nums">
                  {stats?.totalLogins ?? 0}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <p className="text-xs font-medium text-slate-500">Payment references</p>
                <p className="mt-1.5 text-2xl font-semibold text-slate-900 tabular-nums">
                  {stats?.totalPaymentClaims ?? 0}
                </p>
              </div>
            </div>

            {error && (
              <p role="alert" className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {error}
              </p>
            )}

            {/* View switch + search + actions */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => setActiveView('users')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                    activeView === 'users'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Users ({stats?.totalUniqueUsers ?? 0})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveView('payments')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                    activeView === 'payments'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Payment UTRs ({stats?.totalPaymentClaims ?? 0})
                </button>
              </div>

              <div className="flex items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search..."
                    className="w-40 sm:w-48 pl-8 pr-2.5 py-1.5 text-xs rounded-lg border border-slate-300 focus:border-[#1D4ED8] focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => void loadStats(token)}
                  aria-label="Refresh stats"
                  className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${statsLoading ? 'animate-spin' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-lg"
                >
                  <Download className="w-3.5 h-3.5" />
                  CSV
                </button>
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-red-700 border border-slate-200 hover:bg-red-50 rounded-lg"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Lock
                </button>
              </div>
            </div>

            {/* Table */}
            <div className="border border-slate-200 rounded-xl overflow-x-auto">
              {activeView === 'users' ? (
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                      <th className="px-3.5 py-2.5 font-medium">Name</th>
                      <th className="px-3.5 py-2.5 font-medium">Email / Mobile</th>
                      <th className="px-3.5 py-2.5 font-medium text-right">Logins</th>
                      <th className="px-3.5 py-2.5 font-medium">Last login</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredUsers.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="px-4 py-8 text-center text-slate-400">
                          {statsLoading ? 'Loading users...' : 'No logins recorded yet.'}
                        </td>
                      </tr>
                    ) : (
                      filteredUsers.map((u) => (
                        <tr key={`${u.contact}-${u.firstLoginAt}`} className="hover:bg-slate-50/60">
                          <td className="px-3.5 py-2.5 font-medium text-slate-900 whitespace-nowrap">
                            {u.name}
                          </td>
                          <td className="px-3.5 py-2.5 text-slate-600 whitespace-nowrap">{u.contact}</td>
                          <td className="px-3.5 py-2.5 text-right font-mono text-slate-700 tabular-nums">
                            {u.loginCount}
                          </td>
                          <td className="px-3.5 py-2.5 text-slate-500 whitespace-nowrap">
                            {formatDateTime(u.lastLoginAt)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              ) : (
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                      <th className="px-3.5 py-2.5 font-medium">User</th>
                      <th className="px-3.5 py-2.5 font-medium">CV</th>
                      <th className="px-3.5 py-2.5 font-medium">UTR / Ref</th>
                      <th className="px-3.5 py-2.5 font-medium">Time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredPayments.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="px-4 py-8 text-center text-slate-400">
                          {statsLoading ? 'Loading payment records...' : 'No payment references submitted yet.'}
                        </td>
                      </tr>
                    ) : (
                      filteredPayments.map((p) => (
                        <tr key={p.id} className="hover:bg-slate-50/60">
                          <td className="px-3.5 py-2.5">
                            <div className="font-medium text-slate-900">{p.name}</div>
                            <div className="text-[11px] text-slate-500">{p.contact}</div>
                          </td>
                          <td className="px-3.5 py-2.5 text-slate-600">{p.cvTitle}</td>
                          <td className="px-3.5 py-2.5 font-mono text-slate-800 whitespace-nowrap">
                            {p.utr}
                          </td>
                          <td className="px-3.5 py-2.5 text-slate-500 whitespace-nowrap">
                            {formatDateTime(p.paidAt)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
