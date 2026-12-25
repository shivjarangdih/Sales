import type { BillingDocument, InvoiceDocType, InvoiceTemplate, Order, User, Vendor } from '../types';

export const DOC_TYPE_META: Record<InvoiceDocType, { label: string; shortLabel: string; prefix: string; badgeCls: string; title: string }> = {
  TAX_INVOICE: { label: 'Tax Invoice', shortLabel: 'Tax Invoice', prefix: 'INV', badgeCls: 'bg-amber-50 text-amber-800', title: 'TAX INVOICE' },
  EWAY_BILL: { label: 'E-Way Bill', shortLabel: 'E-Way Bill', prefix: 'EWB', badgeCls: 'bg-indigo-50 text-indigo-700', title: 'E-WAY BILL' },
  PROFORMA: { label: 'Proforma Invoice', shortLabel: 'Proforma', prefix: 'PI', badgeCls: 'bg-sky-50 text-sky-700', title: 'PROFORMA INVOICE' },
  DELIVERY_CHALLAN: { label: 'Delivery Challan', shortLabel: 'Challan', prefix: 'DC', badgeCls: 'bg-teal-50 text-teal-700', title: 'DELIVERY CHALLAN' },
  CREDIT_NOTE: { label: 'Credit Note', shortLabel: 'Credit Note', prefix: 'CN', badgeCls: 'bg-emerald-50 text-emerald-700', title: 'CREDIT NOTE' },
  DEBIT_NOTE: { label: 'Debit Note', shortLabel: 'Debit Note', prefix: 'DN', badgeCls: 'bg-red-50 text-red-700', title: 'DEBIT NOTE' },
  QUOTATION: { label: 'Quotation / Estimate', shortLabel: 'Quotation', prefix: 'QT', badgeCls: 'bg-purple-50 text-purple-700', title: 'QUOTATION' }
};

export const ALL_DOC_TYPES: InvoiceDocType[] = [
  'TAX_INVOICE', 'EWAY_BILL', 'PROFORMA', 'DELIVERY_CHALLAN', 'CREDIT_NOTE', 'DEBIT_NOTE', 'QUOTATION'
];

export const DEFAULT_INVOICE_TEMPLATE: InvoiceTemplate = {
  companyName: 'Aditya Decor',
  motto: 'Architectural Decoration Containers for Homes, Malls & Offices',
  logoUrl: '',
  gstin: '06AABCA1234F1Z5',
  pan: 'AABCA1234F',
  cin: '',
  phone: '+91 98200 44120',
  email: 'hello@adityadecor.in',
  address: 'Plot 14, Design District, Gurugram, Haryana 122002',
  stateName: 'Haryana',
  stateCode: '06',
  bankName: 'HDFC Bank Ltd.',
  accountHolder: 'Aditya Decor Pvt. Ltd.',
  accountNumber: '50200012345678',
  ifsc: 'HDFC0001234',
  upiId: 'adityadecor@hdfcbank',
  accentColor: '#b8864b',
  layout: 'classic',
  signatoryLabel: 'Authorized Signatory',
  terms: '1. Goods once sold will not be taken back.\n2. Subject to Gurugram jurisdiction.\n3. Interest @18% p.a. charged on delayed payments.\n4. Crane unloading & site access arranged by buyer unless specified.',
  footerNote: 'Thank you for choosing Aditya Decor — Engineered for timeless spaces.',
  showLogo: true,
  showMotto: true,
  showGstin: true,
  showCustomerGstin: true,
  showHsn: true,
  showBankDetails: true,
  showSignature: true,
  showTerms: true,
  showChannel: true
};

export function computeDocTotals(items: BillingDocument['items'], discount: number, shipping: number) {
  const subtotal = items.reduce((s, it) => s + Math.max(0, Number(it.unitPrice || 0)) * Math.max(1, Number(it.qty || 1)), 0);
  const cleanDisc = Math.min(subtotal, Math.max(0, Number(discount || 0)));
  const ratio = subtotal > 0 ? Math.max(0, subtotal - cleanDisc) / subtotal : 0;
  const tax = Math.round(
    items.reduce((s, it) => {
      const line = Math.max(0, Number(it.unitPrice || 0)) * Math.max(1, Number(it.qty || 1));
      const pct = Math.max(0, Number(it.taxPercent ?? 18));
      return s + line * ratio * (pct / 100);
    }, 0)
  );
  const total = Math.max(0, subtotal - cleanDisc) + tax + Math.max(0, Number(shipping || 0));
  return { subtotal, discount: cleanDisc, tax, total };
}

export function generateDocNumber(type: InvoiceDocType): string {
  const prefix = DOC_TYPE_META[type].prefix;
  return `${prefix}-2026-${Math.floor(1000 + Math.random() * 8999)}`;
}

export function formatPartyAddress(p: { address?: string; city?: string; stateName?: string; pincode?: string }): string {
  const parts = [p.address, p.city, p.stateName].filter(Boolean).map((s) => s!.trim());
  const base = parts.join(', ');
  return p.pincode?.trim() ? `${base}${base ? ' - ' : ''}${p.pincode.trim()}` : base;
}

export function orderToBillingDoc(
  order: Order,
  docType: InvoiceDocType,
  taxRate = 18,
  customer?: User | null,
  companyStateCode = '06'
): BillingDocument {
  const items = (order.items || []).map((i) => ({
    name: `${i.name}${i.color ? ` (${i.color})` : ''}`,
    hsnCode: '9406',
    color: i.color,
    qty: i.qty,
    unitPrice: i.unitPrice,
    taxPercent: taxRate
  }));
  const totals = computeDocTotals(items, order.discount || 0, order.shipping || 0);
  const dateStr = (order.createdAt || new Date().toISOString()).slice(0, 10);
  const resolvedGstin = (order.customerGstin || customer?.gstin || '').toUpperCase();
  const resolvedAddr = order.shippingAddress || (customer ? formatPartyAddress(customer) : '');
  const resolvedState = customer?.stateName
    ? `${customer.stateName}${customer.stateCode ? ` (${customer.stateCode})` : ''}`
    : (order.shippingAddress.split(',').slice(-1)[0]?.trim() || 'Haryana (06)');
  const custCode = customer?.stateCode || (resolvedGstin.length >= 2 ? resolvedGstin.slice(0, 2) : '');
  const taxMode: 'INTRA' | 'INTER' = custCode && companyStateCode && custCode !== companyStateCode ? 'INTER' : 'INTRA';
  const displayName = customer?.companyName ? `${customer.companyName} (${order.customerName})` : order.customerName;

  return {
    id: `doc-${Date.now()}`,
    docNumber: docType === 'TAX_INVOICE' ? order.orderNumber.replace('ORD', 'INV') : generateDocNumber(docType),
    docType,
    linkedOrderId: order.id,
    linkedOrderNumber: order.orderNumber,
    docDate: dateStr,
    dueDate: '',
    customerName: displayName,
    customerEmail: order.customerEmail || customer?.email || '',
    customerPhone: order.customerPhone || customer?.phone || '',
    customerAddress: resolvedAddr,
    customerGstin: resolvedGstin,
    placeOfSupply: resolvedState,
    orderSource: order.orderSource || 'ONLINE',
    taxMode,
    paymentTerms: order.paymentStatus === 'PAID' ? 'Paid in Full' : 'Due on Delivery',
    paymentMethod: order.paymentMethod || 'UPI / Card',
    ewayBillNo: docType === 'EWAY_BILL' ? `EWB-${Math.floor(100000000000 + Math.random() * 899999999999)}` : '',
    ewayValidUntil: '',
    vehicleNo: '',
    transporterName: '',
    transporterId: '',
    lrNumber: '',
    distanceKm: '',
    supplyType: 'Outward Supply',
    items,
    discount: totals.discount,
    shipping: order.shipping || 0,
    subtotal: totals.subtotal,
    tax: order.tax ?? totals.tax,
    total: order.total ?? totals.total,
    notes: order.notes || '',
    status: order.paymentStatus === 'PAID' ? 'PAID' : 'ISSUED',
    createdAt: new Date().toISOString()
  };
}

export function vendorToBillingDoc(
  vendor: Vendor,
  docType: InvoiceDocType = 'TAX_INVOICE',
  taxRate = 18,
  companyStateCode = '06'
): BillingDocument {
  const vendorCode = vendor.stateCode || (vendor.gstin && vendor.gstin.length >= 2 ? vendor.gstin.slice(0, 2) : '');
  const taxMode: 'INTRA' | 'INTER' = vendorCode && companyStateCode && vendorCode !== companyStateCode ? 'INTER' : 'INTRA';
  const amount = Math.max(0, Number(vendor.pendingPayout || 0));
  const items = [{
    name: `Vendor Supply / Settlement — ${vendor.specialty || vendor.name}`,
    hsnCode: '9406',
    qty: 1,
    unitPrice: amount,
    taxPercent: taxRate
  }];
  const totals = computeDocTotals(items, 0, 0);
  return {
    id: `doc-${Date.now()}`,
    docNumber: generateDocNumber(docType),
    docType,
    linkedOrderId: null,
    linkedOrderNumber: '',
    docDate: new Date().toISOString().slice(0, 10),
    dueDate: '',
    customerName: `${vendor.name}${vendor.contactPerson ? ` (${vendor.contactPerson})` : ''}`,
    customerEmail: vendor.email,
    customerPhone: vendor.phone,
    customerAddress: formatPartyAddress(vendor) || vendor.city,
    customerGstin: (vendor.gstin || '').toUpperCase(),
    placeOfSupply: vendor.stateName ? `${vendor.stateName}${vendor.stateCode ? ` (${vendor.stateCode})` : ''}` : (vendor.city || 'Haryana (06)'),
    orderSource: 'VENDOR',
    taxMode,
    paymentTerms: 'Vendor Settlement',
    paymentMethod: vendor.upiRef ? `UPI (${vendor.upiRef})` : 'Bank Transfer / NEFT',
    ewayBillNo: '',
    ewayValidUntil: '',
    vehicleNo: '',
    transporterName: '',
    transporterId: '',
    lrNumber: '',
    distanceKm: '',
    supplyType: 'Inward / Vendor Settlement',
    items,
    discount: 0,
    shipping: 0,
    subtotal: totals.subtotal,
    tax: totals.tax,
    total: totals.total,
    notes: vendor.pan ? `Vendor PAN: ${vendor.pan}` : '',
    status: 'DRAFT',
    createdAt: new Date().toISOString()
  };
}
