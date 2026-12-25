import type { EmailSettings, EmailTemplate, EmailTriggers } from '../types';

export interface EmailEventMeta {
  key: keyof EmailTriggers;
  label: string;
  shortLabel: string;
  desc: string;
  sampleTo: string;
  vars: Array<{ token: string; sample: string; label: string }>;
}

export const EMAIL_EVENTS: EmailEventMeta[] = [
  {
    key: 'orderPlaced',
    label: 'Order Placed (Online & Offline)',
    shortLabel: 'Order Placed',
    desc: 'Notify customer & CC company email',
    sampleTo: 'meera.patel@example.com',
    vars: [
      { token: '{{customer_name}}', sample: 'Meera Patel (Patel Interiors)', label: 'Customer' },
      { token: '{{order_number}}', sample: 'ORD-2026-9646', label: 'Order #' },
      { token: '{{channel}}', sample: 'OFFLINE STORE', label: 'Channel' },
      { token: '{{amount}}', sample: '₹3,83,500', label: 'Total' },
      { token: '{{payment_status}}', sample: 'PAID (Cash)', label: 'Payment' },
      { token: '{{status}}', sample: 'CONFIRMED', label: 'Status' },
      { token: '{{gstin}}', sample: '27AABCP5544M1Z1', label: 'GSTIN' },
      { token: '{{company_name}}', sample: 'Aditya Decor', label: 'Company' },
      { token: '{{signature}}', sample: 'Warm regards,\nAditya Decor Team', label: 'Signature' }
    ]
  },
  {
    key: 'orderStatusChanged',
    label: 'Order Status Updated',
    shortLabel: 'Order Status',
    desc: 'Confirmed, Manufacturing, Shipped, Delivered',
    sampleTo: 'priya@example.com',
    vars: [
      { token: '{{customer_name}}', sample: 'Priya Sharma', label: 'Customer' },
      { token: '{{order_number}}', sample: 'ORD-2026-4082', label: 'Order #' },
      { token: '{{status}}', sample: 'SHIPPED', label: 'New Status' },
      { token: '{{company_name}}', sample: 'Aditya Decor', label: 'Company' },
      { token: '{{signature}}', sample: 'Warm regards,\nAditya Decor Team', label: 'Signature' }
    ]
  },
  {
    key: 'paymentStatusChanged',
    label: 'Payment Status Updated',
    shortLabel: 'Payment Status',
    desc: 'Paid, Partial, Refunded receipts',
    sampleTo: 'arjun.m@apexmalls.in',
    vars: [
      { token: '{{customer_name}}', sample: 'Arjun Malhotra', label: 'Customer' },
      { token: '{{order_number}}', sample: 'ORD-2026-4081', label: 'Order #' },
      { token: '{{payment_status}}', sample: 'PAID', label: 'Payment Status' },
      { token: '{{amount}}', sample: '₹8,96,800', label: 'Amount' },
      { token: '{{company_name}}', sample: 'Aditya Decor', label: 'Company' },
      { token: '{{signature}}', sample: 'Warm regards,\nAditya Decor Team', label: 'Signature' }
    ]
  },
  {
    key: 'invoiceGenerated',
    label: 'Invoice / E-Way Bill Saved',
    shortLabel: 'Invoice / E-Way',
    desc: 'Email confirmation when billing doc is created',
    sampleTo: 'arjun.m@apexmalls.in',
    vars: [
      { token: '{{customer_name}}', sample: 'Apex Malls Pvt. Ltd.', label: 'Customer' },
      { token: '{{doc_type}}', sample: 'E-Way Bill', label: 'Doc Type' },
      { token: '{{doc_number}}', sample: 'EWB-2026-5488', label: 'Doc #' },
      { token: '{{amount}}', sample: '₹8,96,800', label: 'Total' },
      { token: '{{gstin}}', sample: '27AABCA9876K1Z2', label: 'GSTIN' },
      { token: '{{eway_bill_no}}', sample: '121045987632', label: 'EWB No.' },
      { token: '{{vehicle_no}}', sample: 'HR-26-DK-8842', label: 'Vehicle' },
      { token: '{{company_name}}', sample: 'Aditya Decor', label: 'Company' },
      { token: '{{signature}}', sample: 'Warm regards,\nAditya Decor Team', label: 'Signature' }
    ]
  },
  {
    key: 'customerSignup',
    label: 'Customer Welcome Email',
    shortLabel: 'Welcome Email',
    desc: 'Auto-send welcome message on sign up / add',
    sampleTo: 'newbuyer@example.com',
    vars: [
      { token: '{{customer_name}}', sample: 'Ramesh Verma', label: 'Customer' },
      { token: '{{email}}', sample: 'newbuyer@example.com', label: 'Email' },
      { token: '{{gstin}}', sample: '08AABCR1234F1Z2', label: 'GSTIN' },
      { token: '{{company_name}}', sample: 'Aditya Decor', label: 'Company' },
      { token: '{{signature}}', sample: 'Warm regards,\nAditya Decor Team', label: 'Signature' }
    ]
  },
  {
    key: 'vendorQuoteDecision',
    label: 'Vendor Quote Approved / Denied',
    shortLabel: 'Vendor Quote',
    desc: 'Notify vendor with qty & admin note',
    sampleTo: 'sales@aethersteel.in',
    vars: [
      { token: '{{vendor_name}}', sample: 'Rajesh Kulkarni (Aether Steelworks)', label: 'Vendor' },
      { token: '{{quote_number}}', sample: 'VQ-2026-101', label: 'Quote #' },
      { token: '{{product_name}}', sample: 'Nexus Acoustic Office Pod', label: 'Product' },
      { token: '{{decision}}', sample: 'APPROVED', label: 'Decision' },
      { token: '{{qty}}', sample: '4', label: 'Qty' },
      { token: '{{amount}}', sample: '₹10,88,000', label: 'Payout' },
      { token: '{{note}}', sample: 'Dispatch batch within 12 days.', label: 'Admin Note' },
      { token: '{{company_name}}', sample: 'Aditya Decor', label: 'Company' },
      { token: '{{signature}}', sample: 'Warm regards,\nAditya Decor Team', label: 'Signature' }
    ]
  },
  {
    key: 'vendorPayoutSettled',
    label: 'Vendor Payout Settled',
    shortLabel: 'Vendor Payout',
    desc: 'Send settlement receipt to vendor',
    sampleTo: 'sales@aethersteel.in',
    vars: [
      { token: '{{vendor_name}}', sample: 'Aether Steelworks', label: 'Vendor' },
      { token: '{{amount}}', sample: '₹1,85,000', label: 'Settled Amt' },
      { token: '{{upi_ref}}', sample: 'aethersteel@icici', label: 'UPI/Bank Ref' },
      { token: '{{company_name}}', sample: 'Aditya Decor', label: 'Company' },
      { token: '{{signature}}', sample: 'Warm regards,\nAditya Decor Team', label: 'Signature' }
    ]
  },
  {
    key: 'contactUpdates',
    label: 'Contact / Reach Us Updates',
    shortLabel: 'Contact Update',
    desc: 'Notify on inquiry status or follow-up',
    sampleTo: 'vikash@guptahomes.in',
    vars: [
      { token: '{{customer_name}}', sample: 'Vikash Gupta', label: 'Name' },
      { token: '{{subject}}', sample: 'Delivery timeline for 20ft Garden Studio', label: 'Subject' },
      { token: '{{status}}', sample: 'IN_PROGRESS', label: 'Status' },
      { token: '{{note}}', sample: 'Quotation shared over email; call scheduled tomorrow.', label: 'Follow-up Note' },
      { token: '{{company_name}}', sample: 'Aditya Decor', label: 'Company' },
      { token: '{{signature}}', sample: 'Warm regards,\nAditya Decor Team', label: 'Signature' }
    ]
  }
];

export const DEFAULT_EMAIL_TEMPLATES: Record<keyof EmailTriggers, EmailTemplate> = {
  orderPlaced: {
    subject: 'Order Confirmed — {{order_number}} ({{amount}}) | {{company_name}}',
    body: 'Hi {{customer_name}},\n\nThank you for your {{channel}} order with {{company_name}}!\n\nOrder Summary:\n• Order Number: {{order_number}}\n• Total Amount: {{amount}}\n• Payment Status: {{payment_status}}\n• Order Status: {{status}}\n• GSTIN: {{gstin}}\n\nWe will notify you automatically as your container moves through fabrication and dispatch.\n\n{{signature}}'
  },
  orderStatusChanged: {
    subject: 'Order Status Update — {{order_number}} is now {{status}}',
    body: 'Hi {{customer_name}},\n\nGreat news — the status of your order {{order_number}} has been updated to: {{status}}.\n\nIf you have any questions about crane scheduling or site delivery, simply reply to this email.\n\n{{signature}}'
  },
  paymentStatusChanged: {
    subject: 'Payment Receipt & Update — {{order_number}} ({{payment_status}})',
    body: 'Hi {{customer_name}},\n\nYour payment status for order {{order_number}} is now marked as: {{payment_status}}.\n• Order Value: {{amount}}\n\nYour official GST Tax Invoice can be provided by our billing desk anytime.\n\n{{signature}}'
  },
  invoiceGenerated: {
    subject: '{{doc_type}} Ready — {{doc_number}} ({{amount}}) | {{company_name}}',
    body: 'Hi {{customer_name}},\n\nYour {{doc_type}} has been generated and saved in our billing register.\n\nDocument Details:\n• Document Number: {{doc_number}}\n• Total Value: {{amount}}\n• Customer GSTIN: {{gstin}}\n• E-Way Bill No: {{eway_bill_no}}\n• Vehicle No: {{vehicle_no}}\n\nPlease review the attached/shared copy and let us know if any correction is needed.\n\n{{signature}}'
  },
  customerSignup: {
    subject: 'Welcome to {{company_name}}, {{customer_name}}!',
    body: 'Hi {{customer_name}},\n\nWelcome to {{company_name}} — your account ({{email}}) is now active!\n• Saved GSTIN: {{gstin}}\n\nYou can now browse architectural containers, save designs, request custom quotes, and track deliveries in real time.\n\n{{signature}}'
  },
  vendorQuoteDecision: {
    subject: 'Vendor Quote {{decision}} — {{quote_number}} ({{product_name}})',
    body: 'Hi {{vendor_name}},\n\nYour supply quote {{quote_number}} for "{{product_name}}" has been {{decision}}.\n\n• Approved Qty: {{qty}} unit(s)\n• Payout Added: {{amount}}\n• Admin Note: {{note}}\n\nPlease check your Vendor Portal for live stock and payout status.\n\n{{signature}}'
  },
  vendorPayoutSettled: {
    subject: 'Payout Settlement Receipt — {{amount}} | {{company_name}}',
    body: 'Hi {{vendor_name}},\n\nWe have settled your pending vendor payout.\n\n• Settled Amount: {{amount}}\n• Payment / UPI Ref: {{upi_ref}}\n\nThank you for your continued partnership with {{company_name}}.\n\n{{signature}}'
  },
  contactUpdates: {
    subject: 'Update on Your Inquiry: {{subject}} [{{status}}]',
    body: 'Hi {{customer_name}},\n\nThank you for contacting {{company_name}} regarding "{{subject}}".\n\n• Current Status: {{status}}\n• Team Note: {{note}}\n\nReply directly to this email if you need any further assistance.\n\n{{signature}}'
  }
};

export function getEmailTemplate(settings: EmailSettings, key: keyof EmailTriggers): EmailTemplate {
  return {
    ...DEFAULT_EMAIL_TEMPLATES[key],
    ...(settings.templates?.[key] || {})
  };
}

export function renderEmailTemplate(tpl: EmailTemplate, vars: Record<string, string | number | undefined | null>): EmailTemplate {
  const replace = (text: string) =>
    text.replace(/\{\{(\w+)\}\}/g, (_match, name) => {
      const val = vars[name];
      return val !== undefined && val !== null && String(val).trim() !== '' ? String(val) : '—';
    });
  return {
    subject: replace(tpl.subject),
    body: replace(tpl.body)
  };
}

export function buildSampleVars(key: keyof EmailTriggers, companyName: string, signature: string): Record<string, string> {
  const meta = EMAIL_EVENTS.find((e) => e.key === key);
  const map: Record<string, string> = {};
  if (meta) {
    for (const v of meta.vars) {
      const cleanKey = v.token.replace(/\{\{|\}\}/g, '');
      map[cleanKey] = v.sample;
    }
  }
  map.company_name = companyName;
  map.signature = signature;
  return map;
}
