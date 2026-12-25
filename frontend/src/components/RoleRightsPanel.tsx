import { useState, useEffect } from 'react';
import { ShieldCheck, Save, RotateCcw } from 'lucide-react';
import {
  ALL_PERMISSIONS,
  DEFAULT_ROLE_PERMISSIONS,
  EDITABLE_ROLES,
  ROLE_META
} from '../lib/permissions';
import type { PermissionKey, RolePermissionsMap, User, UserRole } from '../types';

export default function RoleRightsPanel({
  rolePermissions,
  users,
  currentUserId,
  onSaveRolePermissions,
  onChangeUserRole,
  onEditUserCreds
}: {
  rolePermissions: RolePermissionsMap;
  users: User[];
  currentUserId: string;
  onSaveRolePermissions: (next: RolePermissionsMap) => Promise<void>;
  onChangeUserRole: (userId: string, role: UserRole) => Promise<void>;
  onEditUserCreds: (u: User) => void;
}) {
  const [draft, setDraft] = useState<RolePermissionsMap>(rolePermissions);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDraft(rolePermissions);
  }, [rolePermissions]);

  const toggle = (role: UserRole, key: PermissionKey) => {
    setDraft((prev) => {
      const current = prev[role] || [];
      const next = current.includes(key)
        ? current.filter((p) => p !== key)
        : [...current, key];
      return { ...prev, [role]: next };
    });
  };

  const resetRole = (role: UserRole) => {
    setDraft((prev) => ({
      ...prev,
      [role]: [...DEFAULT_ROLE_PERMISSIONS[role]]
    }));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSaveRolePermissions(draft);
    } finally {
      setSaving(false);
    }
  };

  const grouped = Array.from(new Set(ALL_PERMISSIONS.map((p) => p.group)));

  return (
    <div className="space-y-5">
      {/* Role Summary Cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 text-xs">
        {(['ADMIN', 'MANAGER', 'SUPERVISOR', 'TELECALLER', 'DESIGNER', 'VENDOR', 'CUSTOMER'] as UserRole[]).map((role) => {
          const meta = ROLE_META[role];
          const count = users.filter((u) => u.role === role).length;
          const rightsCount = role === 'ADMIN' ? ALL_PERMISSIONS.length : (draft[role] || []).length;
          return (
            <div key={role} className="rounded-xl border border-[#e5dfd5] bg-white p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-[#926632]" />
                  <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${meta.badgeCls}`}>{meta.label}</span>
                </div>
                <span className="text-[10px] font-semibold text-[#7a7f84]">{meta.portal}</span>
              </div>
              <p className="mt-2 text-[#4e5358] leading-snug">{meta.desc}</p>
              <div className="mt-2.5 flex items-center justify-between text-[11px] font-bold">
                <span>{count} user(s)</span>
                <span className="text-[#926632]">{role === 'CUSTOMER' ? 'Storefront only' : `${rightsCount}/${ALL_PERMISSIONS.length} rights`}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Editable Role Permissions Matrix */}
      <div className="rounded-xl border border-[#e5dfd5] bg-white overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e5dfd5] px-5 py-3.5">
          <div>
            <h3 className="text-sm font-bold">Role Rights & Permissions Matrix</h3>
            <p className="text-[11px] text-[#7a7f84]">Check or uncheck rights per role and click Save Rights. Changes apply live to every user of that role (unless overridden per user).</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setDraft({ ...DEFAULT_ROLE_PERMISSIONS })}
              className="inline-flex items-center gap-1 rounded-lg border border-[#e5dfd5] px-3 py-1.5 text-xs font-semibold hover:bg-[#faf8f4] cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reset All Defaults
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#b8864b] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#926632] disabled:opacity-50 cursor-pointer"
            >
              <Save className="h-3.5 w-3.5" /> {saving ? 'Saving...' : 'Save Rights'}
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#faf8f4] text-[10px] uppercase tracking-wider text-[#7a7f84]">
              <tr>
                <th className="p-3 min-w-[210px]">Permission / Right</th>
                <th className="p-3 text-center">Admin</th>
                {EDITABLE_ROLES.map((r) => (
                  <th key={r} className="p-3 text-center whitespace-nowrap">
                    <div>{ROLE_META[r].label}</div>
                    <button
                      type="button"
                      onClick={() => resetRole(r)}
                      className="mt-0.5 text-[9px] font-medium normal-case text-[#926632] hover:underline cursor-pointer"
                    >
                      reset
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#efeae1]">
              {grouped.map((groupName) => (
                <tr key={groupName} className="bg-[#fcfaf6]">
                  <td colSpan={EDITABLE_ROLES.length + 2} className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest text-[#926632]">
                    {groupName}
                  </td>
                </tr>
              )).flatMap((headerRow, gIdx) => {
                const groupName = grouped[gIdx];
                const items = ALL_PERMISSIONS.filter((p) => p.group === groupName);
                return [
                  headerRow,
                  ...items.map((perm) => (
                    <tr key={perm.key} className="hover:bg-[#faf8f4]">
                      <td className="p-3">
                        <strong className="block">{perm.label}</strong>
                        <span className="text-[11px] text-[#7a7f84]">{perm.desc}</span>
                      </td>
                      <td className="p-3 text-center">
                        <input type="checkbox" checked disabled className="h-4 w-4 accent-[#b8864b]" />
                      </td>
                      {EDITABLE_ROLES.map((role) => (
                        <td key={role} className="p-3 text-center">
                          <input
                            type="checkbox"
                            checked={(draft[role] || []).includes(perm.key)}
                            onChange={() => toggle(role, perm.key)}
                            className="h-4 w-4 accent-[#b8864b] cursor-pointer"
                          />
                        </td>
                      ))}
                    </tr>
                  ))
                ];
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Quick User Assignment Table */}
      <div className="rounded-xl border border-[#e5dfd5] bg-white overflow-x-auto">
        <div className="border-b border-[#e5dfd5] px-5 py-3">
          <h3 className="text-sm font-bold">Assign Roles & Individual Custom Rights</h3>
        </div>
        <table className="w-full text-left text-xs">
          <thead className="bg-[#faf8f4] text-[10px] uppercase tracking-wider text-[#7a7f84]">
            <tr>
              <th className="p-3">User</th>
              <th className="p-3">Assign Role</th>
              <th className="p-3">Rights Source</th>
              <th className="p-3">Manage</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#efeae1]">
            {users.map((u) => (
              <tr key={u.id}>
                <td className="p-3">
                  <strong>{u.name}</strong>
                  <div className="text-[#7a7f84]">{u.email}</div>
                </td>
                <td className="p-3">
                  <select
                    disabled={u.id === currentUserId}
                    value={u.role}
                    onChange={(e) => onChangeUserRole(u.id, e.target.value as UserRole)}
                    className="rounded border border-[#e5dfd5] bg-[#faf8f4] px-2.5 py-1 text-xs font-semibold"
                  >
                    {(['ADMIN', 'MANAGER', 'SUPERVISOR', 'TELECALLER', 'DESIGNER', 'VENDOR', 'CUSTOMER'] as UserRole[]).map((r) => (
                      <option key={r} value={r}>{ROLE_META[r].label.toUpperCase()}</option>
                    ))}
                  </select>
                </td>
                <td className="p-3">
                  {Array.isArray(u.customPermissions) ? (
                    <span className="rounded-full bg-purple-50 px-2.5 py-0.5 text-[10px] font-bold text-purple-700">
                      Custom ({u.customPermissions.length})
                    </span>
                  ) : (
                    <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-[10px] font-semibold text-stone-600">
                      Role Default
                    </span>
                  )}
                </td>
                <td className="p-3">
                  <button
                    onClick={() => onEditUserCreds(u)}
                    className="rounded border border-[#e5dfd5] px-2.5 py-1 font-semibold hover:bg-[#faf8f4] cursor-pointer"
                  >
                    Edit Creds / Rights
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
