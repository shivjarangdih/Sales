import { useState } from 'react';
import { Mail, Save, Send, CheckCircle2, Info, ExternalLink } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatDateTime } from '../lib/format';
import type { EmailSettings, EmailTriggers } from '../types';

export default function EmailSettingsPanel() {
  const { emailSettings, emailLogs, saveEmailSettings, sendStatusEmail, toast } = useStore();
  const [draft, setDraft] = useState<EmailSettings>(emailSettings);
  const [testTo, setTestTo] = useState(emailSettings.adminNotifyEmail || 'admin@adityadecor.in');
  const [saving, setSaving] = useState(false);
  const [sendingTest, setSendingTest] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.fromEmail.trim()) return toast('Company From Email is required.', 'error');
    setSaving(true);
    try {
      await saveEmailSettings(draft);
      toast('Company email & notification rules saved live!', 'success');
    } catch (err: any) {
      toast(err.message || 'Could not save email settings.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const sendTest = async () => {
    if (!testTo.trim()) return toast('Enter a recipient email.', 'error');
    setSendingTest(true);
    try {
      await sendStatusEmail({
        toEmail: testTo.trim(),
        subject: `[Test] Live Status Notification from ${draft.senderName}`,
        body: `This is a test email from ${draft.senderName} (${draft.fromEmail}).\n\nReal-time status notifications for orders, payments, invoices/E-Way bills, vendor quotes, and signups are active.\n\n${draft.signature}`,
        event: 'test',
        force: true
      });
      toast(`Test email dispatched/logged to ${testTo}!`, 'success');
    } finally {
      setSendingTest(false);
    }
  };

  const toggleTrigger = (key: keyof EmailTriggers) => {
    setDraft((prev) => ({
      ...prev,
      triggers: { ...prev.triggers, [key]: !prev.triggers[key] }
    }));
  };

  const triggerList: Array<{ key: keyof EmailTriggers; label: string; desc: string }> = [
    { key: 'orderPlaced', label: 'Order Placed (Online & Offline)', desc: 'Notify customer & CC company email' },
    { key: 'orderStatusChanged', label: 'Order Status Updated', desc: 'Confirmed, Manufacturing, Shipped, Delivered' },
    { key: 'paymentStatusChanged', label: 'Payment Status Updated', desc: 'Paid, Partial, Refunded receipts' },
    { key: 'invoiceGenerated', label: 'Invoice / E-Way Bill Saved', desc: 'Email confirmation when billing doc is created' },
    { key: 'customerSignup', label: 'Customer Welcome Email', desc: 'Auto-send welcome message on sign up / add' },
    { key: 'vendorQuoteDecision', label: 'Vendor Quote Approved / Denied', desc: 'Notify vendor with qty & admin note' },
    { key: 'vendorPayoutSettled', label: 'Vendor Payout Settled', desc: 'Send settlement receipt to vendor' },
    { key: 'contactUpdates', label: 'Contact / Reach Us Updates', desc: 'Notify on inquiry status or follow-up' }
  ];

  return (
    <div className="space-y-5">
      <form onSubmit={handleSave} className="rounded-xl border border-[#e5dfd5] bg-white p-5 space-y-4 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#efeae1] pb-3">
          <div>
            <h2 className="font-display text-2xl font-bold flex items-center gap-2"><Mail className="h-5 w-5 text-[#926632]" /> Company Email & Real-Time Notifications</h2>
            <p className="text-[#7a7f84]">Set your official sender email so real-time status alerts go out to customers, vendors, and staff automatically.</p>
          </div>
          <button disabled={saving} type="submit" className="inline-flex items-center gap-1.5 rounded-lg bg-[#b8864b] px-4 py-2 font-semibold text-white hover:bg-[#926632] cursor-pointer">
            <Save className="h-3.5 w-3.5" /> {saving ? 'Saving...' : 'Save Email Settings'}
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="block">
            <span className="font-bold text-[#7a7f84]">Sender Display Name</span>
            <input required value={draft.senderName} onChange={(e) => setDraft({ ...draft, senderName: e.target.value })} placeholder="Aditya Decor" className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
          </label>
          <label className="block">
            <span className="font-bold text-[#7a7f84]">Company From Email *</span>
            <input required type="email" value={draft.fromEmail} onChange={(e) => setDraft({ ...draft, fromEmail: e.target.value })} placeholder="orders@adityadecor.in" className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2 font-semibold" />
          </label>
          <label className="block">
            <span className="font-bold text-[#7a7f84]">Reply-To Email</span>
            <input type="email" value={draft.replyToEmail} onChange={(e) => setDraft({ ...draft, replyToEmail: e.target.value })} placeholder="support@adityadecor.in" className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
          </label>
          <label className="block">
            <span className="font-bold text-[#7a7f84]">Admin Alert / CC Email</span>
            <input type="email" value={draft.adminNotifyEmail} onChange={(e) => setDraft({ ...draft, adminNotifyEmail: e.target.value })} placeholder="admin@adityadecor.in" className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
          </label>
        </div>

        <div className="grid gap-3 sm:grid-cols-4 rounded-xl border border-[#e5dfd5] bg-[#faf8f4] p-3.5">
          <label className="block">
            <span className="font-bold text-[#7a7f84]">Delivery Provider</span>
            <select value={draft.provider} onChange={(e) => setDraft({ ...draft, provider: e.target.value as EmailSettings['provider'] })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-white px-3 py-2 font-semibold">
              <option value="preview">Real-Time Outbox Log (Preview)</option>
              <option value="resend">Resend API (via Backend ENV)</option>
              <option value="smtp">Custom SMTP (via Backend ENV)</option>
            </select>
          </label>
          <label className="block">
            <span className="font-bold text-[#7a7f84]">SMTP Host (optional)</span>
            <input value={draft.smtpHost} onChange={(e) => setDraft({ ...draft, smtpHost: e.target.value })} placeholder="smtp.gmail.com" className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-white px-3 py-2" />
          </label>
          <label className="block">
            <span className="font-bold text-[#7a7f84]">SMTP Port</span>
            <input type="number" value={draft.smtpPort} onChange={(e) => setDraft({ ...draft, smtpPort: Number(e.target.value) })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-white px-3 py-2" />
          </label>
          <label className="block">
            <span className="font-bold text-[#7a7f84]">SMTP Username</span>
            <input value={draft.smtpUser} onChange={(e) => setDraft({ ...draft, smtpUser: e.target.value })} placeholder="orders@adityadecor.in" className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-white px-3 py-2" />
          </label>
          <div className="sm:col-span-4 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-[11px] text-amber-900">
            <Info className="h-4 w-4 shrink-0 mt-0.5" />
            <span>For live external inbox delivery, set <code>RESEND_API_KEY</code> (or SMTP credentials) in your backend server environment. In Preview mode, every triggered email is recorded instantly in the Real-Time Email Outbox below with a one-click <strong>Open in Mail App</strong> fallback.</span>
          </div>
        </div>

        <div className="flex flex-wrap gap-5 items-center">
          <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
            <input type="checkbox" checked={draft.autoSendEnabled} onChange={(e) => setDraft({ ...draft, autoSendEnabled: e.target.checked })} className="h-4 w-4 accent-[#b8864b]" />
            Enable automatic real-time status emails
          </label>
          <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
            <input type="checkbox" checked={draft.ccAdminOnOrders} onChange={(e) => setDraft({ ...draft, ccAdminOnOrders: e.target.checked })} className="h-4 w-4 accent-[#b8864b]" />
            CC Admin Alert Email on new orders & invoices
          </label>
        </div>

        <div>
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#926632] mb-2">Automated Event Triggers</h3>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {triggerList.map((t) => (
              <label key={t.key} className="flex items-start gap-2 rounded-xl border border-[#e5dfd5] bg-[#faf8f4] p-3 cursor-pointer hover:border-[#b8864b]">
                <input type="checkbox" checked={draft.triggers[t.key]} onChange={() => toggleTrigger(t.key)} className="mt-0.5 accent-[#b8864b]" />
                <span>
                  <strong className="block">{t.label}</strong>
                  <span className="text-[10px] text-[#7a7f84]">{t.desc}</span>
                </span>
              </label>
            ))}
          </div>
        </div>

        <label className="block">
          <span className="font-bold text-[#7a7f84]">Email Signature</span>
          <textarea rows={2} value={draft.signature} onChange={(e) => setDraft({ ...draft, signature: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
        </label>
      </form>

      {/* Send Test Email */}
      <div className="flex flex-wrap items-center gap-2.5 rounded-xl border border-[#e5dfd5] bg-white px-5 py-3.5 text-xs">
        <strong className="inline-flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-emerald-600" /> Test Email Configuration:</strong>
        <input type="email" value={testTo} onChange={(e) => setTestTo(e.target.value)} placeholder="recipient@example.com" className="h-8 w-64 rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3" />
        <button disabled={sendingTest} type="button" onClick={sendTest} className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#141618] px-3.5 font-semibold text-white hover:bg-[#926632] cursor-pointer">
          <Send className="h-3.5 w-3.5" /> {sendingTest ? 'Sending...' : 'Send Test Email'}
        </button>
      </div>

      {/* Real-Time Email Outbox Log */}
      <div className="rounded-xl border border-[#e5dfd5] bg-white overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#e5dfd5] px-5 py-3">
          <h3 className="text-sm font-bold">Real-Time Email Outbox & Delivery Log ({emailLogs.length})</h3>
          <span className="text-[11px] text-[#2e6b4f] font-semibold">Sender: {emailSettings.fromEmail}</span>
        </div>
        <div className="divide-y divide-[#efeae1] text-xs max-h-[420px] overflow-y-auto">
          {emailLogs.map((entry) => (
            <div key={entry.id} className="flex flex-wrap items-start justify-between gap-3 px-5 py-3 hover:bg-[#faf8f4]">
              <div className="space-y-0.5 max-w-2xl">
                <div className="flex flex-wrap items-center gap-2">
                  <strong className="text-[#141618]">{entry.subject}</strong>
                  <span className="rounded-full bg-[#f5ecdf] px-2 py-0.5 text-[9px] font-bold uppercase text-[#926632]">{entry.event}</span>
                </div>
                <p className="text-[11px] text-[#7a7f84]">
                  From: <strong>{entry.fromEmail}</strong> → To: <strong>{entry.toEmail}</strong>
                  {entry.ccEmail ? ` • CC: ${entry.ccEmail}` : ''} • {formatDateTime(entry.createdAt)}
                </p>
                <p className="text-[11px] text-[#4e5358] whitespace-pre-line">{entry.body}</p>
              </div>
              <div className="flex items-center gap-2">
                <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${entry.status === 'SENT' ? 'bg-emerald-50 text-emerald-700' : entry.status === 'FAILED' ? 'bg-red-50 text-red-700' : 'bg-blue-50 text-blue-700'}`}>
                  {entry.status === 'SENT' ? 'SENT' : entry.status === 'FAILED' ? 'FAILED' : 'QUEUED / LOGGED'}
                </span>
                <a
                  href={`mailto:${encodeURIComponent(entry.toEmail)}?subject=${encodeURIComponent(entry.subject)}&body=${encodeURIComponent(entry.body)}`}
                  className="inline-flex items-center gap-1 rounded border border-[#e5dfd5] bg-white px-2 py-1 text-[11px] font-semibold hover:bg-[#faf8f4]"
                  title="Open in default Mail App"
                >
                  <ExternalLink className="h-3 w-3" /> Mail App
                </a>
              </div>
            </div>
          ))}
          {emailLogs.length === 0 && (
            <div className="p-8 text-center text-[#7a7f84]">No status emails triggered yet. Click <strong>Send Test Email</strong> above or update any order/vendor/contact status!</div>
          )}
        </div>
      </div>
    </div>
  );
}
