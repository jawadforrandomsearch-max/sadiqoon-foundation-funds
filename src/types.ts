/**
 * Sadiqoon Foundation Types Definition
 */

export interface Donation {
  id: string;
  donorName: string;
  amount: number;
  date: string;
  notes?: string;
  paymentMethod?: string; // bank transfer, cash, etc.
}

export interface Disbursement {
  id: string;
  amount: number;
  date: string;
  purpose: string; // school tuition fees, books, transport, etc.
  notes?: string;
  recipientName: string; // ONLY visible to admin; censored in public-facing view
}

export interface DatabaseState {
  donations: Donation[];
  disbursements: Disbursement[];
  adminPin: string;
}
