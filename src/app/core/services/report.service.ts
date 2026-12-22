import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class ReportsService {

  private apiUrl =
    'http://localhost:8080/api/v1/reports';

  constructor(
    private http: HttpClient
  ) {}

  // EMPLEADOS
  getEmployees(): Observable<unknown> {

    return this.http.get(
      `${this.apiUrl}/employees`
    );

  }

  // DEPENDENCIAS
  getDependencies(): Observable<unknown> {

    return this.http.get(
      `${this.apiUrl}/dependencies`
    );

  }

  // ACTIVIDADES
  getActivities(): Observable<unknown> {

    return this.http.get(
      `${this.apiUrl}/activities`
    );

  }

  // AUSENCIAS
  getAbsences(): Observable<unknown> {

    return this.http.get(
      `${this.apiUrl}/absences`
    );

  }

}
