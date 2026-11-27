import { APP_CODE } from '../app.meta';

/**
 * Local demo directory (no backend for people in this proof of concept).
 * The SAME list ships with both apps - Absence Management (ams) and Employee Expense Management (eem):
 * `apps` says who uses which app, so some people exist in both and some in only one.
 * `managerId` is the person who approves their requests.
 */
export type AppCode = 'ams' | 'eem';

export interface Person {
  id: string;
  name: string;
  title: string;
  department: string;
  email: string;
  phone: string;
  managerId: string | null;
  apps: AppCode[];
}

function p(id: string, name: string, title: string, department: string, managerId: string | null, apps: AppCode[], phone: string): Person {
  const email = name.toLowerCase().replace(/[^a-z ]/g, '').trim().replace(/ +/g, '.') + '@corp.example';
  return { id, name, title, department, email, phone, managerId, apps };
}

export const ALL_PEOPLE: Person[] = [
  // managers
  p('M301', 'Kavita Desai', 'Director of Operations', 'Management', null, ['ams', 'eem'], '+91 98200 10301'),
  p('M201', 'Priya Sharma', 'Engineering Manager', 'Engineering', 'M301', ['ams', 'eem'], '+91 98200 10201'),
  p('M202', 'Arjun Mehta', 'Finance Manager', 'Finance', 'M301', ['ams', 'eem'], '+91 98200 10202'),
  p('M203', 'Neha Kapoor', 'HR Manager', 'Human Resources', 'M301', ['ams'], '+91 98200 10203'),
  p('M204', 'David Fernandes', 'IT Manager', 'IT', 'M301', ['eem'], '+91 98200 10204'),
  // employees
  p('E101', 'Rohan Verma', 'Software Engineer', 'Engineering', 'M201', ['ams', 'eem'], '+91 98200 10101'),
  p('E102', 'Ananya Iyer', 'QA Engineer', 'Engineering', 'M201', ['ams', 'eem'], '+91 98200 10102'),
  p('E103', 'Vikram Rao', 'Accountant', 'Finance', 'M202', ['ams', 'eem'], '+91 98200 10103'),
  p('E104', 'Sara Khan', 'HR Executive', 'Human Resources', 'M203', ['ams'], '+91 98200 10104'),
  p('E105', 'Imran Sheikh', 'Support Engineer', 'Engineering', 'M201', ['ams'], '+91 98200 10105'),
  p('E106', 'Meera Joshi', 'System Administrator', 'IT', 'M204', ['eem'], '+91 98200 10106'),
  p('E107', 'Karan Malhotra', 'Procurement Analyst', 'Finance', 'M202', ['eem'], '+91 98200 10107'),
];

/** the people of THIS app */
export const PEOPLE = ALL_PEOPLE.filter(x => x.apps.includes(APP_CODE));

export const personById = (id: string | null | undefined): Person | null => PEOPLE.find(x => x.id === id) ?? null;
export const reportsOf = (id: string): Person[] => PEOPLE.filter(x => x.managerId === id);
export const isManager = (id: string): boolean => reportsOf(id).length > 0;
export const initials = (name: string): string => name.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase();
