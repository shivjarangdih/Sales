import { formatDate, formatMoney } from '../lib/format';
import { computeDocTotals, DOC_TYPE_META, getDocConfig } from '../lib/invoiceDefaults';
import type { BillingDocument, CurrencyCode, InvoiceTemplate } from '../types';

export default function BillingDocumentPreview({
  doc,
  template,
  currency
}: {
  doc: BillingDocument;
  template: InvoiceTemplate;
  currency: CurrencyCode;
}) {
  const cfg = getDocConfig(template, doc.docType);
  const meta = DOC_TYPE_META[doc.docType];
  const totals = computeDocTotals(doc.items, doc.discount, doc.shipping);

  const Logo = () => (
    template.showLogo ? (
      template.logoUrl ? (
        <img src={template.logoUrl} alt="Logo" className="h-12 w-12 rounded-lg object-contain bg-white p-1 border border-[#efeae1]" />
      ) : (
        <div
          className="grid h-11 w-11 shrink-0 place-items-center rounded-xl font-display text-xl font-bold"
          style={{ backgroundColor: '#141618', color: '#e4c192' }}
        >
          {(template.companyName || 'A')[0]}
        </div>
      )
    ) : null
  );

  const CompanyBlock = ({ light = false }: { light?: boolean }) => (
    <div className="flex items-start gap-3">
      <Logo />
      <div>
        <h2 className="font-display text-2xl font-bold leading-tight">{template.companyName}</h2>
        {template.showMotto && template.motto && <p className={`text-[11px] ${light ? 'text-white/90' : 'text-[#7a7f84]'}`}>{template.motto}</p>}
        <p className={`mt-0.5 text-[11px] ${light ? 'text-white/85' : 'text-[#4e5358]'}`}>{template.address}</p>
        <p className={`text-[11px] ${light ? 'text-white/85' : 'text-[#4e5358]'}`}>{template.phone} • {template.email}</p>
        {template.showGstin && (
          <p className={`mt-0.5 text-[11px] font-mono ${light ? 'text-white' : 'text-[#141618]'}`}>
            GSTIN: <strong>{template.gstin || '—'}</strong>{template.pan ? ` • PAN: ${template.pan}` : ''}{template.cin ? ` • CIN: ${template.cin}` : ''}
          </p>
        )}
      </div>
    </div>
  );

  const TaxLines = () => (
    <>
      {doc.taxMode === 'INTRA' ? (
        <>
          <div className="flex justify-between text-[#4e5358]"><span>CGST</span><span>{formatMoney(Math.round(totals.tax / 2), currency)}</span></div>
          <div className="flex justify-between text-[#4e5358]"><span>SGST</span><span>{formatMoney(totals.tax - Math.round(totals.tax / 2), currency)}</span></div>
        </>
      ) : (
        <div className="flex justify-between text-[#4e5358]"><span>IGST</span><span>{formatMoney(totals.tax, currency)}</span></div>
      )}
    </>
  );

  const BankBox = ({ highlight = false }: { highlight?: boolean }) => (
    template.showBankDetails ? (
      <div className={`rounded-lg border p-3 text-[11px] ${highlight ? 'border-sky-300 bg-sky-50' : 'border-[#efeae1] bg-[#faf8f4]'}`}>
        <p className={`font-bold uppercase text-[10px] ${highlight ? 'text-sky-800' : 'text-[#926632]'}`}>
          {highlight ? 'Transfer Advance / Payment To' : 'Bank & Payment Details'}
        </p>
        <p className="mt-1">{template.bankName} • {template.accountHolder}</p>
        <p className="font-mono">A/C: <strong>{template.accountNumber}</strong> • IFSC: <strong>{template.ifsc}</strong></p>
        {template.upiId && <p>UPI: <strong>{template.upiId}</strong></p>}
      </div>
    ) : null
  );

  const TermsBlock = () => (
    template.showTerms && cfg.terms ? (
      <div className="text-[10px] text-[#7a7f84] whitespace-pre-line">
        <strong className="block text-[#4e5358] mb-0.5">Terms & Conditions</strong>
        {cfg.terms}
      </div>
    ) : null
  );

  /* ===========================================================
     1. E-WAY BILL — Distinct GST Portal Part-A & Part-B Layout
     =========================================================== */
  if (doc.docType === 'EWAY_BILL') {
    return (
      <div className="rounded-2xl border-2 border-indigo-900 bg-white overflow-hidden shadow-lg text-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 bg-indigo-950 px-5 py-3.5 text-white">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-indigo-200">{cfg.subtitle}</p>
            <h2 className="font-display text-2xl font-bold tracking-wide">e-WAY BILL</h2>
            <p className="text-[11px] text-indigo-100">{template.companyName} • GSTIN: {template.gstin || '—'}</p>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-right font-mono text-[11px]">
              <div>EWB No: <strong className="text-sm text-amber-300">{doc.ewayBillNo || 'EWB-PENDING'}</strong></div>
              <div>Generated: {formatDate(doc.docDate)}</div>
              <div>Valid Until: <strong className="text-emerald-300">{doc.ewayValidUntil || cfg.validityLabel}</strong></div>
            </div>
            <div className="grid h-14 w-14 shrink-0 place-items-center rounded bg-white p-1 text-center text-[8px] font-bold text-indigo-950 border border-indigo-200">
              QR CODE<br />EWB VERIFY
            </div>
          </div>
        </div>

        <div className="p-5 space-y-4">
          {/* Summary Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 rounded-lg border border-indigo-100 bg-indigo-50/50 p-3 text-[11px]">
            <div><span className="block text-[9px] uppercase text-[#7a7f84]">Generated By</span><strong className="font-mono">{template.gstin || '—'}</strong></div>
            <div><span className="block text-[9px] uppercase text-[#7a7f84]">Supply Type</span><strong>{doc.supplyType || 'Outward Supply'}</strong></div>
            <div><span className="block text-[9px] uppercase text-[#7a7f84]">Doc Ref No.</span><strong className="font-mono">{doc.linkedOrderNumber || doc.docNumber}</strong></div>
            <div><span className="block text-[9px] uppercase text-[#7a7f84]">Approx Distance</span><strong>{doc.distanceKm ? `${doc.distanceKm} km` : '—'}</strong></div>
          </div>

          {/* 1. Address Details: FROM vs TO */}
          <div>
            <h3 className="bg-indigo-100 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-indigo-950">1. Address Details</h3>
            <div className="grid sm:grid-cols-2 border border-t-0 border-indigo-100 divide-y sm:divide-y-0 sm:divide-x divide-indigo-100">
              <div className="p-3 space-y-0.5">
                <p className="text-[10px] font-bold uppercase text-indigo-700">From (Supplier / Dispatch)</p>
                <p className="font-bold">{template.companyName}</p>
                <p className="font-mono text-[11px]">GSTIN: {template.gstin || '—'}</p>
                <p className="text-[#4e5358]">{template.address}</p>
                <p className="text-[#7a7f84]">State: {template.stateName} ({template.stateCode})</p>
              </div>
              <div className="p-3 space-y-0.5">
                <p className="text-[10px] font-bold uppercase text-indigo-700">To (Recipient / Delivery)</p>
                <p className="font-bold">{doc.customerName || '—'}</p>
                <p className="font-mono text-[11px]">GSTIN: {doc.customerGstin || 'URP / Unregistered'}</p>
                <p className="text-[#4e5358]">{doc.customerAddress || '—'}</p>
                <p className="text-[#7a7f84]">Place of Supply: {doc.placeOfSupply || '—'}</p>
              </div>
            </div>
          </div>

          {/* 2. Part-A Goods Details */}
          <div>
            <h3 className="bg-indigo-100 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-indigo-950">2. Goods Details (Part-A)</h3>
            <table className="w-full border border-t-0 border-indigo-100 text-left text-[11px]">
              <thead className="bg-[#faf8f4] text-[10px] uppercase text-[#7a7f84]">
                <tr><th className="p-2">HSN Code</th><th className="p-2">Product Name & Desc</th><th className="p-2 text-center">Qty</th><th className="p-2 text-right">Taxable Value</th><th className="p-2 text-right">Tax %</th></tr>
              </thead>
              <tbody className="divide-y divide-indigo-50">
                {doc.items.map((it, i) => (
                  <tr key={i}><td className="p-2 font-mono">{it.hsnCode}</td><td className="p-2 font-semibold">{it.name}</td><td className="p-2 text-center">{it.qty} Nos</td><td className="p-2 text-right">{formatMoney(it.unitPrice * it.qty, currency)}</td><td className="p-2 text-right">{it.taxPercent}%</td></tr>
                ))}
              </tbody>
            </table>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 border border-t-0 border-indigo-100 bg-[#faf8f4] p-2.5 text-[11px]">
              <div><span className="text-[#7a7f84]">Total Taxable:</span> <strong>{formatMoney(totals.subtotal - totals.discount, currency)}</strong></div>
              <div><span className="text-[#7a7f84]">{doc.taxMode === 'INTRA' ? 'CGST+SGST:' : 'IGST:'}</span> <strong>{formatMoney(totals.tax, currency)}</strong></div>
              <div><span className="text-[#7a7f84]">Shipping/Other:</span> <strong>{formatMoney(doc.shipping, currency)}</strong></div>
              <div className="text-right"><span className="text-[#7a7f84]">Total Value:</span> <strong className="text-indigo-950">{formatMoney(totals.total, currency)}</strong></div>
            </div>
          </div>

          {/* 3. Part-B Transportation Details */}
          <div>
            <h3 className="bg-indigo-100 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-indigo-950">3. Transportation Details (Part-B)</h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 border border-t-0 border-indigo-100 p-3 text-[11px]">
              <div><span className="block text-[9px] uppercase text-[#7a7f84]">Mode</span><strong>Road</strong></div>
              <div><span className="block text-[9px] uppercase text-[#7a7f84]">Vehicle Number</span><strong className="font-mono">{doc.vehicleNo || '—'}</strong></div>
              <div><span className="block text-[9px] uppercase text-[#7a7f84]">Vehicle Type</span><strong>{doc.vehicleType || 'Regular / Flatbed'}</strong></div>
              <div><span className="block text-[9px] uppercase text-[#7a7f84]">Transporter Name</span><strong>{doc.transporterName || '—'}</strong></div>
              <div><span className="block text-[9px] uppercase text-[#7a7f84]">Transporter ID</span><strong className="font-mono">{doc.transporterId || '—'}</strong></div>
              <div><span className="block text-[9px] uppercase text-[#7a7f84]">LR / Dispatch Doc No.</span><strong className="font-mono">{doc.lrNumber || '—'}</strong></div>
            </div>
          </div>

          {cfg.extraNote && <p className="rounded bg-amber-50 border border-amber-200 px-3 py-2 text-[10px] text-amber-900">{cfg.extraNote}</p>}
          <TermsBlock />
        </div>
      </div>
    );
  }

  /* ===========================================================
     2. DELIVERY CHALLAN — Quantity & Condition Only (NO PRICES)
     =========================================================== */
  if (doc.docType === 'DELIVERY_CHALLAN') {
    return (
      <div className="rounded-2xl border-2 border-teal-800 bg-white overflow-hidden shadow-lg text-xs">
        <div className="flex flex-wrap justify-between gap-3 bg-teal-900 px-6 py-4 text-white">
          <CompanyBlock light />
          <div className="text-right">
            <span className="inline-block rounded bg-white/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-widest">DELIVERY CHALLAN</span>
            <p className="mt-1 font-mono text-sm font-bold">{doc.docNumber}</p>
            <p className="text-[11px] text-teal-100">Date: {formatDate(doc.docDate)}</p>
            <p className="text-[10px] font-semibold text-amber-200 mt-0.5">NOT FOR SALE • DISPATCH COPY</p>
          </div>
        </div>

        <div className="p-6 space-y-4">
          <div className="rounded-lg bg-teal-50 border border-teal-200 px-3 py-2 text-[11px] text-teal-900 font-semibold">
            {cfg.subtitle} {doc.reason ? `• Reason: ${doc.reason}` : ''}
          </div>

          <div className="grid sm:grid-cols-2 gap-3 rounded-xl border border-[#e5dfd5] bg-[#faf8f4] p-4">
            <div>
              <p className="text-[10px] font-bold uppercase text-teal-800">Consignee / Delivery Site</p>
              <p className="font-bold mt-0.5">{doc.customerName}</p>
              <p className="text-[#4e5358]">{doc.customerAddress}</p>
              <p className="text-[#7a7f84]">{doc.customerPhone}</p>
              {doc.customerGstin && <p className="font-mono text-[11px]">GSTIN: {doc.customerGstin}</p>}
            </div>
            <div className="sm:border-l border-[#e5dfd5] sm:pl-4 space-y-0.5 text-[11px]">
              <p className="text-[10px] font-bold uppercase text-teal-800">Dispatch & Carrier Details</p>
              <p>Order Ref: <strong className="font-mono">{doc.linkedOrderNumber || '—'}</strong></p>
              <p>Vehicle No: <strong className="font-mono">{doc.vehicleNo || '—'}</strong></p>
              <p>Transporter: <strong>{doc.transporterName || 'Company Fleet'}</strong></p>
              <p>Driver: <strong>{doc.driverName || '—'}</strong> {doc.driverPhone ? `(${doc.driverPhone})` : ''}</p>
              <p>LR / Gate Pass: <strong className="font-mono">{doc.lrNumber || '—'}</strong></p>
            </div>
          </div>

          {/* Quantity-Only Goods Table (NO Prices or Tax!) */}
          <table className="w-full text-left border border-teal-100">
            <thead className="bg-teal-50 text-[10px] uppercase tracking-wider text-teal-900">
              <tr>
                <th className="p-2.5">#</th>
                <th className="p-2.5">Container / Item Description</th>
                {template.showHsn && <th className="p-2.5">HSN</th>}
                <th className="p-2.5">Finish / Spec</th>
                <th className="p-2.5 text-center">Dispatched Qty</th>
                <th className="p-2.5">Condition / Remarks</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-teal-50 text-[11px]">
              {doc.items.map((it, i) => (
                <tr key={i}>
                  <td className="p-2.5">{i + 1}</td>
                  <td className="p-2.5 font-bold">{it.name}</td>
                  {template.showHsn && <td className="p-2.5 font-mono">{it.hsnCode}</td>}
                  <td className="p-2.5">{it.color || 'Standard'}</td>
                  <td className="p-2.5 text-center font-bold text-sm">{it.qty} Nos</td>
                  <td className="p-2.5 text-emerald-700">Factory Inspected • Intact</td>
                </tr>
              ))}
            </tbody>
          </table>

          <p className="text-[11px] font-semibold text-teal-900">Total Units Dispatched: {doc.items.reduce((s, x) => s + x.qty, 0)} Unit(s) • No commercial value on this challan.</p>
          <TermsBlock />

          <div className="grid grid-cols-2 gap-8 pt-8 border-t border-[#efeae1] text-[11px]">
            <div>
              <div className="w-44 border-b border-[#141618]" />
              <p className="mt-1 font-bold uppercase text-[#7a7f84]">Dispatched By (Warehouse / Sign)</p>
              <p className="text-[10px] text-[#7a7f84]">{template.companyName}</p>
            </div>
            <div className="text-right">
              <div className="ml-auto w-52 border-b border-[#141618]" />
              <p className="mt-1 font-bold uppercase text-[#7a7f84]">Received in Good Condition By</p>
              <p className="text-[10px] text-[#7a7f84]">Name, Signature, Stamp & Date</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* ===========================================================
     3. PROFORMA INVOICE — Advance Payment & NOT A TAX INVOICE
     =========================================================== */
  if (doc.docType === 'PROFORMA') {
    return (
      <div className="rounded-2xl border border-sky-300 bg-white overflow-hidden shadow-lg text-xs">
        <div className="bg-sky-900 px-6 py-2 text-center text-[10px] font-bold uppercase tracking-widest text-white">
          {cfg.subtitle}
        </div>
        <div className="p-6 space-y-4">
          <div className="flex flex-wrap justify-between gap-4 border-b-2 border-sky-600 pb-4">
            <CompanyBlock />
            <div className="text-right">
              <span className="inline-block rounded bg-sky-100 px-2.5 py-0.5 text-[10px] font-bold uppercase text-sky-900">PROFORMA INVOICE</span>
              <p className="mt-1 font-mono text-sm font-bold">{doc.docNumber}</p>
              <p className="text-[#7a7f84]">Date: {formatDate(doc.docDate)}</p>
              <p className="mt-0.5 inline-block rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-bold text-amber-800">{doc.validDays || cfg.validityLabel}</p>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3 rounded-xl bg-sky-50/50 border border-sky-100 p-4">
            <div>
              <p className="text-[10px] font-bold uppercase text-sky-800">Prepared For</p>
              <p className="font-bold mt-0.5">{doc.customerName}</p>
              <p className="text-[#4e5358]">{doc.customerAddress}</p>
              <p className="text-[#7a7f84]">{doc.customerPhone} {doc.customerEmail ? `• ${doc.customerEmail}` : ''}</p>
              {template.showCustomerGstin && doc.customerGstin && <p className="font-mono">GSTIN: {doc.customerGstin}</p>}
            </div>
            <div className="sm:border-l border-sky-200 sm:pl-4 space-y-1 text-[11px]">
              <p className="text-[10px] font-bold uppercase text-sky-800">Estimated Schedule & Terms</p>
              <p><strong>Payment Terms:</strong> {doc.paymentSchedule || cfg.extraNote}</p>
              <p><strong>Est. Lead Time:</strong> {doc.deliveryTime || '14–18 Working Days from advance'}</p>
              <p><strong>Advance Needed (50%):</strong> <strong className="text-sky-900">{formatMoney(Math.round(totals.total * 0.5), currency)}</strong></p>
            </div>
          </div>

          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-sky-900 text-[10px] uppercase tracking-wider text-sky-900">
                <th className="py-2">#</th><th className="py-2">Proposed Item</th>{template.showHsn && <th className="py-2">HSN</th>}<th className="py-2 text-center">Qty</th><th className="py-2 text-right">Est. Rate</th><th className="py-2 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#efeae1]">
              {doc.items.map((it, i) => (
                <tr key={i}><td className="py-2.5">{i + 1}</td><td className="py-2.5 font-semibold">{it.name}</td>{template.showHsn && <td className="py-2.5 font-mono">{it.hsnCode}</td>}<td className="py-2.5 text-center">{it.qty}</td><td className="py-2.5 text-right">{formatMoney(it.unitPrice, currency)}</td><td className="py-2.5 text-right font-semibold">{formatMoney(it.unitPrice * it.qty, currency)}</td></tr>
              ))}
            </tbody>
          </table>

          <div className="grid sm:grid-cols-2 gap-5 items-start">
            <div className="space-y-2">
              <BankBox highlight />
              <TermsBlock />
            </div>
            <div className="space-y-1">
              <div className="flex justify-between"><span>Estimated Subtotal</span><span>{formatMoney(totals.subtotal, currency)}</span></div>
              {totals.discount > 0 && <div className="flex justify-between"><span>Discount</span><span>−{formatMoney(totals.discount, currency)}</span></div>}
              <TaxLines />
              {doc.shipping > 0 && <div className="flex justify-between"><span>Est. Freight</span><span>{formatMoney(doc.shipping, currency)}</span></div>}
              <div className="flex justify-between border-t-2 border-sky-700 pt-2 text-base font-bold text-sky-950"><span>Total Estimated Payable</span><span>{formatMoney(totals.total, currency)}</span></div>
              <div className="mt-2 rounded-lg bg-sky-50 border border-sky-200 px-3 py-2 flex justify-between text-[11px] font-bold text-sky-900">
                <span>Booking Advance (50%)</span><span>{formatMoney(Math.round(totals.total * 0.5), currency)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* ===========================================================
     4. CREDIT NOTE & 5. DEBIT NOTE — Adjustment Note Layout
     =========================================================== */
  if (doc.docType === 'CREDIT_NOTE' || doc.docType === 'DEBIT_NOTE') {
    const isCredit = doc.docType === 'CREDIT_NOTE';
    const accent = isCredit ? '#065f46' : '#991b1b';
    const softBg = isCredit ? 'bg-emerald-50 border-emerald-200 text-emerald-950' : 'bg-red-50 border-red-200 text-red-950';
    return (
      <div className="rounded-2xl border-2 bg-white overflow-hidden shadow-lg text-xs" style={{ borderColor: accent }}>
        <div className="flex flex-wrap justify-between gap-4 px-6 py-4 text-white" style={{ backgroundColor: accent }}>
          <CompanyBlock light />
          <div className="text-right">
            <span className="inline-block rounded bg-white/20 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-widest">{meta.title}</span>
            <p className="mt-1 font-mono text-sm font-bold">{doc.docNumber}</p>
            <p className="text-[11px] text-white/85">Date: {formatDate(doc.docDate)}</p>
          </div>
        </div>

        <div className="p-6 space-y-4">
          <div className={`rounded-xl border p-3.5 grid sm:grid-cols-3 gap-3 ${softBg}`}>
            <div><span className="block text-[9px] uppercase font-bold opacity-75">Original Invoice / Ref No.</span><strong className="font-mono">{doc.originalRefNo || doc.linkedOrderNumber || '—'}</strong></div>
            <div><span className="block text-[9px] uppercase font-bold opacity-75">Original Ref Date</span><strong>{doc.originalRefDate ? formatDate(doc.originalRefDate) : formatDate(doc.docDate)}</strong></div>
            <div><span className="block text-[9px] uppercase font-bold opacity-75">Reason for {meta.label}</span><strong>{doc.reason || cfg.extraNote.replace('Reason: ', '')}</strong></div>
          </div>

          <div className="rounded-xl border border-[#efeae1] bg-[#faf8f4] p-3.5">
            <p className="text-[10px] font-bold uppercase text-[#7a7f84]">{isCredit ? 'Credited To (Party)' : 'Debited To (Party)'}</p>
            <p className="font-bold mt-0.5">{doc.customerName}</p>
            <p className="text-[#4e5358]">{doc.customerAddress}</p>
            {doc.customerGstin && <p className="font-mono text-[11px]">GSTIN: <strong>{doc.customerGstin}</strong> • Place of Supply: {doc.placeOfSupply}</p>}
          </div>

          <table className="w-full text-left">
            <thead>
              <tr className="border-b-2 text-[10px] uppercase tracking-wider" style={{ borderColor: accent }}>
                <th className="py-2">#</th><th className="py-2">Adjustment Particulars</th>{template.showHsn && <th className="py-2">HSN</th>}<th className="py-2 text-center">Qty</th><th className="py-2 text-right">Rate</th><th className="py-2 text-right">{isCredit ? 'Credit Value' : 'Debit Value'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#efeae1]">
              {doc.items.map((it, i) => (
                <tr key={i}><td className="py-2.5">{i + 1}</td><td className="py-2.5 font-semibold">{it.name}</td>{template.showHsn && <td className="py-2.5 font-mono">{it.hsnCode}</td>}<td className="py-2.5 text-center">{it.qty}</td><td className="py-2.5 text-right">{formatMoney(it.unitPrice, currency)}</td><td className="py-2.5 text-right font-bold">{formatMoney(it.unitPrice * it.qty, currency)}</td></tr>
              ))}
            </tbody>
          </table>

          <div className="grid sm:grid-cols-2 gap-5 items-start">
            <div className="space-y-2">
              {!isCredit && <BankBox />}
              <p className={`rounded-lg border px-3 py-2 text-[11px] font-semibold ${softBg}`}>
                {isCredit
                  ? 'This Credit Note adjusts your ledger balance / refundable within 7 working days.'
                  : `Balance payable (${cfg.validityLabel}) via NEFT / UPI referencing ${doc.docNumber}.`}
              </p>
              <TermsBlock />
            </div>
            <div className="space-y-1">
              <div className="flex justify-between"><span>Taxable Adjustment</span><span>{formatMoney(totals.subtotal - totals.discount, currency)}</span></div>
              <TaxLines />
              <div className="flex justify-between border-t-2 pt-2 text-base font-bold" style={{ borderColor: accent, color: accent }}>
                <span>{isCredit ? 'Total Credit Amount' : 'Total Debit Payable'}</span>
                <span>{isCredit ? '−' : ''}{formatMoney(totals.total, currency)}</span>
              </div>
              {template.showSignature && (
                <div className="pt-8 text-right">
                  <div className="ml-auto w-40 border-b border-[#141618]" />
                  <p className="mt-1 text-[10px] font-bold uppercase text-[#7a7f84]">{template.signatoryLabel}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* ===========================================================
     6. QUOTATION / ESTIMATE — Architectural Proposal Layout
     =========================================================== */
  if (doc.docType === 'QUOTATION') {
    return (
      <div className="rounded-2xl border border-[#d8cbb8] bg-white overflow-hidden shadow-lg text-xs">
        <div className="flex flex-wrap justify-between gap-4 bg-[#1c1a17] px-6 py-5 text-white">
          <CompanyBlock light />
          <div className="text-right">
            <span className="inline-block rounded-full bg-[#b8864b] px-3 py-0.5 text-[10px] font-bold uppercase tracking-widest text-white">PROJECT QUOTATION</span>
            <p className="mt-1.5 font-mono text-sm font-bold text-[#e4c192]">{doc.docNumber}</p>
            <p className="text-[11px] text-white/80">Date: {formatDate(doc.docDate)}</p>
            <p className="mt-1 inline-block rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-semibold text-[#e4c192]">{doc.validDays || cfg.validityLabel}</p>
          </div>
        </div>

        <div className="p-6 space-y-4">
          <p className="rounded-xl bg-[#faf4ea] border border-[#e5d4b7] px-4 py-2.5 text-[11px] text-[#5e4321] italic">
            “{cfg.extraNote}”
          </p>

          <div className="grid sm:grid-cols-2 gap-3 text-[11px]">
            <div className="rounded-xl border border-[#efeae1] p-3.5">
              <p className="text-[10px] font-bold uppercase text-[#926632]">Proposal Prepared For</p>
              <p className="font-bold text-sm mt-0.5">{doc.customerName}</p>
              <p className="text-[#4e5358]">{doc.customerAddress}</p>
              <p className="text-[#7a7f84]">{doc.customerPhone} {doc.customerEmail ? `• ${doc.customerEmail}` : ''}</p>
              {doc.customerGstin && <p className="font-mono">GSTIN: {doc.customerGstin}</p>}
            </div>
            <div className="rounded-xl border border-[#efeae1] bg-[#faf8f4] p-3.5 space-y-1">
              <p className="text-[10px] font-bold uppercase text-[#926632]">Project Highlights</p>
              <p><strong>Timeline:</strong> {doc.deliveryTime || '14–22 Working Days'}</p>
              <p><strong>Milestones:</strong> {doc.paymentSchedule || '40% Booking • 40% Factory Ready • 20% Dispatch'}</p>
              <p><strong>Warranty:</strong> {doc.warrantyNote || '10 Years Structural Steel Warranty'}</p>
            </div>
          </div>

          <table className="w-full text-left">
            <thead>
              <tr className="border-b-2 border-[#b8864b] text-[10px] uppercase tracking-wider text-[#926632]">
                <th className="py-2">#</th><th className="py-2">Container Design & Scope</th><th className="py-2 text-center">Units</th><th className="py-2 text-right">Quoted Rate</th><th className="py-2 text-right">GST%</th><th className="py-2 text-right">Est. Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#efeae1]">
              {doc.items.map((it, i) => (
                <tr key={i}><td className="py-2.5">{i + 1}</td><td className="py-2.5"><strong>{it.name}</strong>{it.color && <div className="text-[10px] text-[#7a7f84]">Finish: {it.color}</div>}</td><td className="py-2.5 text-center">{it.qty}</td><td className="py-2.5 text-right">{formatMoney(it.unitPrice, currency)}</td><td className="py-2.5 text-right">{it.taxPercent}%</td><td className="py-2.5 text-right font-semibold">{formatMoney(it.unitPrice * it.qty, currency)}</td></tr>
              ))}
            </tbody>
          </table>

          <div className="grid sm:grid-cols-2 gap-5 items-start">
            <TermsBlock />
            <div className="space-y-1">
              <div className="flex justify-between"><span>Base Project Cost</span><span>{formatMoney(totals.subtotal, currency)}</span></div>
              {totals.discount > 0 && <div className="flex justify-between text-emerald-700"><span>Special Discount</span><span>−{formatMoney(totals.discount, currency)}</span></div>}
              <TaxLines />
              {doc.shipping > 0 && <div className="flex justify-between"><span>Transport / Crane</span><span>{formatMoney(doc.shipping, currency)}</span></div>}
              <div className="flex justify-between border-t-2 border-[#b8864b] pt-2 text-base font-bold"><span>Total Quoted Value</span><span>{formatMoney(totals.total, currency)}</span></div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-8 pt-6 border-t border-[#efeae1] text-[11px]">
            <div>
              <div className="w-48 border-b border-[#141618]" />
              <p className="mt-1 font-bold uppercase text-[#7a7f84]">Accepted By Customer (Sign & Date)</p>
              <p className="text-[10px] text-[#7a7f84]">Approval to initiate fabrication</p>
            </div>
            <div className="text-right">
              <div className="ml-auto w-44 border-b border-[#141618]" />
              <p className="mt-1 font-bold uppercase text-[#7a7f84]">{template.signatoryLabel}</p>
              <p className="text-[10px] text-[#7a7f84]">For {template.companyName}</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* ===========================================================
     7. TAX INVOICE — Full Legal GST Invoice Layout
     =========================================================== */
  return (
    <div className="rounded-2xl border border-[#e5dfd5] bg-white p-6 shadow-lg text-xs">
      <div
        className={`flex flex-wrap justify-between gap-4 pb-4 ${
          template.layout === 'modern' ? 'rounded-xl p-5 text-white mb-5' : template.layout === 'minimal' ? 'border-b border-[#e5dfd5] mb-5' : 'border-b-2 mb-5'
        }`}
        style={template.layout === 'modern' ? { backgroundColor: template.accentColor } : { borderColor: template.accentColor }}
      >
        <CompanyBlock light={template.layout === 'modern'} />
        <div className="text-right">
          <span className="inline-block rounded px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-widest" style={template.layout === 'modern' ? { backgroundColor: 'rgba(0,0,0,0.2)', color: '#fff' } : { backgroundColor: '#f5ecdf', color: template.accentColor }}>
            TAX INVOICE
          </span>
          <p className="mt-1.5 font-mono text-sm font-bold">{doc.docNumber}</p>
          <p className={template.layout === 'modern' ? 'text-white/85' : 'text-[#7a7f84]'}>Date: {formatDate(doc.docDate)}</p>
          <p className="text-[10px]">{doc.copyLabel || cfg.subtitle}</p>
          {template.showChannel && doc.orderSource && <p className="text-[10px] uppercase">Channel: {doc.orderSource}</p>}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 mb-5 rounded-xl bg-[#faf8f4] border border-[#efeae1] p-4">
        <div>
          <p className="text-[10px] font-bold uppercase text-[#7a7f84]">Billed / Shipped To</p>
          <p className="font-bold text-sm mt-0.5">{doc.customerName}</p>
          <p className="text-[#4e5358]">{doc.customerAddress}</p>
          <p className="text-[#7a7f84]">{doc.customerPhone}{doc.customerEmail ? ` • ${doc.customerEmail}` : ''}</p>
          {template.showCustomerGstin && doc.customerGstin && (
            <p className="font-mono mt-0.5">Customer GSTIN: <strong>{doc.customerGstin}</strong></p>
          )}
        </div>
        <div className="sm:border-l border-[#e5dfd5] sm:pl-4 space-y-0.5 text-[11px]">
          <p className="text-[10px] font-bold uppercase text-[#7a7f84]">Invoice Metadata</p>
          <p>Place of Supply: <strong>{doc.placeOfSupply || `${template.stateName} (${template.stateCode})`}</strong></p>
          <p>Reverse Charge: <strong>No</strong></p>
          <p>Payment Method: <strong>{doc.paymentMethod || '—'}</strong> ({doc.paymentTerms || cfg.validityLabel})</p>
          {doc.linkedOrderNumber && <p>Order Ref: <strong className="font-mono">{doc.linkedOrderNumber}</strong></p>}
        </div>
      </div>

      <table className="w-full text-left mb-5">
        <thead>
          <tr className="border-b border-[#141618] text-[10px] uppercase tracking-wider text-[#7a7f84]">
            <th className="py-2">#</th>
            <th className="py-2">Description</th>
            {template.showHsn && <th className="py-2">HSN/SAC</th>}
            <th className="py-2 text-center">Qty</th>
            <th className="py-2 text-right">Rate</th>
            <th className="py-2 text-right">GST%</th>
            <th className="py-2 text-right">Amount</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#efeae1]">
          {doc.items.map((it, i) => (
            <tr key={i}>
              <td className="py-2.5 text-[#7a7f84]">{i + 1}</td>
              <td className="py-2.5 font-semibold">{it.name}</td>
              {template.showHsn && <td className="py-2.5 font-mono">{it.hsnCode}</td>}
              <td className="py-2.5 text-center">{it.qty}</td>
              <td className="py-2.5 text-right">{formatMoney(it.unitPrice, currency)}</td>
              <td className="py-2.5 text-right">{it.taxPercent}%</td>
              <td className="py-2.5 text-right font-semibold">{formatMoney(it.unitPrice * it.qty, currency)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="grid gap-5 sm:grid-cols-2 items-start">
        <div className="space-y-3">
          <BankBox />
          {cfg.extraNote && <p className="text-[10px] italic text-[#4e5358]">{cfg.extraNote}</p>}
          <TermsBlock />
        </div>
        <div className="space-y-1">
          <div className="flex justify-between"><span>Subtotal</span><span>{formatMoney(totals.subtotal, currency)}</span></div>
          {totals.discount > 0 && <div className="flex justify-between"><span>Discount</span><span>−{formatMoney(totals.discount, currency)}</span></div>}
          <TaxLines />
          {doc.shipping > 0 && <div className="flex justify-between"><span>Shipping</span><span>{formatMoney(doc.shipping, currency)}</span></div>}
          <div className="flex justify-between border-t-2 pt-2 text-base font-bold" style={{ borderColor: template.accentColor }}>
            <span>Grand Total</span><span>{formatMoney(totals.total, currency)}</span>
          </div>
          {template.showSignature && (
            <div className="pt-10 text-right">
              <div className="ml-auto w-44 border-b border-[#141618]" />
              <p className="mt-1 text-[10px] font-bold uppercase text-[#7a7f84]">{template.signatoryLabel}</p>
              <p className="text-[10px] text-[#7a7f84]">For {template.companyName}</p>
            </div>
          )}
        </div>
      </div>

      {template.footerNote && (
        <p className="mt-6 border-t border-[#efeae1] pt-3 text-center text-[11px] text-[#7a7f84]">{template.footerNote}</p>
      )}
    </div>
  );
}
