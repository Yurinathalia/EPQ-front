import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export type NotificationKind = 'ABSENCE' | 'ACTIVITY' | 'BIRTHDAY';

/**
 * Notificacion resuelta por el backend en `GET /api/notifications`.
 * `id` es la clave estable (p. ej. `activity-12`) que se usa para marcarla
 * como leida o descartarla.
 */
export interface AppNotification {
  id: string;
  kind: NotificationKind;
  title: string;
  detail: string;
  date: string;
  expiresAt?: string;
  icon: string;
  href?: string;
  /** Estado de origen (actividad o ausencia), en crudo: IN_PROGRESS, COMPLETED... */
  status?: string | null;
  read: boolean;
}

/**
 * Cliente del panel de la campanita.
 *
 * El backend es la unica fuente de verdad: arma la lista (actividades,
 * ausencias y cumpleanos), aplica el vencimiento y guarda por usuario el
 * estado de leida/descartada en la tabla `notification_state`.
 */
@Injectable({ providedIn: 'root' })
export class NotificationService {

  private readonly base = 'http://localhost:8080';
  private readonly url = `${this.base}/api/notifications`;

  constructor(private readonly http: HttpClient) {}

  cargar(): Observable<AppNotification[]> {
    return this.http.get<AppNotification[]>(this.url);
  }

  marcarLeida(id: string): Observable<AppNotification[]> {
    return this.http.post<AppNotification[]>(
      `${this.url}/${encodeURIComponent(id)}/read`, {});
  }

  marcarTodasLeidas(): Observable<AppNotification[]> {
    return this.http.post<AppNotification[]>(`${this.url}/read-all`, {});
  }

  descartar(id: string): Observable<AppNotification[]> {
    return this.http.delete<AppNotification[]>(
      `${this.url}/${encodeURIComponent(id)}`);
  }

  /** Borra de una vez todas las notificaciones visibles del usuario. */
  descartarTodas(): Observable<AppNotification[]> {
    return this.http.delete<AppNotification[]>(this.url);
  }
}
