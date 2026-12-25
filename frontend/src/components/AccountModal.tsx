import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { X, Package, Palette, Store, LogOut, LayoutDashboard } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatDate, formatMoney } from '../lib/format';
import { getPortalPath, ROLE_META } from '../lib/permissions';

export type AccountTabMode = 'login' | 'register' | 'vendor';

export default function AccountModal({
  open,
  initialMode = 'login',
  onClose,
  onTrack
}: {
  open: boolean;
  initialMode?: AccountTabMode;
  onClose: () => void;
  onTrack?: (orderNumber: string) => void;
}) {
  const { user, demoOrders, settings, login, register, logout, toast } = useStore();
  const navigate = useNavigate();
  const [mode, setMode] = useState<AccountTabMode>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [gstin, setGstin] = useState('');
  const [address, setAddress] = useState('');
  const [stateName, setStateName] = useState('');
  const [stateCode, setStateCode] = useState('');
  const [pincode, setPincode] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) setMode(initialMode);
  }, [open, initialMode]);

  if (!open) return null;

  const myOrders = user
    ? demoOrders.filter((o) => o.userId === user.id || o.customerEmail.toLowerCase() === user.email.toLowerCase())
    : [];

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === 'register') {
        const u = await register({ name, email, password, phone, city, companyName, gstin, address, stateName, stateCode, pincode });
        toast(`Welcome to ${settings.storeName}, ${u.name}!`, 'success');
        onClose();
      } else {
        const u = await login(email, password);
        toast(`Welcome back, ${u.name}!`, 'success');
        onClose();
        const portal = getPortalPath(u);
        if (portal !== '/') navigate(portal);
      }
    } catch (err: any) {
      toast(err.message || 'Authentication failed', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4">
      <div className="absolute inset-0 bg-black/55 backdrop-blur-xs" onClick={onClose} />
      <div className="relative max-h-[90vh] w-full max-w-md overflow-y-auto rounded-3xl border border-[#e5dfd5] bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#e5dfd5] px-6 py-4">
          <h3 className="font-display text-2xl font-bold">
            {user ? 'My Account' : mode === 'vendor' ? 'Vendor Login' : mode === 'register' ? 'Create Account' : 'Customer Login'}
          </h3>
          <button onClick={onClose} className="grid h-9 w-9 place-items-center rounded-full border border-[#e5dfd5]" aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-6">
          {user ? (
            <div className="space-y-4">
              <div className="rounded-2xl border border-[#e5dfd5] bg-[#faf8f4] p-4">
                <p className="text-lg font-bold">{user.name}</p>
                <p className="text-sm text-[#7a7f84]">{user.email}</p>
                <span className="mt-2 inline-block rounded-full bg-[#f5ecdf] px-3 py-0.5 text-xs font-bold text-[#926632]">{user.role}</span>
              </div>

              {['ADMIN', 'MANAGER', 'SUPERVISOR', 'TELECALLER'].includes(user.role) && (
                <button
                  onClick={() => { onClose(); navigate('/admin'); }}
                  className="flex w-full items-center justify-center gap-2 rounded-full bg-[#141618] py-2.5 text-sm font-semibold text-white hover:bg-[#926632] cursor-pointer"
                >
                  <LayoutDashboard className="h-4 w-4" /> Open {ROLE_META[user.role].label} Console
                </button>
              )}

              {user.role === 'VENDOR' && (
                <button
                  onClick={() => { onClose(); navigate('/vendor'); }}
                  className="flex w-full items-center justify-center gap-2 rounded-full bg-[#141618] py-2.5 text-sm font-semibold text-white hover:bg-[#926632] cursor-pointer"
                >
                  <Store className="h-4 w-4" /> Open Vendor Portal
                </button>
              )}

              {user.role === 'DESIGNER' && (
                <button
                  onClick={() => { onClose(); navigate('/designer'); }}
                  className="flex w-full items-center justify-center gap-2 rounded-full bg-[#b8864b] py-2.5 text-sm font-semibold text-white hover:bg-[#926632] cursor-pointer"
                >
                  <Palette className="h-4 w-4" /> Open Website Designer Studio
                </button>
              )}

              <div>
                <h4 className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#7a7f84]">
                  <Package className="h-3.5 w-3.5" /> My Orders ({myOrders.length})
                </h4>
                {myOrders.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-[#e5dfd5] p-4 text-center text-xs text-[#7a7f84]">
                    No orders linked to this account yet.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {myOrders.map((o) => (
                      <div key={o.id} className="flex items-center justify-between rounded-xl border border-[#e5dfd5] p-3 text-xs">
                        <div>
                          <p className="font-bold">{o.orderNumber}</p>
                          <p className="text-[#7a7f84]">{formatDate(o.createdAt)} • {formatMoney(o.total, settings.currency)}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">{o.status}</span>
                          {onTrack && (
                            <button onClick={() => { onClose(); onTrack(o.orderNumber); }} className="font-semibold text-[#926632] hover:underline">Track</button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <button onClick={() => { logout(); onClose(); }} className="flex w-full items-center justify-center gap-2 rounded-full border border-[#e5dfd5] py-2.5 text-sm font-semibold hover:bg-[#f2eee7] cursor-pointer">
                <LogOut className="h-4 w-4" /> Sign Out
              </button>
            </div>
          ) : (
            <>
              <div className="mb-4 flex border-b border-[#e5dfd5]">
                <button
                  onClick={() => setMode('login')}
                  className={`flex-1 py-2 text-xs font-semibold border-b-2 cursor-pointer ${mode === 'login' ? 'border-[#b8864b] text-[#141618]' : 'border-transparent text-[#7a7f84]'}`}
                >
                  Login
                </button>
                <button
                  onClick={() => setMode('register')}
                  className={`flex-1 py-2 text-xs font-semibold border-b-2 cursor-pointer ${mode === 'register' ? 'border-[#b8864b] text-[#141618]' : 'border-transparent text-[#7a7f84]'}`}
                >
                  Sign Up
                </button>
                <button
                  onClick={() => setMode('vendor')}
                  className={`flex-1 py-2 text-xs font-semibold border-b-2 cursor-pointer ${mode === 'vendor' ? 'border-[#b8864b] text-[#141618]' : 'border-transparent text-[#7a7f84]'}`}
                >
                  Vendor Login
                </button>
              </div>

              <form onSubmit={submit} className="space-y-3">
                {mode === 'register' && (
                  <>
                    <input value={name} onChange={(e) => setName(e.target.value)} required placeholder="Full Name *" className="w-full rounded-xl border border-[#e5dfd5] bg-[#faf8f4] px-3.5 py-2.5 text-sm outline-none focus:border-[#b8864b]" />
                    <div className="grid grid-cols-2 gap-2.5">
                      <input value={phone} onChange={(e) => setPhone(e.target.value)} required placeholder="Phone *" className="w-full rounded-xl border border-[#e5dfd5] bg-[#faf8f4] px-3.5 py-2.5 text-sm outline-none focus:border-[#b8864b]" />
                      <input value={city} onChange={(e) => setCity(e.target.value)} placeholder="City" className="w-full rounded-xl border border-[#e5dfd5] bg-[#faf8f4] px-3.5 py-2.5 text-sm outline-none focus:border-[#b8864b]" />
                    </div>
                    <input value={companyName} onChange={(e) => setCompanyName(e.target.value)} placeholder="Company / Business Name (optional)" className="w-full rounded-xl border border-[#e5dfd5] bg-[#faf8f4] px-3.5 py-2.5 text-sm outline-none focus:border-[#b8864b]" />
                    <input value={gstin} onChange={(e) => setGstin(e.target.value.toUpperCase())} placeholder="GSTIN / GST No. (optional — auto-fills on invoice)" className="w-full rounded-xl border border-[#e5dfd5] bg-[#faf8f4] px-3.5 py-2.5 text-sm font-mono uppercase outline-none focus:border-[#b8864b]" />
                    <input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Billing / Delivery Address (optional)" className="w-full rounded-xl border border-[#e5dfd5] bg-[#faf8f4] px-3.5 py-2.5 text-sm outline-none focus:border-[#b8864b]" />
                    <div className="grid grid-cols-3 gap-2">
                      <input value={stateName} onChange={(e) => setStateName(e.target.value)} placeholder="State" className="rounded-xl border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2 text-xs outline-none focus:border-[#b8864b]" />
                      <input value={stateCode} onChange={(e) => setStateCode(e.target.value)} placeholder="Code (06)" className="rounded-xl border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2 text-xs font-mono outline-none focus:border-[#b8864b]" />
                      <input value={pincode} onChange={(e) => setPincode(e.target.value)} placeholder="Pincode" className="rounded-xl border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2 text-xs font-mono outline-none focus:border-[#b8864b]" />
                    </div>
                  </>
                )}
                <input value={email} onChange={(e) => setEmail(e.target.value)} required type="email" placeholder={mode === 'vendor' ? 'Vendor Email *' : 'Email Address *'} className="w-full rounded-xl border border-[#e5dfd5] bg-[#faf8f4] px-3.5 py-2.5 text-sm outline-none focus:border-[#b8864b]" />
                <input value={password} onChange={(e) => setPassword(e.target.value)} required type="password" minLength={6} placeholder="Password (min 6 chars) *" className="w-full rounded-xl border border-[#e5dfd5] bg-[#faf8f4] px-3.5 py-2.5 text-sm outline-none focus:border-[#b8864b]" />
                <button disabled={busy} type="submit" className="w-full rounded-full bg-[#141618] py-2.5 text-sm font-semibold text-white hover:bg-[#926632] disabled:opacity-50 cursor-pointer">
                  {busy ? 'Please wait...' : mode === 'register' ? 'Create Account & Browse Store' : mode === 'vendor' ? 'Sign In to Vendor Portal' : 'Sign In'}
                </button>
              </form>

              {mode === 'login' && (
                <div className="mt-4 rounded-xl border border-[#e2d1b6] bg-[#f5ecdf] p-3 text-xs">
                  <span className="font-semibold">Try Demo Customer:</span>
                  <button
                    type="button"
                    onClick={() => { setEmail('priya@example.com'); setPassword('user123'); }}
                    className="ml-2 rounded-full border border-[#b8864b] bg-white px-2.5 py-0.5 font-semibold cursor-pointer"
                  >
                    Fill Priya
                  </button>
                </div>
              )}

              {mode === 'vendor' && (
                <div className="mt-4 rounded-xl border border-[#e2d1b6] bg-[#f5ecdf] p-3 text-xs">
                  <span className="font-semibold">Try Demo Vendor:</span>
                  <button
                    type="button"
                    onClick={() => { setEmail('vendor@adityadecor.in'); setPassword('vendor123'); }}
                    className="ml-2 rounded-full border border-[#b8864b] bg-white px-2.5 py-0.5 font-semibold cursor-pointer"
                  >
                    Fill Vendor
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
