import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Birthday } from '../models/birthday.model';

export interface BirthdayTemplate {
  id?: number;
  name: string;
  message: string;
  imageUrl?: string | null;
  active?: boolean;
  isDefault?: boolean;
}

export interface BirthdaySettings {
  id?: number;
  sendMode: 'MANUAL' | 'AUTO';
  selectionMode: 'MANUAL' | 'RANDOM';
  defaultTemplateId?: number | null;
}

@Injectable({ providedIn: 'root' })
export class BirthdayService {
  private readonly apiUrl = 'http://localhost:8080/api/birthdays';

  constructor(private http: HttpClient) {}

  getBirthdaysByMonth(month: number): Observable<Birthday[]> {
    return this.http.get<Birthday[]>(`${this.apiUrl}/month/${month}`);
  }

  getUpcoming(days = 7): Observable<Birthday[]> {
    return this.http.get<Birthday[]>(`${this.apiUrl}/upcoming?days=${days}`);
  }

  sendToday(force = false): Observable<any> {
    return this.http.post(`${this.apiUrl}/send-today?force=${force}`, {});
  }

  sendTest(employeeId: number, templateId?: number): Observable<any> {
    const q = templateId ? `?templateId=${templateId}` : '';
    return this.http.post(`${this.apiUrl}/send-test/${employeeId}${q}`, {});
  }

  getHistory(): Observable<any[]> {
    return this.http.get<any[]>(`${this.apiUrl}/history`);
  }

  getTemplates(): Observable<BirthdayTemplate[]> {
    return this.http.get<BirthdayTemplate[]>(`${this.apiUrl}/templates`);
  }

  getTemplate(id: number): Observable<BirthdayTemplate> {
    return this.http.get<BirthdayTemplate>(`${this.apiUrl}/templates/${id}`);
  }

  createTemplate(template: BirthdayTemplate): Observable<BirthdayTemplate> {
    return this.http.post<BirthdayTemplate>(`${this.apiUrl}/templates`, template);
  }

  updateTemplate(id: number, template: BirthdayTemplate): Observable<BirthdayTemplate> {
    return this.http.put<BirthdayTemplate>(`${this.apiUrl}/templates/${id}`, template);
  }

  deleteTemplate(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/templates/${id}`);
  }

  getSettings(): Observable<BirthdaySettings> {
    return this.http.get<BirthdaySettings>(`${this.apiUrl}/settings`);
  }

  saveSettings(settings: BirthdaySettings): Observable<BirthdaySettings> {
    return this.http.put<BirthdaySettings>(`${this.apiUrl}/settings`, settings);
  }

  previewMessage(employeeId: number, templateId?: number): Observable<any> {
    const q = templateId ? `?templateId=${templateId}` : '';
    return this.http.get(`${this.apiUrl}/preview/${employeeId}${q}`);
  }

  cancelSend(logId: number): Observable<any> {
    return this.http.post(`${this.apiUrl}/cancel/${logId}`, {});
  }

  sendNow(employeeId: number, templateId?: number): Observable<any> {
    const q = templateId ? `?templateId=${templateId}` : '';
    return this.http.post(`${this.apiUrl}/send-now/${employeeId}${q}`, {});
  }
}