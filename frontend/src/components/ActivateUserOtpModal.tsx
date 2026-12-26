import { useState } from 'react';
import { X, ShieldCheck, Mail, Send, CheckCircle2 } from 'lucide-react';
import type { OtpChallengeInfo, User } from '../types';

interface Props {
  target: User;
  onClose: () => void;
  onSendOtp: (userId: string) => Promise<OtpChallengeInfo>;
  onVerifyOtp: (userId: string, challengeId: string, code: string) => Promise<User>;
}

export default function ActivateUserOtpModal({ target, onClose, onSendOtp, onVerifyOtp }: Props) {
  const [challenge, setChallenge] = useState<OtpChallengeInfo | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleSend = async () => {
    setBusy(true);
    setError('');
    try {
      const ch = await onSendOtp(target.id);
      setChallenge(ch);
      setCode('');
    } catch (err: any) {
      setError(err.message || 'Could not send activation OTP.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!challenge) return;
    setBusy(true);
    setError('');
    try {
      await onVerifyOtp(target.id, challenge.challengeId, code.trim());
      onClose();
    } catch (err: any) {
      setError(err.message || 'Invalid OTP code.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/55 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-[#e5dfd5] bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#e5dfd5] bg-[#faf8f4] px-5 py-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-[#926632]" />
            <h3 className="font-display text-2xl font-bold leading-none">Activate ID via Email OTP</h3>
          </div>
          <button onClick={onClose} className="grid h-8 w-8 place-items-center rounded-full border border-[#e5dfd5] bg-white cursor-pointer" aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          <div className="rounded-xl border border-[#e5dfd5] bg-[#faf8f4] p-3.5 space-y-0.5">
            <p className="text-sm font-bold text-[#141618]">{target.name}</p>
            <p className="text-[#4e5358]">{target.email}</p>
            <div className="pt-1 flex items-center gap-2">
              <span className="rounded-full bg-[#f5ecdf] px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#926632]">{target.role}</span>
              <span className="rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[10px] font-bold uppercase text-amber-800">Pending Activation</span>
            </div>
          </div>

          {error && <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-red-700 font-medium">{error}</p>}

          {!challenge ? (
            <div className="space-y-3">
              <p className="text-[#4e5358] leading-relaxed">
                Click below to send a 6-digit <strong>Activation OTP</strong> email to <strong>{target.email}</strong> (CC to Admin alert email). Once verified, all portal & storefront features unlock live for this user.
              </p>
              <button
                type="button"
                disabled={busy}
                onClick={handleSend}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#b8864b] py-2.5 text-sm font-semibold text-white hover:bg-[#926632] disabled:opacity-50 cursor-pointer"
              >
                <Send className="h-4 w-4" /> {busy ? 'Sending OTP...' : 'Send Activation OTP Email'}
              </button>
            </div>
          ) : (
            <form onSubmit={handleVerify} className="space-y-3">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-emerald-900">
                <p className="font-semibold flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 shrink-0" /> Activation OTP sent to {challenge.email}
                </p>
                {challenge.previewOtp && (
                  <div className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-blue-900">
                    <span className="inline-flex items-center gap-1.5">
                      <Mail className="h-3.5 w-3.5" /> Preview OTP: <strong className="font-mono text-sm tracking-widest">{challenge.previewOtp}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => setCode(challenge.previewOtp || '')}
                      className="rounded bg-blue-700 px-2 py-0.5 text-[10px] font-bold text-white cursor-pointer"
                    >
                      Fill
                    </button>
                  </div>
                )}
              </div>

              <label className="block">
                <span className="font-bold text-[#4e5358]">Enter 6-Digit Activation OTP *</span>
                <input
                  required
                  autoFocus
                  inputMode="numeric"
                  maxLength={6}
                  pattern="[0-9]{6}"
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="••••••"
                  className="mt-1 w-full rounded-xl border-2 border-[#e5dfd5] bg-[#faf8f4] px-4 py-2.5 text-center font-mono text-xl font-bold tracking-[0.4em] outline-none focus:border-[#b8864b]"
                />
              </label>

              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleSend}
                  className="rounded-xl border border-[#e5dfd5] px-3.5 py-2.5 font-semibold hover:bg-[#faf8f4] cursor-pointer"
                >
                  Resend
                </button>
                <button
                  type="submit"
                  disabled={busy || code.length !== 6}
                  className="flex-1 rounded-xl bg-emerald-700 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
                >
                  {busy ? 'Activating...' : 'Verify OTP & Activate ID'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
