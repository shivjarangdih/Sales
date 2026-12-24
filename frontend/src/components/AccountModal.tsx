import { useState } from 'react';
import { Link } from 'react-router-dom';
import { X } from 'lucide-react';
import { useStore } from '../context/StoreContext';

export default function AccountModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { user, login, register, logout, toast } = useStore();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [city, setCity] = useState('');
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === 'login') {
        const u = await login(email, password);
        toast(`Welcome back, ${u.name}!`, 'success');
      } else {
        const u = await register({ name, email, password, city });
        toast(`Account created for ${u.name}!`, 'success');
      }
      onClose();
    } catch (err: any) {
      toast(err.message || 'Authentication failed', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4">
      <div className="absolute inset-0 bg-black/55 backdrop-blur-xs" onClick={onClose} />
      <div className="relative w-full max-w-md rounded-3xl border border-[#e5dfd5] bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#e5dfd5] px-6 py-4">
          <h3 className="font-display text-2xl font-bold">{user ? 'My Account' : 'Account Access'}</h3>
          <button onClick={onClose} className="grid h-9 w-9 place-items-center rounded-full border border-[#e5dfd5]"><X className="h-4 w-4" /></button>
        </div>
        <div className="p-6">
          {user ? (
            <div className="space-y-4">
              <div className="rounded-xl border border-[#e5dfd5] bg-[#faf8f4] p-4">
                <p className="text-lg font-bold">{user.name}</p>
                <p className="text-sm text-[#7a7f84]">{user.email}</p>
                <span className="mt-2 inline-block rounded-full bg-[#f5ecdf] px-3 py-0.5 text-xs font-bold text-[#926632]">{user.role}</span>
              </div>
              {(user.role === 'ADMIN' || user.role === 'VENDOR') && (
                <Link to="/admin" onClick={onClose} className="block w-full rounded-full bg-[#b8864b] py-2.5 text-center text-sm font-semibold text-white hover:bg-[#926632]">
                  Open Admin Console
                </Link>
              )}
              <button onClick={logout} className="w-full rounded-full border border-[#e5dfd5] py-2.5 text-sm font-semibold hover:bg-[#f2eee7]">Sign Out</button>
            </div>
          ) : (
            <>
              <div className="mb-4 flex border-b border-[#e5dfd5]">
                <button onClick={() => setMode('login')} className={`px-4 py-2 text-sm font-semibold border-b-2 ${mode === 'login' ? 'border-[#b8864b] text-[#141618]' : 'border-transparent text-[#7a7f84]'}`}>Sign In</button>
                <button onClick={() => setMode('register')} className={`px-4 py-2 text-sm font-semibold border-b-2 ${mode === 'register' ? 'border-[#b8864b] text-[#141618]' : 'border-transparent text-[#7a7f84]'}`}>Create Account</button>
              </div>
              <form onSubmit={submit} className="space-y-3">
                {mode === 'register' && (
                  <input value={name} onChange={(e) => setName(e.target.value)} required placeholder="Full Name" className="w-full rounded-xl border border-[#e5dfd5] bg-[#faf8f4] px-3.5 py-2.5 text-sm outline-none focus:border-[#b8864b]" />
                )}
                <input value={email} onChange={(e) => setEmail(e.target.value)} required type="email" placeholder="Email Address" className="w-full rounded-xl border border-[#e5dfd5] bg-[#faf8f4] px-3.5 py-2.5 text-sm outline-none focus:border-[#b8864b]" />
                <input value={password} onChange={(e) => setPassword(e.target.value)} required type="password" minLength={6} placeholder="Password (min 6 chars)" className="w-full rounded-xl border border-[#e5dfd5] bg-[#faf8f4] px-3.5 py-2.5 text-sm outline-none focus:border-[#b8864b]" />
                {mode === 'register' && (
                  <input value={city} onChange={(e) => setCity(e.target.value)} placeholder="City" className="w-full rounded-xl border border-[#e5dfd5] bg-[#faf8f4] px-3.5 py-2.5 text-sm outline-none focus:border-[#b8864b]" />
                )}
                <button disabled={busy} type="submit" className="w-full rounded-full bg-[#141618] py-2.5 text-sm font-semibold text-white hover:bg-[#926632] disabled:opacity-50">
                  {busy ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Account'}
                </button>
              </form>
              {mode === 'login' && (
                <div className="mt-4 rounded-xl border border-[#e2d1b6] bg-[#f5ecdf] p-3 text-xs">
                  <strong>Demo quick-fill:</strong>
                  <div className="mt-2 flex gap-1.5">
                    <button type="button" onClick={() => { setEmail('priya@example.com'); setPassword('user123'); }} className="rounded-full border border-[#b8864b] bg-white px-2.5 py-1 font-semibold">Customer</button>
                    <button type="button" onClick={() => { setEmail('vendor@Aditya Decor.in'); setPassword('vendor123'); }} className="rounded-full border border-[#b8864b] bg-white px-2.5 py-1 font-semibold">Vendor</button>
                    <button type="button" onClick={() => { setEmail('admin@Aditya Decor.in'); setPassword('admin123'); }} className="rounded-full border border-[#b8864b] bg-white px-2.5 py-1 font-semibold">Admin</button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
