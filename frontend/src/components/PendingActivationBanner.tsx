import { ShieldAlert, LogOut } from 'lucide-react';
import type { User } from '../types';

export default function PendingActivationBanner({
  user,
  onSignOut
}: {
  user: User;
  onSignOut?: () => void;
}) {
  return (
    <div className="sticky top-0 z-[90] border-b-2 border-amber-400 bg-amber-50 px-4 py-3 text-amber-950 shadow-sm no-print">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-start gap-2.5">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
          <div>
            <p className="text-sm font-bold text-amber-950">
              Account Pending Admin Activation (Read-Only / Dimmed Mode)
            </p>
            <p className="text-amber-900/90">
              Your <strong>{user.role}</strong> ID (<strong>{user.email}</strong>) is created, but all controls and actions stay dimmed & locked until Admin verifies and activates your account via <strong>Email OTP</strong>.
            </p>
          </div>
        </div>
        {onSignOut && (
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-1.5 rounded-full border border-amber-400 bg-white px-3.5 py-1.5 font-semibold text-amber-900 hover:bg-amber-100 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" /> Sign Out
          </button>
        )}
      </div>
    </div>
  );
}
