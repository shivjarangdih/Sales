import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { X, Package, Palette, Store, LogOut, LayoutDashboard, Truck, MapPin } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { apiRequest } from '../lib/api';
import { formatDate, formatMoney } from '../lib/format';
import { getPortalPath, ROLE_META } from '../lib/permissions';
import { getLatestTrackingEvent, getOrderStatusMeta, isActiveOrder, isCompletedOrder } from '../lib/orderStatus';
import type { OtpChallengeInfo } from '../types';
import OtpVerifyForm from './OtpVerifyForm';

export type AccountTabMode = 'login' | 'register' | 'vendor';
export type SignedInSection = 'profile' | 'orders';

export default function AccountModal({
  open,
  initialMode = 'login',
  initialSection = 'profile',
  onClose,
  onTrack
}: {
  open: boolean;
  initialMode?: AccountTabMode;
  initialSection?: SignedInSection;
  onClose: () => void;
  onTrack?: (orderNumber: string) => void;
}) {
  const { user, demoMode, demoOrders, settings, login, verifyLoginOtp, resendLoginOtp, register, logout, toast } = useStore();
  const navigate = useNavigate();
  const [mode, setMode] = useState<AccountTabMode>(initialMode);
  const [section, setSection] = useState<SignedInSection>(initialSection);
  const [orderFilter, setOrderFilter] = useState<'all' | 'current' | 'completed' | 'cancelled'>('all');
  const [apiMyOrders, setApiMyOrders] = useState<typeof demoOrders>([]);
  const [otpChallenge, setOtpChallenge] = useState<OtpChallengeInfo | null>(null);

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
    if (open) {
      setMode(initialMode);
      setSection(initialSection);
      setOrderFilter('all');
      setOtpChallenge(null);
      if (!demoMode && user) {
        apiRequest<typeof demoOrders>('/api/orders/mine').then(setApiMyOrders).catch(() => setApiMyOrders([]));
      }
    }
  }, [open, initialMode, initialSection, demoMode, user]);

  const myOrders = useMemo(() => {
    if (!user) return [];
    const source = demoMode ? demoOrders : apiMyOrders;
    return source
      .filter((o) => o.userId === user.id || o.customerEmail.toLowerCase() === user.email.toLowerCase())
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [user, demoMode, demoOrders, apiMyOrders]);

  const currentOrders = myOrders.filter((o) => isActiveOrder(o.status));
  const completedOrders = myOrders.filter((o) => isCompletedOrder(o.status));
  const cancelledOrders = myOrders.filter((o) => o.status === 'CANCELLED');

  const visibleOrders =
    orderFilter === 'current'
      ? currentOrders
      : orderFilter === 'completed'
        ? completedOrders
        : orderFilter === 'cancelled'
          ? cancelledOrders
          : myOrders;

  if (!open) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === 'register') {
        const u = await register({ name, email, password, phone, city, companyName, gstin, address, stateName, stateCode, pincode });
        toast(`Account created for ${u.name} — pending Admin Email OTP activation.`, 'info');
        onClose();
      } else {
        const res = await login(email, password);
        if (res.otpRequired) {
          setOtpChallenge(res.challenge);
          toast(`6-digit OTP sent to ${res.challenge.email}`, 'info');
          return;
        }
        toast(`Welcome back, ${res.user.name}!`, 'success');
        onClose();
        const portal = getPortalPath(res.user);
        if (portal !== '/') navigate(portal);
      }
    } catch (err: any) {
      toast(err.message || 'Authentication failed', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async (code: string) => {
    if (!otpChallenge) return;
    setBusy(true);
    try {
      const u = await verifyLoginOtp(otpChallenge.challengeId, code);
      setOtpChallenge(null);
      toast(`Welcome back, ${u.name}!`, 'success');
      onClose();
      const portal = getPortalPath(u);
      if (portal !== '/') navigate(portal);
    } catch (err: any) {
      toast(err.message || 'Invalid OTP code', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleResendOtp = async () => {
    if (!otpChallenge) return;
    const next = await resendLoginOtp(otpChallenge.challengeId);
    setOtpChallenge(next);
    toast(`New OTP sent to ${next.email}`, 'info');
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4">
      <div className="absolute inset-0 bg-black/55 backdrop-blur-xs" onClick={onClose} />
      <div className={`relative flex max-h-[90vh] w-full flex-col overflow-hidden rounded-3xl border border-[#e5dfd5] bg-white shadow-2xl ${user && section === 'orders' ? 'max-w-2xl' : 'max-w-md'}`}>
        <div className="flex items-center justify-between border-b border-[#e5dfd5] bg-[#faf8f4] px-6 py-4">
          <h3 className="font-display text-2xl font-bold">
            {user
              ? section === 'orders' ? `My Orders (${myOrders.length})` : 'My Account'
              : mode === 'vendor' ? 'Vendor Login' : mode === 'register' ? 'Create Account' : 'Customer Login'}
          </h3>
          <button onClick={onClose} className="grid h-9 w-9 place-items-center rounded-full border border-[#e5dfd5] bg-white cursor-pointer" aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {user ? (
            <div className="space-y-4">
              {/* Logged-in tab toggle: Account Profile | My Orders */}
              <div className="flex rounded-xl border border-[#e5dfd5] bg-[#faf8f4] p-1 text-xs font-semibold">
                <button
                  onClick={() => setSection('orders')}
                  className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 cursor-pointer ${section === 'orders' ? 'bg-[#141618] text-white' : 'text-[#4e5358] hover:text-[#141618]'}`}
                >
                  <Package className="h-3.5 w-3.5" /> My Orders ({myOrders.length})
                </button>
                <button
                  onClick={() => setSection('profile')}
                  className={`flex-1 rounded-lg py-2 cursor-pointer ${section === 'profile' ? 'bg-[#141618] text-white' : 'text-[#4e5358] hover:text-[#141618]'}`}
                >
                  Profile & Role
                </button>
              </div>

              {section === 'profile' && (
                <div className="space-y-3">
                  <div className="rounded-2xl border border-[#e5dfd5] bg-[#faf8f4] p-4">
                    <p className="text-lg font-bold">{user.name}</p>
                    <p className="text-sm text-[#7a7f84]">{user.email}</p>
                    {user.phone && <p className="mt-0.5 text-xs text-[#7a7f84]">{user.phone}</p>}
                    {user.gstin && <p className="mt-1 font-mono text-xs text-[#926632]">GSTIN: {user.gstin}</p>}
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

                  <div className="grid grid-cols-3 gap-2 text-center text-xs">
                    <button onClick={() => { setSection('orders'); setOrderFilter('all'); }} className="rounded-xl border border-[#e5dfd5] bg-[#faf8f4] p-3 hover:border-[#b8864b] cursor-pointer">
                      <strong className="block text-lg text-[#141618]">{myOrders.length}</strong>
                      <span className="text-[#7a7f84]">All Orders</span>
                    </button>
                    <button onClick={() => { setSection('orders'); setOrderFilter('current'); }} className="rounded-xl border border-[#e5dfd5] bg-[#faf8f4] p-3 hover:border-[#b8864b] cursor-pointer">
                      <strong className="block text-lg text-blue-700">{currentOrders.length}</strong>
                      <span className="text-[#7a7f84]">Current</span>
                    </button>
                    <button onClick={() => { setSection('orders'); setOrderFilter('completed'); }} className="rounded-xl border border-[#e5dfd5] bg-[#faf8f4] p-3 hover:border-[#b8864b] cursor-pointer">
                      <strong className="block text-lg text-emerald-700">{completedOrders.length}</strong>
                      <span className="text-[#7a7f84]">Completed</span>
                    </button>
                  </div>

                  <button onClick={() => { logout(); onClose(); }} className="flex w-full items-center justify-center gap-2 rounded-full border border-[#e5dfd5] py-2.5 text-sm font-semibold hover:bg-[#f2eee7] cursor-pointer">
                    <LogOut className="h-4 w-4" /> Sign Out
                  </button>
                </div>
              )}

              {section === 'orders' && (
                <div className="space-y-3">
                  {/* Order Filter Tabs: All / Current / Completed / Cancelled */}
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { id: 'all', label: `All (${myOrders.length})` },
                      { id: 'current', label: `Current / Placed (${currentOrders.length})` },
                      { id: 'completed', label: `Completed (${completedOrders.length})` },
                      ...(cancelledOrders.length > 0 ? [{ id: 'cancelled', label: `Cancelled (${cancelledOrders.length})` }] : [])
                    ].map((tab) => (
                      <button
                        key={tab.id}
                        onClick={() => setOrderFilter(tab.id as any)}
                        className={`rounded-full px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                          orderFilter === tab.id ? 'bg-[#b8864b] text-white' : 'border border-[#e5dfd5] bg-[#faf8f4] text-[#4e5358] hover:border-[#b8864b]'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  {visibleOrders.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-[#e5dfd5] bg-[#faf8f4] p-6 text-center">
                      <Package className="mx-auto mb-2 h-8 w-8 text-[#b5aea2]" />
                      <p className="text-sm font-bold text-[#141618]">
                        {orderFilter === 'current'
                          ? 'No current active orders'
                          : orderFilter === 'completed'
                            ? 'No completed orders yet'
                            : 'No orders linked to this account yet'}
                      </p>
                      <p className="mt-1 text-xs text-[#7a7f84]">Orders you place online or through our store team will appear here automatically.</p>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {visibleOrders.map((o) => {
                        const meta = getOrderStatusMeta(o.status);
                        const latest = getLatestTrackingEvent(o);
                        return (
                          <div key={o.id} className="rounded-2xl border border-[#e5dfd5] bg-white p-4 text-xs space-y-2.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <p className="font-mono text-sm font-bold text-[#141618]">{o.orderNumber}</p>
                                <p className="text-[#7a7f84]">{formatDate(o.createdAt)} • {formatMoney(o.total, settings.currency)} • Payment: <strong>{o.paymentStatus}</strong></p>
                              </div>
                              <div className="flex items-center gap-2">
                                <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase ${meta.badgeCls}`}>
                                  {meta.label}
                                </span>
                                {onTrack && (
                                  <button
                                    onClick={() => { onClose(); onTrack(o.orderNumber); }}
                                    className="inline-flex items-center gap-1 rounded-full bg-[#141618] px-3 py-1 font-semibold text-white hover:bg-[#926632] cursor-pointer"
                                  >
                                    <Truck className="h-3 w-3" /> Track
                                  </button>
                                )}
                              </div>
                            </div>

                            <div className="space-y-1 border-t border-[#efeae1] pt-2 text-[#4e5358]">
                              {o.items.map((it, idx) => (
                                <div key={idx} className="flex justify-between">
                                  <span>{it.qty}× {it.name} ({it.color})</span>
                                  <span className="font-semibold">{formatMoney(it.unitPrice * it.qty, settings.currency)}</span>
                                </div>
                              ))}
                            </div>

                            {(o.courierName || o.trackingNumber || o.trackingLocation || latest) && (
                              <div className="rounded-xl border border-[#efeae1] bg-[#faf8f4] p-2.5 text-[11px] space-y-1">
                                {(o.courierName || o.trackingNumber) && (
                                  <p className="flex items-center gap-1.5 font-semibold text-[#141618]">
                                    <Truck className="h-3.5 w-3.5 text-[#926632]" />
                                    {o.courierName || 'Carrier'}
                                    {o.trackingNumber && <span className="font-mono text-[#926632]">• {o.trackingNumber}</span>}
                                    {o.estimatedDelivery && <span className="text-[#7a7f84]">• ETA {formatDate(o.estimatedDelivery)}</span>}
                                  </p>
                                )}
                                {o.trackingLocation && (
                                  <p className="flex items-center gap-1.5 text-[#4e5358]">
                                    <MapPin className="h-3.5 w-3.5 text-[#7a7f84]" /> {o.trackingLocation}
                                  </p>
                                )}
                                {latest && <p className="text-[#7a7f84]">Latest: {latest.note}</p>}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <button onClick={() => { logout(); onClose(); }} className="flex w-full items-center justify-center gap-2 rounded-full border border-[#e5dfd5] py-2 text-xs font-semibold hover:bg-[#f2eee7] cursor-pointer">
                    <LogOut className="h-3.5 w-3.5" /> Sign Out
                  </button>
                </div>
              )}
            </div>
          ) : otpChallenge ? null : (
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
          {!user && otpChallenge && (
            <OtpVerifyForm
              challenge={otpChallenge}
              busy={busy}
              onVerify={handleVerifyOtp}
              onResend={handleResendOtp}
              onCancel={() => setOtpChallenge(null)}
            />
          )}
        </div>
      </div>
    </div>
  );
}
