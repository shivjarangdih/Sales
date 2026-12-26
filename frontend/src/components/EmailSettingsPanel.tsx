import { useState } from 'react';
import { Mail, Save, Send, CheckCircle2, Info, ExternalLink, RotateCcw, Eye, ShieldCheck, ShieldOff } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatDateTime } from '../lib/format';
import {
  buildSampleVars,
  DEFAULT_EMAIL_TEMPLATES,
  EMAIL_EVENTS,
  getEmailTemplate,
  renderEmailTemplate
} from '../lib/emailDefaults';
import type { EmailSettings, EmailTemplate, EmailTriggers } from '../types';

export default function EmailSettingsPanel() {
  const { emailSettings, emailLogs, settings, saveEmailSettings, sendStatusEmail, toast } = useStore();
  const [draft, setDraft] = useState<EmailSettings>({
    ...emailSettings,
    templates: { ...DEFAULT_EMAIL_TEMPLATES, ...(emailSettings.templates || {}) }
  });
  const [activeEvent, setActiveEvent] = useState<keyof EmailTriggers>('orderPlaced');
  const [testTo, setTestTo] = useState(emailSettings.adminNotifyEmail || 'admin@adityadecor.in');
  const [saving, setSaving] = useState(false);
  const [sendingDemo, setSendingDemo] = useState(false);

  const eventMeta = EMAIL_EVENTS.find((e) => e.key === activeEvent)!;
  const activeTemplate = getEmailTemplate(draft, activeEvent);
  const samplePreview = renderEmailTemplate(
    activeTemplate,
    buildSampleVars(activeEvent, draft.senderName || settings.storeName, draft.signature)
  );

  const updateTemplate = (patch: Partial<EmailTemplate>) => {
    setDraft((prev) => ({
      ...prev,
      templates: {
        ...DEFAULT_EMAIL_TEMPLATES,
        ...(prev.templates || {}),
        [activeEvent]: {
          ...getEmailTemplate(prev, activeEvent),
          ...patch
        }
      }
    }));
  };

  const insertToken = (token: string) => {
    updateTemplate({ body: `${activeTemplate.body}${activeTemplate.body.endsWith(' ') || activeTemplate.body.endsWith('\n') ? '' : ' '}${token}` });
  };

  const resetActiveTemplate = () => {
    setDraft((prev) => ({
      ...prev,
      templates: {
        ...DEFAULT_EMAIL_TEMPLATES,
        ...(prev.templates || {}),
        [activeEvent]: { ...DEFAULT_EMAIL_TEMPLATES[activeEvent] }
      }
    }));
    toast(`Reset "${eventMeta.shortLabel}" template to default`, 'info');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.fromEmail.trim()) return toast('Company From Email is required.', 'error');
    setSaving(true);
    try {
      await saveEmailSettings(draft);
      toast('Company email & all 8 event templates saved live!', 'success');
    } catch (err: any) {
      toast(err.message || 'Could not save email settings.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const sendEventDemo = async (key: keyof EmailTriggers, recipientOverride?: string) => {
    const meta = EMAIL_EVENTS.find((e) => e.key === key)!;
    const tpl = getEmailTemplate(draft, key);
    const rendered = renderEmailTemplate(tpl, buildSampleVars(key, draft.senderName || settings.storeName, draft.signature));
    const to = (recipientOverride || meta.sampleTo).trim();
    if (!to) return toast('Enter a valid recipient email.', 'error');
    setSendingDemo(true);
    try {
      await sendStatusEmail({
        toEmail: to,
        subject: rendered.subject,
        body: rendered.body,
        event: `${key}_demo`,
        ccAdmin: key === 'orderPlaced' || key === 'invoiceGenerated',
        force: true
      });
      toast(`Demo "${meta.shortLabel}" email sent to ${to}!`, 'success');
    } finally {
      setSendingDemo(false);
    }
  };

  const toggleEmailActivation = async () => {
    const nextActivated = !draft.emailActivated;
    const nextDraft: EmailSettings = {
      ...draft,
      emailActivated: nextActivated,
      requireStaffOtp: nextActivated ? true : draft.requireStaffOtp,
      requireAdminActivationOtp: nextActivated ? true : draft.requireAdminActivationOtp
    };
    setDraft(nextDraft);
    setSaving(true);
    try {
      await saveEmailSettings(nextDraft);
      toast(
        nextActivated
          ? 'Email & OTP Security ACTIVATED! Staff & created roles now require Email OTP to sign in.'
          : 'Email OTP login enforcement deactivated.',
        nextActivated ? 'success' : 'info'
      );
    } catch (err: any) {
      toast(err.message || 'Could not update activation status.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const toggleTrigger = (key: keyof EmailTriggers) => {
    setDraft((prev) => ({
      ...prev,
      triggers: { ...prev.triggers, [key]: !prev.triggers[key] }
    }));
  };

  return (
    <div className="space-y-5">
      <form onSubmit={handleSave} className="space-y-5 text-xs">
        {/* Top Sender & Trigger Card */}
        <div className="rounded-xl border border-[#e5dfd5] bg-white p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#efeae1] pb-3">
            <div>
              <h2 className="font-display text-2xl font-bold flex items-center gap-2"><Mail className="h-5 w-5 text-[#926632]" /> Company Email & Real-Time Notifications</h2>
              <p className="text-[#7a7f84]">Configure sender email, activate mandatory Email OTP security, and customize all 8 event email templates.</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={toggleEmailActivation}
                className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 font-bold text-white cursor-pointer disabled:opacity-50 transition ${
                  draft.emailActivated
                    ? 'bg-emerald-700 hover:bg-emerald-800'
                    : 'bg-[#141618] hover:bg-[#926632]'
                }`}
              >
                {draft.emailActivated ? <ShieldCheck className="h-4 w-4" /> : <ShieldOff className="h-4 w-4" />}
                {draft.emailActivated ? 'Email Activated (Click to Disable)' : 'Activate Email & OTP'}
              </button>
              <button disabled={saving} type="submit" className="inline-flex items-center gap-1.5 rounded-lg bg-[#b8864b] px-4 py-2 font-semibold text-white hover:bg-[#926632] cursor-pointer">
                <Save className="h-3.5 w-3.5" /> {saving ? 'Saving...' : 'Save Settings & Templates'}
              </button>
            </div>
          </div>

          {/* Email OTP Security Activation Status Card */}
          <div className={`rounded-xl border-2 p-4 flex flex-wrap items-center justify-between gap-3 ${
            draft.emailActivated ? 'border-emerald-300 bg-emerald-50/70' : 'border-amber-300 bg-amber-50/80'
          }`}>
            <div className="space-y-1 max-w-2xl">
              <div className="flex flex-wrap items-center gap-2">
                <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                  draft.emailActivated ? 'bg-emerald-700 text-white' : 'bg-amber-600 text-white'
                }`}>
                  {draft.emailActivated ? 'ACTIVATED' : 'NOT ACTIVATED'}
                </span>
                <strong className="text-sm text-[#141618]">
                  Mandatory Email OTP Login & Account Activation Security
                </strong>
              </div>
              <p className="text-[11px] text-[#4e5358]">
                {draft.emailActivated
                  ? 'ACTIVE: Any Staff or created role (Admin, Manager, Supervisor, Telecaller, Designer, Vendor) MUST enter the 6-digit OTP emailed to their address to log in. Newly created users remain dimmed/read-only until Admin activates their ID via Email OTP.'
                  : 'Click "Activate Email & OTP" to enforce 6-digit Email OTP login verification for every Staff & created role. Newly created user IDs stay dimmed until Admin activates them via Email OTP.'}
              </p>
              <div className="flex flex-wrap gap-4 pt-1">
                <label className="inline-flex items-center gap-2 font-semibold cursor-pointer text-[#141618]">
                  <input
                    type="checkbox"
                    checked={draft.requireStaffOtp !== false}
                    onChange={(e) => setDraft({ ...draft, requireStaffOtp: e.target.checked })}
                    className="h-3.5 w-3.5 accent-emerald-700"
                  />
                  Require Email OTP for Staff & Roles Login
                </label>
                <label className="inline-flex items-center gap-2 font-semibold cursor-pointer text-[#141618]">
                  <input
                    type="checkbox"
                    checked={draft.requireAdminActivationOtp !== false}
                    onChange={(e) => setDraft({ ...draft, requireAdminActivationOtp: e.target.checked })}
                    className="h-3.5 w-3.5 accent-emerald-700"
                  />
                  Dim newly created accounts until Admin OTP activation
                </label>
              </div>
            </div>
            <button
              type="button"
              disabled={saving}
              onClick={toggleEmailActivation}
              className={`rounded-xl px-4 py-2 text-xs font-bold cursor-pointer border ${
                draft.emailActivated
                  ? 'border-emerald-300 bg-white text-emerald-800 hover:bg-emerald-100'
                  : 'border-[#141618] bg-[#141618] text-white hover:bg-[#926632]'
              }`}
            >
              {draft.emailActivated ? 'Deactivate' : 'Activate Now'}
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
              <span>For live external inbox delivery, set <code>RESEND_API_KEY</code> in your backend server environment. In Preview mode, every triggered email is recorded instantly in the Real-Time Email Outbox below with a one-click <strong>Mail App</strong> fallback.</span>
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
              {EMAIL_EVENTS.map((t) => (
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
            <span className="font-bold text-[#7a7f84]">Shared Email Signature (used via <code>{'{{signature}}'}</code>)</span>
            <textarea rows={3} value={draft.signature} onChange={(e) => setDraft({ ...draft, signature: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
          </label>
        </div>

        {/* Event Email Templates Editor & Live Preview */}
        <div className="rounded-xl border border-[#e5dfd5] bg-white p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#efeae1] pb-3">
            <div>
              <h3 className="text-sm font-bold">Event Demo Email Templates (All 8 Event Types)</h3>
              <p className="text-[11px] text-[#7a7f84]">Select any event below to customize its subject & body, preview the rendered email live, or send a demo email immediately.</p>
            </div>
            <button
              type="button"
              onClick={resetActiveTemplate}
              className="inline-flex items-center gap-1 rounded-lg border border-[#e5dfd5] px-3 py-1.5 font-semibold hover:bg-[#faf8f4] cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reset This Template
            </button>
          </div>

          {/* Event Switcher Pills */}
          <div className="flex flex-wrap gap-1.5">
            {EMAIL_EVENTS.map((ev) => {
              const enabled = draft.triggers[ev.key];
              return (
                <button
                  key={ev.key}
                  type="button"
                  onClick={() => setActiveEvent(ev.key)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                    activeEvent === ev.key
                      ? 'bg-[#141618] text-white'
                      : 'border border-[#e5dfd5] bg-[#faf8f4] text-[#4e5358] hover:border-[#b8864b]'
                  }`}
                >
                  <span className={`h-2 w-2 rounded-full ${enabled ? 'bg-emerald-500' : 'bg-stone-300'}`} />
                  {ev.shortLabel}
                </button>
              );
            })}
          </div>

          {/* Editor + Live Preview Side-by-Side */}
          <div className="grid gap-4 lg:grid-cols-2 items-start">
            <div className="space-y-3 rounded-xl border border-[#e5dfd5] bg-[#faf8f4] p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#926632]">{eventMeta.label}</span>
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${draft.triggers[activeEvent] ? 'bg-emerald-50 text-emerald-700' : 'bg-stone-200 text-stone-600'}`}>
                  {draft.triggers[activeEvent] ? 'Auto-Trigger ON' : 'Auto-Trigger OFF'}
                </span>
              </div>

              <label className="block">
                <span className="font-bold text-[#7a7f84]">Email Subject</span>
                <input
                  value={activeTemplate.subject}
                  onChange={(e) => updateTemplate({ subject: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-white px-3 py-2 font-semibold"
                />
              </label>

              <div>
                <span className="block font-bold text-[#7a7f84] mb-1">Insert Dynamic Variable</span>
                <div className="flex flex-wrap gap-1">
                  {eventMeta.vars.map((v) => (
                    <button
                      key={v.token}
                      type="button"
                      onClick={() => insertToken(v.token)}
                      className="rounded-md border border-[#e2d1b6] bg-white px-2 py-0.5 font-mono text-[10px] font-semibold text-[#926632] hover:bg-[#f5ecdf] cursor-pointer"
                      title={`Sample: ${v.sample}`}
                    >
                      {v.token}
                    </button>
                  ))}
                </div>
              </div>

              <label className="block">
                <span className="font-bold text-[#7a7f84]">Email Body</span>
                <textarea
                  rows={8}
                  value={activeTemplate.body}
                  onChange={(e) => updateTemplate({ body: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-white px-3 py-2 font-mono text-[11px] leading-relaxed"
                />
              </label>

              <button
                type="button"
                disabled={sendingDemo}
                onClick={() => sendEventDemo(activeEvent)}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#141618] py-2 font-semibold text-white hover:bg-[#926632] disabled:opacity-50 cursor-pointer"
              >
                <Send className="h-3.5 w-3.5" /> Send Demo "{eventMeta.shortLabel}" Email ({eventMeta.sampleTo})
              </button>
            </div>

            {/* Live Rendered Email Preview */}
            <div className="rounded-xl border border-[#e5dfd5] bg-white overflow-hidden shadow-sm">
              <div className="flex items-center justify-between border-b border-[#efeae1] bg-[#141618] px-4 py-2.5 text-white">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold">
                  <Eye className="h-3.5 w-3.5 text-[#e4c192]" /> Live Rendered Preview — {eventMeta.shortLabel}
                </span>
                <span className="text-[10px] text-[#e4c192] uppercase">Sample Data</span>
              </div>
              <div className="border-b border-[#efeae1] bg-[#faf8f4] px-4 py-2.5 space-y-0.5 text-[11px]">
                <div><span className="font-bold text-[#7a7f84]">From:</span> {draft.senderName} &lt;{draft.fromEmail}&gt;</div>
                <div><span className="font-bold text-[#7a7f84]">To:</span> {eventMeta.sampleTo}</div>
                {(activeEvent === 'orderPlaced' || activeEvent === 'invoiceGenerated') && draft.ccAdminOnOrders && (
                  <div><span className="font-bold text-[#7a7f84]">CC:</span> {draft.adminNotifyEmail}</div>
                )}
                <div className="pt-1 text-xs">
                  <span className="font-bold text-[#7a7f84]">Subject:</span>{' '}
                  <strong className="text-[#141618]">{samplePreview.subject}</strong>
                </div>
              </div>
              <div className="px-5 py-4 text-[12px] leading-relaxed text-[#2c3034] whitespace-pre-line">
                {samplePreview.body}
              </div>
            </div>
          </div>
        </div>
      </form>

      {/* Send Test Email for Selected Event */}
      <div className="flex flex-wrap items-center gap-2.5 rounded-xl border border-[#e5dfd5] bg-white px-5 py-3.5 text-xs">
        <strong className="inline-flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-emerald-600" /> Quick Test Active Event ({eventMeta.shortLabel}):</strong>
        <input type="email" value={testTo} onChange={(e) => setTestTo(e.target.value)} placeholder="recipient@example.com" className="h-8 w-64 rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3" />
        <button disabled={sendingDemo} type="button" onClick={() => sendEventDemo(activeEvent, testTo)} className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#141618] px-3.5 font-semibold text-white hover:bg-[#926632] cursor-pointer">
          <Send className="h-3.5 w-3.5" /> {sendingDemo ? 'Sending...' : 'Send Demo Email'}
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
            <div className="p-8 text-center text-[#7a7f84]">No status emails triggered yet. Pick any event template above and click <strong>Send Demo Email</strong>!</div>
          )}
        </div>
      </div>
    </div>
  );
}
