import type { ApprovalRequest } from '../core/api.service';

/** Local demo policy data: leave types, public holidays, departments. */

export interface LeaveType { code: string; name: string; perYear: number | null; note: string }

export const LEAVE_TYPES: LeaveType[] = [
  { code: 'casual', name: 'Casual leave', perYear: 12, note: 'Short personal needs, up to 3 days in a row.' },
  { code: 'sick', name: 'Sick leave', perYear: 10, note: 'A medical certificate is needed for more than 2 days.' },
  { code: 'earned', name: 'Earned leave', perYear: 18, note: 'Planned holidays - apply at least 7 days ahead.' },
  { code: 'unpaid', name: 'Unpaid leave', perYear: null, note: 'Only when the other balances are used up.' },
];

export const HOLIDAYS = [
  { date: '2026-01-26', name: 'Republic Day' },
  { date: '2026-03-04', name: 'Holi' },
  { date: '2026-04-03', name: 'Good Friday' },
  { date: '2026-05-01', name: 'Labour Day' },
  { date: '2026-08-15', name: 'Independence Day' },
  { date: '2026-10-02', name: 'Gandhi Jayanti' },
  { date: '2026-10-20', name: 'Dussehra' },
  { date: '2026-11-09', name: 'Diwali' },
  { date: '2026-12-25', name: 'Christmas' },
  { date: '2027-01-01', name: 'New Year' },
  { date: '2027-01-26', name: 'Republic Day' },
  { date: '2027-03-22', name: 'Holi' },
];
export const HOLIDAY_DATES = HOLIDAYS.map(h => h.date);

export interface Department { name: string; headId: string; location: string; email: string; extension: string; about: string; rule: string }

export const DEPARTMENTS: Department[] = [
  { name: 'Engineering', headId: 'M201', location: 'Pune · Tower B, 4th floor', email: 'engineering@corp.example', extension: '4100',
    about: 'Builds and runs the company\'s products and internal tools.', rule: 'At least two engineers on duty every working day.' },
  { name: 'Finance', headId: 'M202', location: 'Mumbai HQ · 2nd floor', email: 'finance@corp.example', extension: '4200',
    about: 'Accounts, payroll, budgets and purchasing.', rule: 'No leave in the last 3 working days of a month without director approval.' },
  { name: 'Human Resources', headId: 'M203', location: 'Mumbai HQ · 3rd floor', email: 'hr@corp.example', extension: '4300',
    about: 'Hiring, onboarding, the leave policy and employee care.', rule: 'One HR contact available every working day.' },
  { name: 'Management', headId: 'M301', location: 'Mumbai HQ · 5th floor', email: 'office@corp.example', extension: '4000',
    about: 'Company leadership and operations.', rule: 'Directors share their leave plan a month ahead.' },
];

export interface Balance { type: LeaveType; used: number; pending: number; left: number | null }

/** used / pending / left per leave type this year, from the person's leave requests */
export function balances(reqs: ApprovalRequest[], year = new Date().getFullYear()): Balance[] {
  return LEAVE_TYPES.map(type => {
    const mine = reqs.filter(r => r.request_type === 'leave' && r.data['leave_type'] === type.code && String(r.data['from']).startsWith(String(year)));
    const sum = (status: string) => mine.filter(r => r.status === status).reduce((a, r) => a + Number(r.data['days'] || 0), 0);
    const used = sum('approved');
    const pending = sum('pending');
    return { type, used, pending, left: type.perYear === null ? null : type.perYear - used - pending };
  });
}
