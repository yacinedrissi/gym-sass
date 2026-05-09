export type Role = 'SUPER_ADMIN' | 'GYM_OWNER' | 'GYM_STAFF' | 'TRAINER' | 'MEMBER';

export interface UserSummary {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  tenantId: string | null;
  tenantName: string | null;
  roles: Role[];
  photoUrl?: string;
  preferredTheme?: string | null;
  preferredAccent?: string | null;
  preferredLang?: string | null;
}

export interface TokenResponse {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  expiresIn: number;
  user: UserSummary;
}

export interface User {
  id: string;
  email: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
  tenantId?: string;
  roles: Role[];
  enabled: boolean;
  emailVerified: boolean;
  lastLoginAt?: string;
  createdAt: string;
  photoUrl?: string;
}

export interface Member {
  id: string;
  memberCode: string;
  firstName: string;
  lastName: string;
  email?: string;
  phone?: string;
  dateOfBirth?: string;
  gender?: 'MALE' | 'FEMALE' | 'OTHER' | 'PREFER_NOT_TO_SAY';
  address?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  notes?: string;
  photoUrl?: string;
  status: 'ACTIVE' | 'INACTIVE' | 'SUSPENDED' | 'CANCELLED';
  joinedAt: string;
}

export interface MembershipPlan {
  id: string;
  name: string;
  description?: string;
  price: number;
  currency: string;
  billingInterval: 'DAY' | 'WEEK' | 'MONTH' | 'YEAR';
  intervalCount: number;
  trialDays: number;
  stripePriceId?: string;
  active: boolean;
}

export interface Subscription {
  id: string;
  memberId: string;
  planId: string;
  status: string;
  startDate: string;
  endDate?: string;
  cancelAtPeriodEnd: boolean;
}

export type InvoiceStatus = 'DRAFT' | 'OPEN' | 'PAID' | 'PARTIALLY_PAID' | 'VOID' | 'UNCOLLECTIBLE';
export type InvoiceSource = 'MANUAL' | 'STRIPE_AUTO';
export type PaymentMethod = 'CASH' | 'BANK_TRANSFER' | 'CARD' | 'CHECK' | 'OTHER';

export interface InvoiceLineItem {
  id?: string;
  position?: number;
  description: string;
  quantity: number;
  unitPrice: number;
  taxRate?: number;
  lineSubtotal?: number;
  lineTax?: number;
  lineTotal?: number;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  memberId: string;
  subscriptionId?: string;
  billedToName?: string;
  billedToEmail?: string;
  billedToAddress?: string;
  billedToTaxId?: string;
  subtotal: number;
  tax: number;
  discount: number;
  total: number;
  amountPaid: number;
  currency: string;
  status: InvoiceStatus;
  source: InvoiceSource;
  paymentMethod?: PaymentMethod;
  issuedAt: string;
  dueAt?: string;
  paidAt?: string;
  notes?: string;
  terms?: string;
  locale: 'en' | 'fr' | 'ar';
  lineItems: InvoiceLineItem[];
}

export interface Page<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
}

export interface MemberStats {
  active: number;
  inactive: number;
  suspended: number;
  total: number;
}
