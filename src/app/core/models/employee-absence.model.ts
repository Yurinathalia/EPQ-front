export interface EmployeeAbsence {
  id: number;
  employeeId: number;
  employeeName?: string;
  employeeLastName?: string;
  documentNumber?: string;
  absenceType: string;
  startDate: string;
  endDate: string;
  daysCount: number;
  status: string;
  generalNote?: string;
  supportDocument?: string;
  registeredAt?: string;
}
