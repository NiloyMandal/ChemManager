export type Student = {
  id: number;
  name: string;
  roll: string;
  batch: string;
  phone: string;
  email: string;
  feeStatus: string;
  attendance: string;
};

export type ClassItem = {
  time: string;
  subject: string;
  batch: string;
  teacher: string;
  room: string;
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
  due_date: string;
  created_at: string;
};
