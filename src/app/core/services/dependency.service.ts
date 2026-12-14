import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Dependency } from '../models/dependency.model';
import { DependencyParent } from '../models/dependency-parent.model';

@Injectable({ providedIn: 'root' })
export class DependencyService {
  private readonly apiUrl = 'http://localhost:8080/api/dependencies';

  constructor(private readonly http: HttpClient) {}

  getAll(): Observable<Dependency[]> {
    return this.http.get<Dependency[]>(this.apiUrl);
  }

  getParents(): Observable<DependencyParent[]> {
    return this.http.get<DependencyParent[]>(`${this.apiUrl}/roots`);
  }

  getById(id: number): Observable<Dependency> {
    return this.http.get<Dependency>(`${this.apiUrl}/${id}`);
  }
}
