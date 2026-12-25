import type { PermissionKey, RolePermissionsMap, User, UserRole } from '../types';

export interface PermissionDef {
  key: PermissionKey;
  label: string;
  group: string;
  desc: string;
}

export const ALL_PERMISSIONS: PermissionDef[] = [
  { key: 'dashboard.view', label: 'View Dashboard', group: 'Core', desc: 'See KPI summary cards & overview' },
  { key: 'products.view', label: 'View Products', group: 'Products', desc: 'Browse product catalog, SKU & pricing' },
  { key: 'products.manage', label: 'Manage Products', group: 'Products', desc: 'Create, edit & delete product listings' },
  { key: 'inventory.manage', label: 'Manage Inventory', group: 'Products', desc: 'Adjust stock quantities live' },
  { key: 'pricing.manage', label: 'Bulk Price Editor', group: 'Products', desc: 'Adjust prices across categories/vendors' },
  { key: 'discounts.manage', label: 'Discounts & Coupons', group: 'Products', desc: 'Manage global sale & coupon codes' },

  { key: 'vendors.manage', label: 'Manage Vendors', group: 'Vendors', desc: 'Create, edit, settle & remove vendors' },
  { key: 'vendor_quotes.view', label: 'View Vendor Quotes', group: 'Vendors', desc: 'Inspect quotes submitted by vendors' },
  { key: 'vendor_quotes.approve', label: 'Approve/Deny Quotes', group: 'Vendors', desc: 'Approve quote qty or deny vendor quotes' },
  { key: 'payouts.view', label: 'View Payouts', group: 'Vendors', desc: 'See commission & payout summaries' },

  { key: 'orders.view', label: 'View Orders & Invoices', group: 'Orders', desc: 'See orders list & print GST invoices' },
  { key: 'orders.create', label: 'Add Offline Orders', group: 'Orders', desc: 'Create walk-in, phone & WhatsApp orders' },
  { key: 'orders.manage', label: 'Update Orders', group: 'Orders', desc: 'Update order & payment statuses' },

  { key: 'customers.view', label: 'View Customers', group: 'Customers', desc: 'Search & view customer directory' },
  { key: 'customers.create', label: 'Add Offline Customers', group: 'Customers', desc: 'Register walk-in & phone customers' },
  { key: 'customers.manage', label: 'Edit Customers', group: 'Customers', desc: 'Modify customer profiles & statuses' },

  { key: 'contacts.manage', label: 'Contact / Reach Us', group: 'Inquiries', desc: 'View, add, edit & follow up queries' },

  { key: 'staff.manage', label: 'Staff & Credentials', group: 'Access', desc: 'Add employees & update credentials' },
  { key: 'roles.manage', label: 'Edit Role Rights', group: 'Access', desc: 'Modify permissions for roles & users' },

  { key: 'designer.edit', label: 'Website Designer', group: 'Website', desc: 'Edit page texts, images, menus & theme' },
  { key: 'categories.manage', label: 'Categories & Menus', group: 'Website', desc: 'Create/edit categories & menu discounts' },
  { key: 'reviews.manage', label: 'Reviews Moderation', group: 'Website', desc: 'Approve, hide or delete reviews' },

  { key: 'settings.manage', label: 'Store Settings', group: 'System', desc: 'Edit currency, tax, shipping & branding' },
  { key: 'audit.view', label: 'Audit Logs', group: 'System', desc: 'View activity & change logs' }
];

export const ALL_PERMISSION_KEYS: PermissionKey[] = ALL_PERMISSIONS.map((p) => p.key);

export const STAFF_ROLES: UserRole[] = ['ADMIN', 'MANAGER', 'SUPERVISOR', 'TELECALLER', 'DESIGNER', 'VENDOR'];
export const EDITABLE_ROLES: UserRole[] = ['MANAGER', 'SUPERVISOR', 'TELECALLER', 'DESIGNER', 'VENDOR'];

export const ROLE_META: Record<UserRole, { label: string; desc: string; badgeCls: string; portal: '/admin' | '/designer' | '/vendor' | '/' }> = {
  ADMIN: {
    label: 'Admin',
    desc: 'Full control over products, offline/online orders, customers, vendors, staff, rights, designer & settings.',
    badgeCls: 'bg-amber-50 text-amber-800',
    portal: '/admin'
  },
  MANAGER: {
    label: 'Manager',
    desc: 'Store operations manager: products, pricing, discounts, vendors, quotes, orders, customers & reports.',
    badgeCls: 'bg-indigo-50 text-indigo-700',
    portal: '/admin'
  },
  SUPERVISOR: {
    label: 'Supervisor',
    desc: 'Floor & dispatch supervisor: orders, offline entries, inventory, vendor quotes, customers & contacts.',
    badgeCls: 'bg-teal-50 text-teal-700',
    portal: '/admin'
  },
  TELECALLER: {
    label: 'Telecaller',
    desc: 'Sales & follow-up desk: contact queries, offline customers, manual phone/WhatsApp orders & catalog view.',
    badgeCls: 'bg-sky-50 text-sky-700',
    portal: '/admin'
  },
  DESIGNER: {
    label: 'Website Designer',
    desc: 'Page & branding designer: edit text blocks, hero banners, images, menus, colors, fonts & categories.',
    badgeCls: 'bg-purple-50 text-purple-700',
    portal: '/designer'
  },
  VENDOR: {
    label: 'Vendor',
    desc: 'Supply partner: list own products, adjust own stock, send supply quotes to Admin & track payouts.',
    badgeCls: 'bg-blue-50 text-blue-700',
    portal: '/vendor'
  },
  CUSTOMER: {
    label: 'Customer',
    desc: 'Storefront buyer: browse catalog, wishlist, cart, place orders, track deliveries & write reviews.',
    badgeCls: 'bg-stone-100 text-stone-600',
    portal: '/'
  }
};

export const DEFAULT_ROLE_PERMISSIONS: RolePermissionsMap = {
  ADMIN: [...ALL_PERMISSION_KEYS],
  MANAGER: [
    'dashboard.view',
    'products.view', 'products.manage', 'inventory.manage', 'pricing.manage', 'discounts.manage',
    'vendors.manage', 'vendor_quotes.view', 'vendor_quotes.approve', 'payouts.view',
    'orders.view', 'orders.create', 'orders.manage',
    'customers.view', 'customers.create', 'customers.manage',
    'contacts.manage', 'categories.manage', 'reviews.manage', 'audit.view'
  ],
  SUPERVISOR: [
    'dashboard.view',
    'products.view', 'inventory.manage',
    'vendor_quotes.view', 'vendor_quotes.approve',
    'orders.view', 'orders.create', 'orders.manage',
    'customers.view', 'customers.create', 'customers.manage',
    'contacts.manage', 'reviews.manage'
  ],
  TELECALLER: [
    'dashboard.view',
    'products.view',
    'orders.view', 'orders.create',
    'customers.view', 'customers.create', 'customers.manage',
    'contacts.manage'
  ],
  DESIGNER: [
    'designer.edit',
    'categories.manage',
    'reviews.manage'
  ],
  VENDOR: [
    'dashboard.view',
    'products.view', 'products.manage', 'inventory.manage',
    'vendor_quotes.view',
    'orders.view',
    'payouts.view'
  ],
  CUSTOMER: []
};

export function getUserPermissions(user: User | null | undefined, rolePermissions: RolePermissionsMap): PermissionKey[] {
  if (!user) return [];
  if (user.role === 'ADMIN') return ALL_PERMISSION_KEYS;
  if (Array.isArray(user.customPermissions)) return user.customPermissions;
  return rolePermissions[user.role] ?? DEFAULT_ROLE_PERMISSIONS[user.role] ?? [];
}

export function hasPerm(user: User | null | undefined, rolePermissions: RolePermissionsMap, perm: PermissionKey): boolean {
  if (!user) return false;
  if (user.role === 'ADMIN') return true;
  return getUserPermissions(user, rolePermissions).includes(perm);
}

export function isStaffRole(role: UserRole | undefined): boolean {
  return Boolean(role && role !== 'CUSTOMER');
}

export function getPortalPath(user: User | null | undefined): string {
  if (!user) return '/';
  return ROLE_META[user.role]?.portal || '/';
}
