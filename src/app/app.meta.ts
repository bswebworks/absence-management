/** What makes this app "Absence Management" - everything in core/ is shared with the expense app. */
import { LEAVE_TYPES } from './pages/policy';

export const APP_CODE = 'ams' as const;
export const APP_NAME = 'Absence Management System';
export const APP_SHORT = 'AMS';

export const NAV = [
  { path: '/apply', label: 'Apply leave' },
  { path: '/leave', label: 'Leave info' },
  { path: '/department', label: 'Department' },
];

/** request types of this app (same codes as htmlBuilder-api approvals/registry.py) */
export const TYPES = [{ code: 'leave', name: 'Leave request' }];

const LABELS: Record<string, string> = {
  leave_type: 'Leave type', from: 'From', to: 'To', days: 'Working days', half_day: 'Half day',
  reason: 'Reason', contact: 'Contact while away', handover: 'Work handed over to',
};

/** the order fields are listed in a request's details (the database doesn't keep JSON key order) */
export const FIELD_ORDER = Object.keys(LABELS);

export const fieldLabel = (key: string): string =>
  LABELS[key] ?? key.replace(/_/g, ' ').replace(/^./, c => c.toUpperCase());

export function formatField(key: string, v: unknown): string {
  if (key === 'leave_type') return LEAVE_TYPES.find(t => t.code === v)?.name ?? String(v);
  if (key === 'from' || key === 'to') return new Date(String(v) + 'T00:00:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  if (typeof v === 'boolean') return v ? 'Yes' : 'No';
  if (key === 'days') return `${v} ${Number(v) === 1 ? 'day' : 'days'}`;
  return String(v);
}
