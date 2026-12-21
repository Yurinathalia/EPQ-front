import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import { Statistics } from '../models/statistics.model';

export type StatisticsOverview = Statistics;

@Injectable({
  providedIn: 'root'
})
export class StatisticsService {
  private readonly apiUrl = 'http://localhost:8080/api/statistics';

  constructor(private http: HttpClient) {}

  getDashboardStatistics(): Observable<Statistics> {
    return this.http.get<Statistics>(`${this.apiUrl}/overview`);
  }

  getOverview(): Observable<StatisticsOverview> {
    return this.getDashboardStatistics();
  }

  getEmployeeCountsByDependency(): Observable<Record<string, number>> {
    return this.http.get<Record<string, number>>(`${this.apiUrl}/employees-by-dependency`);
  }
}
