import { useEffect, useState } from 'react';
import { ShieldCheck, RefreshCw, ArrowLeft, Mail } from 'lucide-react';
import type { OtpChallengeInfo } from '../types';

interface Props {
  challenge: OtpChallengeInfo;
  busy?: boolean;
  onVerify: (code: string) => Promise<void>;
  onResend: () => Promise<void>;
  onCancel: () => void;
}

export default function OtpVerifyForm({ challenge, busy = false, onVerify, onResend, onCancel }: Props) {
  const [code, setCode] = useState('');
  const [cooldown, setCooldown] = useState(30);
  const [resending, setResending] = useState(false);

  useEffect(() => {
    setCode('');
    setCooldown(30);
  }, [challenge.challengeId]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(t);
  }, [cooldown]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onVerify(code.trim());
  };

  const handleResend = async () => {
    setResending(true);
    try {
      await onResend();
      setCooldown(30);
    } finally {
      setResending(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="rounded-xl border border-[#e2d1b6] bg-[#faf4ea] p-3.5 text-xs">
        <div className="flex items-center gap-2 font-bold text-[#926632]">
          <ShieldCheck className="h-4 w-4 shrink-0" />
          <span>Email OTP Verification Required ({challenge.role})</span>
        </div>
        <p className="mt-1 text-[#4e5358]">
          A 6-digit one-time passcode was sent to <strong className="text-[#141618]">{challenge.email}</strong>. Enter it below to complete sign in.
        </p>
      </div>

      {challenge.previewOtp && (
        <div className="rounded-xl border border-blue-200 bg-blue-50 p-3 text-xs text-blue-900">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <Mail className="h-3.5 w-3.5" /> Preview Inbox (No SMTP connected)
            </span>
            <button
              type="button"
              onClick={() => setCode(challenge.previewOtp || '')}
              className="rounded-md bg-blue-700 px-2 py-0.5 text-[10px] font-bold text-white cursor-pointer"
            >
              Auto-Fill
            </button>
          </div>
          <p className="mt-1">
            Logged OTP email code: <strong className="font-mono text-sm tracking-widest">{challenge.previewOtp}</strong>
          </p>
          <p className="mt-0.5 text-[10px] text-blue-800/80">
            Configure <code>RESEND_API_KEY</code> on the backend for strict external inbox delivery.
          </p>
        </div>
      )}

      <div>
        <label className="block text-xs font-bold text-[#4e5358] mb-1">Enter 6-Digit OTP *</label>
        <input
          required
          autoFocus
          inputMode="numeric"
          maxLength={6}
          pattern="[0-9]{6}"
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
          placeholder="••••••"
          className="w-full rounded-xl border-2 border-[#e5dfd5] bg-[#faf8f4] px-4 py-3 text-center font-mono text-2xl font-bold tracking-[0.4em] outline-none focus:border-[#b8864b]"
        />
      </div>

      <button
        disabled={busy || code.length !== 6}
        type="submit"
        className="w-full rounded-xl bg-[#141618] py-2.5 text-sm font-semibold text-white hover:bg-[#926632] disabled:opacity-50 cursor-pointer"
      >
        {busy ? 'Verifying OTP...' : 'Verify OTP & Sign In'}
      </button>

      <div className="flex items-center justify-between text-xs pt-1">
        <button type="button" onClick={onCancel} className="inline-flex items-center gap-1 text-[#7a7f84] hover:text-[#141618] cursor-pointer">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Login
        </button>
        <button
          type="button"
          disabled={cooldown > 0 || resending}
          onClick={handleResend}
          className="inline-flex items-center gap-1 font-semibold text-[#926632] disabled:opacity-50 cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${resending ? 'animate-spin' : ''}`} />
          {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend OTP'}
        </button>
      </div>
    </form>
  );
}
