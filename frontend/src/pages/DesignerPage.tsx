import { useState } from 'react';
import { Link } from 'react-router-dom';
import { LogOut, Palette, ExternalLink } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { hasPerm } from '../lib/permissions';
import type { OtpChallengeInfo } from '../types';
import PageDesignerEditor from '../components/PageDesignerEditor';
import OtpVerifyForm from '../components/OtpVerifyForm';
import PendingActivationBanner from '../components/PendingActivationBanner';

export default function DesignerPage() {
  const { user, settings, pageContent, rolePermissions, login, verifyLoginOtp, resendLoginOtp, logout, toast } = useStore();
  const [email, setEmail] = useState('designer@adityadecor.in');
  const [password, setPassword] = useState('designer123');
  const [busy, setBusy] = useState(false);
  const [otpChallenge, setOtpChallenge] = useState<OtpChallengeInfo | null>(null);

  const allowed = user && (user.role === 'DESIGNER' || user.role === 'ADMIN' || hasPerm(user, rolePermissions, 'designer.edit'));
  const pendingActivation = Boolean(user && user.accountActivated === false);

  const completeDesignerEntry = (u: NonNullable<typeof user>) => {
    if (u.role !== 'DESIGNER' && u.role !== 'ADMIN' && !hasPerm(u, rolePermissions, 'designer.edit')) {
      logout();
      toast('Website Designer or Admin access required.', 'error');
      return;
    }
    setOtpChallenge(null);
    toast(`Welcome, ${u.name}!`, 'success');
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await login(email, password);
      if (res.otpRequired) {
        setOtpChallenge(res.challenge);
        toast(`6-digit OTP sent to ${res.challenge.email}`, 'info');
        return;
      }
      completeDesignerEntry(res.user);
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async (code: string) => {
    if (!otpChallenge) return;
    setBusy(true);
    try {
      const u = await verifyLoginOtp(otpChallenge.challengeId, code);
      completeDesignerEntry(u);
    } catch (err: any) {
      toast(err.message, 'error');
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

  if (!allowed) {
    return (
      <div className="grid min-h-screen place-items-center bg-[#141618] p-6">
        <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-2xl">
          <div className="mb-4 flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#b8864b] text-white"><Palette className="h-5 w-5" /></div>
            <div>
              <p className="font-bold leading-tight">{settings.storeName}</p>
              <p className="text-[11px] uppercase tracking-widest text-[#7a7f84]">Website Designer Portal</p>
            </div>
          </div>
          <h1 className="font-display text-3xl font-bold">{otpChallenge ? 'Verify Email OTP' : 'Page Editor Login'}</h1>
          {otpChallenge ? (
            <div className="mt-5">
              <OtpVerifyForm
                challenge={otpChallenge}
                busy={busy}
                onVerify={handleVerifyOtp}
                onResend={handleResendOtp}
                onCancel={() => setOtpChallenge(null)}
              />
            </div>
          ) : (
            <>
              <p className="mt-1 text-sm text-[#7a7f84]">Edit page texts, hero banners, category photos, navigation menus, and site colors.</p>
              <form onSubmit={handleLogin} className="mt-5 space-y-3">
                <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Designer Email" className="w-full rounded-xl border border-[#e5dfd5] bg-[#faf8f4] px-3.5 py-2.5 text-sm outline-none focus:border-[#b8864b]" />
                <input required type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" className="w-full rounded-xl border border-[#e5dfd5] bg-[#faf8f4] px-3.5 py-2.5 text-sm outline-none focus:border-[#b8864b]" />
                <button disabled={busy} type="submit" className="w-full rounded-xl bg-[#b8864b] py-2.5 text-sm font-semibold text-white hover:bg-[#926632] cursor-pointer">
                  {busy ? 'Signing in...' : 'Open Designer Studio'}
                </button>
              </form>
              <div className="mt-4 rounded-xl border border-[#e2d1b6] bg-[#f5ecdf] p-3 text-xs">
                <strong>Demo Website Designer:</strong>
                <div className="mt-1.5 flex items-center justify-between">
                  <code>designer@adityadecor.in / designer123</code>
                  <Link to="/" className="font-semibold text-[#926632] hover:underline">← Storefront</Link>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f4f2ee]">
      {pendingActivation && <PendingActivationBanner user={user} onSignOut={logout} />}
      <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 border-b border-[#e5dfd5] bg-[#111315] px-6 py-3 text-white">
        <div className="flex items-center gap-3">
          {pageContent.brandLogoUrl ? (
            <img src={pageContent.brandLogoUrl} alt={settings.storeName} className="h-9 w-9 rounded-lg border border-white/20 bg-white object-contain p-0.5" />
          ) : (
            <div className="grid h-9 w-9 place-items-center rounded-lg bg-[#b8864b]"><Palette className="h-4 w-4" /></div>
          )}
          <div>
            <strong className="block text-sm">{settings.storeName} — Website Designer</strong>
            <span className="text-[11px] text-[#e4c192]">Signed in as {user.name} ({user.role})</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {(user.role === 'ADMIN' || hasPerm(user, rolePermissions, 'orders.view') || hasPerm(user, rolePermissions, 'products.view') || hasPerm(user, rolePermissions, 'contacts.manage')) && (
            <Link to="/admin" className="rounded-lg border border-white/20 px-3 py-1.5 text-xs font-semibold hover:bg-white/10">Operations Console</Link>
          )}
          <Link to="/" className="inline-flex items-center gap-1 rounded-lg border border-white/20 px-3 py-1.5 text-xs font-semibold hover:bg-white/10">
            <ExternalLink className="h-3.5 w-3.5" /> Storefront
          </Link>
          <button onClick={logout} className="inline-flex items-center gap-1 rounded-lg bg-red-900/40 px-3 py-1.5 text-xs font-semibold text-red-100 hover:bg-red-900/70 cursor-pointer">
            <LogOut className="h-3.5 w-3.5" /> Sign Out
          </button>
        </div>
      </header>
      <main className={`mx-auto max-w-7xl p-6 transition ${pendingActivation ? 'opacity-45 grayscale-[35%] pointer-events-none select-none' : ''}`}>
        <PageDesignerEditor />
      </main>
    </div>
  );
}
