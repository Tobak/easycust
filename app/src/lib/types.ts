import type { Timestamp } from 'firebase/firestore';

export type Role = 'owner' | 'staff' | 'viewer';
export interface Stage { id: string; name: string }
export interface CustomField { id: string; label: string; type: 'text' | 'number' | 'date' }
export interface Template { id: string; name: string; text: string }

export interface Org {
  id: string;
  name: string;
  ownerId: string;
  currency: string;
  taxRate: number;
  details: string; // address, tax number: printed on quotes and payment notices
  quietDays: number; // a customer not spoken to for this long has gone quiet
  openHour: number;
  closeHour: number;
  stages: Stage[];
  customFields: CustomField[];
  templates: Template[];
}
export interface Member { id: string; name: string; email: string; role: Role; inviteId?: string }
export interface Invite { id: string; email: string; role: Role; usedBy: string | null; createdAt?: Timestamp }

/** What every synced record carries. `deleted` marks a tombstone: the content is gone, the id stays. */
export interface Base {
  id: string;
  deleted?: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}
export interface Contact extends Base {
  name: string;
  companyId: string | null;
  email: string;
  phone: string;
  address: string;
  tags: string[];
  source: string;
  notes: string;
  custom: Record<string, string>;
  lastContact: string | null; // yyyy-mm-dd
}
export interface Company extends Base {
  name: string;
  email: string;
  phone: string;
  website: string;
  address: string;
  taxId: string;
  notes: string;
}
export type Repeat = 'day' | 'workday' | 'week' | 'fortnight' | 'month' | 'quarter' | 'halfyear' | 'year';
export interface Task extends Base {
  title: string;
  due: string; // yyyy-mm-dd
  contactId: string | null;
  assigneeId: string | null;
  done: boolean;
  doneOn: string | null;
  repeat?: Repeat | null; // the next one is made when this one is done: lib/repeat.ts
  repeatDay?: number | null; // the day of the month first chosen
  repeatLeft?: number | null; // how many times are left, this one included; null for no end
}
export interface Deal extends Base {
  title: string;
  contactId: string | null;
  value: number;
  stage: string; // a stage id of the org, or 'won' / 'lost'
  closeDate: string | null;
  closedOn: string | null;
  notes: string;
}
export type AppointmentStatus = 'scheduled' | 'completed' | 'cancelled' | 'no_show';
export interface Appointment extends Base {
  title: string;
  contactId: string | null;
  staffId: string | null;
  date: string; // yyyy-mm-dd
  start: number; // minutes after midnight
  end: number;
  status: AppointmentStatus;
  location: string;
  notes: string;
}
export interface Line { text: string; qty: number; price: number }
export type SaleStatus = 'draft' | 'sent' | 'accepted' | 'declined' | 'unpaid' | 'paid' | 'void';
/** Part of the money for a payment notice. The id tells two alike apart. */
export interface Payment { id: string; date: string; amount: number }
export interface Sale extends Base {
  kind: 'quote' | 'invoice'; // 'invoice' is what people see as a payment notice
  number: string;
  contactId: string | null;
  billTo: string; // as it stood when written, so an old invoice never changes
  date: string;
  due: string | null;
  lines: Line[];
  taxRate: number;
  total: number;
  status: SaleStatus;
  paidOn: string | null; // the day nothing was left to pay
  payments?: Payment[]; // the parts paid before that: lib/payments.ts
  quoteId: string | null;
  // The real invoice for this payment notice (kind 'invoice'), issued outside the app. Older records have neither.
  officialNumber?: string;
  officialMark?: string; // the number myDATA gave it
  notes: string;
}
export type ActivityType = 'note' | 'call' | 'meeting' | 'email' | 'message';
export interface Activity {
  id: string;
  contactId: string;
  type: ActivityType;
  text: string;
  date: string;
  byId: string;
  byName: string;
  createdAt?: Timestamp | null;
}
export interface Lead { id: string; name: string; email: string; phone: string; message: string; createdAt?: Timestamp | null }
export interface PublicForm { orgName: string; enabled: boolean; intro: string; thanks: string }

export interface Collections {
  contacts: Contact;
  companies: Company;
  tasks: Task;
  deals: Deal;
  appointments: Appointment;
  sales: Sale;
}
export type CollectionName = keyof Collections;
export const COLLECTIONS: CollectionName[] = ['contacts', 'companies', 'tasks', 'deals', 'appointments', 'sales'];

/** Kept in the data as written here, and shown in the reader's language. */
export const SOURCES = ['Referral', 'Website', 'Walk-in', 'Phone', 'Social media', 'Advert', 'Other'] as const;
export const DEFAULT_ORG: Omit<Org, 'id' | 'name' | 'ownerId'> = {
  currency: 'EUR',
  taxRate: 0,
  details: '',
  quietDays: 30,
  openHour: 8,
  closeHour: 20,
  stages: [
    { id: 'new', name: 'New' },
    { id: 'talking', name: 'Talking' },
    { id: 'quoted', name: 'Quoted' },
    { id: 'agreeing', name: 'Agreeing terms' },
  ],
  customFields: [],
  templates: [
    { id: 'checkin', name: 'Check in', text: 'Hello {name}, it has been a while. Is there anything we can help you with? {business}' },
    { id: 'thanks', name: 'Thank you', text: 'Hello {name}, thank you for choosing {business}.' },
  ],
};
