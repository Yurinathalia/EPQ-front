export interface Birthday {
  employeeId?: number;
  id?: number;
  documentNumber: string;
  firstName: string;
  lastName: string;
  fullName?: string;
  dependencyName: string;
  birthDate: string;
  personalEmail?: string | null;
  institutionalEmail?: string | null;
  phone?: string | null;
  nextBirthday?: string;
  notificationSent?: boolean;
}