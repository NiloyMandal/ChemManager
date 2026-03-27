export type Student = {
  id: number;
  name: string;
  roll: string; // Keep for compatibility with existing UI if needed, but we'll map roll_number to it
  batch: string; // maps to class_name
  phone: string;
  email: string;
  feeStatus: string;
  attendance: string;
  class_id: number | null;
  class_name: string | null;
  roll_number: string | null;
  parent_id: number | null;
  parent_name: string | null;
  parent_email: string | null;
  parent_phone: string | null;
};

export type ClassItem = {
  id?: number;
  time: string;
  subject: string;
  batch: string;
  teacher: string;
  room: string;
  meeting_link: string;
};

export type FeeRecord = {
  id: number;
  name: string;
  roll: string;
  amount: number;
  paid: number;
  due: number;
  status: string;
  lastPayment: string;
};

// Backend Response Type
export type BackendFee = {
  fee_id: number;
  student_id: number;
  student_name: string;
  total_amount: number;
  paid_amount: number;
  status: string;
  is_overdue: boolean;
  due_date: string;
  created_at: string;
};

export type Batch = {
  id: number;
  class_name: string;
  session_link?: string;
  scheduled_datetime?: string;
};
