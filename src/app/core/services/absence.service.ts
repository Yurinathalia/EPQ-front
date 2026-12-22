import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';

import { Observable } from 'rxjs';

import { EmployeeAbsence } from '../models/employee-absence.model';

export interface EmployeeAbsencePayload {
  employeeId: number;
  absenceType: string;
  startDate: string;
  endDate: string;
  daysCount: number;
  status: string;
  generalNote?: string;
  supportDocument?: string;
}

@Injectable({
  providedIn: 'root'
})
export class AbsenceService {
  private readonly apiUrl = 'http://localhost:8080/api/employee-absences';

  constructor(private http: HttpClient) {}

  getAll(): Observable<EmployeeAbsence[]> {
    return this.http.get<EmployeeAbsence[]>(this.apiUrl);
  }

  getByEmployee(employeeId: number): Observable<EmployeeAbsence[]> {
    return this.http.get<EmployeeAbsence[]>(`${this.apiUrl}/employee/${employeeId}`);
  }

  create(absence: EmployeeAbsencePayload): Observable<EmployeeAbsence> {
    return this.http.post<EmployeeAbsence>(this.apiUrl, absence);
  }

  save(absence: EmployeeAbsencePayload): Observable<EmployeeAbsence> {
    return this.create(absence);
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }
}
