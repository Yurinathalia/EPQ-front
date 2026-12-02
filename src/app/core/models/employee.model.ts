export interface Employee {

  id: number;

  documentType: string;

  documentNumber: string;

  firstName: string;

  middleName: string;

  lastName: string;

  secondLastName: string;

  fullName: string;

  age: number;

  sex: string;

  birthDate: string;

  address: string;

  city: string;

  phone: string;

  personalEmail: string;

  institutionalEmail: string;

  jobTitle: string;

  dependencyId?: number | null;

  dependencyName?: string;

  dependency?: string | {
    name?: string;
    dependencyName?: string;
  };

  dependencia?: string | {
    nombre?: string;
    name?: string;
  };

  photoUrl: string;

  employmentStatus: string;

  hireDate: string;

  endDate: string;

  accountNumber: string;

  contractType: string;

  eps: string | null;

  salary: number;

}
