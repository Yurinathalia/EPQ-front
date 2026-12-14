import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';

/**
 * Estado de UI compartido entre componentes del layout.
 *
 * Hoy solo expone si el panel de notificaciones esta abierto, para que el
 * aviso flotante de cumpleanos se aparte mientras el panel esta visible y no
 * se solapen dos capas flotantes en la esquina superior/inferior derecha.
 */
@Injectable({ providedIn: 'root' })
export class UiStateService {
  private readonly panelNotificaciones = new BehaviorSubject<boolean>(false);

  readonly panelNotificacionesAbierto$: Observable<boolean> =
    this.panelNotificaciones.asObservable();

  setPanelNotificacionesAbierto(abierto: boolean): void {
    if (this.panelNotificaciones.value !== abierto) {
      this.panelNotificaciones.next(abierto);
    }
  }
}
