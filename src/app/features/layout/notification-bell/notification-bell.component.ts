import {
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  OnInit,
  ViewChild
} from '@angular/core';
import { Subscription } from 'rxjs';

import {
  AppNotification,
  NotificationService
} from '../../../core/services/notification.service';
import { NotificationSocketService } from '../../../core/services/notification-socket.service';
import { UiStateService } from '../../../core/services/ui-state.service';

@Component({
  selector: 'app-notification-bell',
  standalone: false,
  templateUrl: './notification-bell.component.html',
  styleUrl: './notification-bell.component.scss'
})
export class NotificationBellComponent implements OnInit, OnDestroy {

  notificaciones: AppNotification[] = [];
  abierto = false;
  cargando = false;

  /** Hay WebSocket abierto: el panel se refresca al instante. */
  enVivo = false;

  /** Hay un borrado masivo en curso. */
  borrando = false;

  /** Aviso visible si el borrado no llego a completarse. */
  errorBorrado = '';

  /** Estado de origen -> etiqueta y tono visual del badge. */
  private readonly estados: Record<string, { etiqueta: string; tono: string }> = {
    DRAFT: { etiqueta: 'Borrador', tono: 'is-draft' },
    PLANNED: { etiqueta: 'Programada', tono: 'is-planned' },
    IN_PROGRESS: { etiqueta: 'En curso', tono: 'is-progress' },
    COMPLETED: { etiqueta: 'Finalizada', tono: 'is-completed' },
    CANCELLED: { etiqueta: 'Cancelada', tono: 'is-cancelled' },
    REPORTED: { etiqueta: 'Reportada', tono: 'is-reported' },
    APPROVED: { etiqueta: 'Aprobada', tono: 'is-completed' },
    REJECTED: { etiqueta: 'Rechazada', tono: 'is-cancelled' }
  };

  /** Ids con una eliminacion en curso (deshabilita su boton). */
  readonly descartando = new Set<string>();
  private readonly sub = new Subscription();
  private temporizador?: ReturnType<typeof setInterval>;
  private pendiente = false;
  private overflowPrevio = '';

  /** Dialogo propio de confirmacion (sustituye al confirm nativo del navegador). */
  @ViewChild('dialogoBorrado')
  private dialogo?: ElementRef<HTMLDialogElement>;

  @ViewChild('botonBorrar')
  private botonBorrar?: ElementRef<HTMLButtonElement>;

  constructor(
    private readonly service: NotificationService,
    private readonly socket: NotificationSocketService,
    private readonly uiState: UiStateService,
    private readonly elemento: ElementRef<HTMLElement>
  ) {}

  ngOnInit(): void {
    // Sin sesion no se consultan endpoints protegidos (evita 401 en consola).
    if (!this.hasSession()) {
      return;
    }

    this.cargar();

    this.sub.add(this.socket.onCambio().subscribe(() => this.cargar()));
    this.sub.add(this.socket.estado().subscribe((estado) => {
      this.enVivo = estado === 'conectado';
    }));
    this.socket.conectar();

    // Respaldo: aunque el socket se caiga, tambien refresca cada minuto
    // (y asi se aplica el vencimiento sin esperar a un evento).
    this.temporizador = setInterval(() => this.cargar(), 60_000);
  }

  ngOnDestroy(): void {
    if (this.temporizador) {
      clearInterval(this.temporizador);
      this.temporizador = undefined;
    }
    this.sub.unsubscribe();
    this.socket.desconectar();
    this.uiState.setPanelNotificacionesAbierto(false);
  }

  /** Notificaciones sin leer segun el backend (persistido por usuario). */
  get noLeidas(): number {
    return this.notificaciones.filter((n) => !n.read).length;
  }

  toggle(): void {
    this.setAbierto(!this.abierto);
    if (this.abierto) {
      this.cargar();
    }
  }

  private setAbierto(abierto: boolean): void {
    this.abierto = abierto;
    this.uiState.setPanelNotificacionesAbierto(abierto);
  }

  @HostListener('document:click', ['$event'])
  cerrarSiFuera(event: MouseEvent): void {
    if (!this.elemento.nativeElement.contains(event.target as Node)) {
      this.setAbierto(false);
    }
  }

  /** Escape cierra el panel (patron habitual de popovers). */
  @HostListener('document:keydown.escape')
  cerrarConEscape(): void {
    if (this.abierto) {
      this.setAbierto(false);
    }
  }

  @HostListener('document:visibilitychange')
  alVolverVisible(): void {
    if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
      this.cargar();
    }
  }

  cargar(): void {
    if (this.cargando) {
      this.pendiente = true;
      return;
    }

    this.cargando = true;
    this.service.cargar().subscribe({
      next: (items) => {
        this.notificaciones = items ?? [];
        this.finalizarCarga();
      },
      error: () => {
        // se conserva la ultima lista buena
        this.finalizarCarga();
      }
    });
  }

  /** Al abrir una notificacion se marca como leida en el backend. */
  abrir(notificacion: AppNotification): void {
    this.setAbierto(false);
    if (notificacion.read) {
      return;
    }
    this.service.marcarLeida(notificacion.id).subscribe({
      next: (items) => { this.notificaciones = items ?? []; },
      error: () => this.cargar()
    });
  }

  marcarLeidas(): void {
    if (this.noLeidas === 0) {
      return;
    }
    this.service.marcarTodasLeidas().subscribe({
      next: (items) => { this.notificaciones = items ?? []; },
      error: () => this.cargar()
    });
  }

  descartar(notificacion: AppNotification, event: Event): void {
    event.preventDefault();
    event.stopPropagation();

    if (this.descartando.has(notificacion.id)) {
      return;
    }

    this.descartando.add(notificacion.id);
    this.service.descartar(notificacion.id).subscribe({
      next: (items) => {
        this.notificaciones = items ?? [];
        this.descartando.delete(notificacion.id);
      },
      error: () => {
        this.descartando.delete(notificacion.id);
        this.cargar();
      }
    });
  }

  /** Abre el dialogo de confirmacion (un modal propio, no el del navegador). */
  pedirConfirmacion(): void {
    if (this.borrando || this.notificaciones.length === 0) {
      return;
    }

    const dialogo = this.dialogo?.nativeElement;
    if (!dialogo || dialogo.open) {
      return;
    }

    this.errorBorrado = '';

    if (typeof dialogo.showModal === 'function') {
      dialogo.showModal();
    } else {
      // Navegadores muy antiguos: al menos se muestra el bloque.
      dialogo.setAttribute('open', '');
    }

    if (typeof document !== 'undefined') {
      this.overflowPrevio = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
    }
  }

  /** Cierra el dialogo sin borrar nada. */
  cancelarBorrado(): void {
    const dialogo = this.dialogo?.nativeElement;
    if (!dialogo) {
      return;
    }
    if (typeof dialogo.close === 'function') {
      dialogo.close();
    } else {
      dialogo.removeAttribute('open');
      this.alCerrarDialogo();
    }
  }

  /** El usuario confirma: cierra el dialogo y borra todas. */
  confirmarBorrado(): void {
    this.cancelarBorrado();
    this.borrarTodas();
  }

  /** Se dispara al cerrar el dialogo (boton, Esc o clic en el fondo). */
  alCerrarDialogo(): void {
    if (typeof document !== 'undefined') {
      document.body.style.overflow = this.overflowPrevio;
    }
    this.botonBorrar?.nativeElement.focus({ preventScroll: true });
  }

  /** Clic en el fondo oscuro: se comporta como cancelar. */
  clicFueraDialogo(evento: MouseEvent): void {
    if (evento.target === this.dialogo?.nativeElement) {
      this.cancelarBorrado();
    }
  }

  /** Borra todas las notificaciones visibles del usuario (persistido en BD). */
  borrarTodas(): void {
    if (this.borrando || this.notificaciones.length === 0) {
      return;
    }

    this.borrando = true;
    this.errorBorrado = '';
    this.service.descartarTodas().subscribe({
      next: (items) => {
        this.notificaciones = items ?? [];
        this.borrando = false;
      },
      error: () => {
        this.borrando = false;
        this.errorBorrado = 'No se pudieron borrar las notificaciones. Inténtalo de nuevo.';
        this.cargar();
      }
    });
  }

  /** Etiqueta legible del estado de origen (actividades y ausencias). */
  estadoEtiqueta(notificacion: AppNotification): string {
    return this.estadoDe(notificacion)?.etiqueta ?? '';
  }

  /** Clase visual del badge segun el estado. */
  estadoClase(notificacion: AppNotification): string {
    return this.estadoDe(notificacion)?.tono ?? '';
  }

  /**
   * Fecha legible y accionable: "Hoy", "Mañana", "En 5 días" o "15 dic".
   * La hora solo se muestra cuando es distinta de medianoche (las fechas de
   * cumpleaños vienen a las 00:00 y no aportan informacion).
   */
  fechaNotificacion(notificacion: AppNotification): string {
    if (!notificacion.date) {
      return '';
    }

    const fecha = new Date(notificacion.date);
    if (isNaN(fecha.getTime())) {
      return '';
    }

    const inicioHoy = new Date();
    inicioHoy.setHours(0, 0, 0, 0);
    const inicioFecha = new Date(fecha);
    inicioFecha.setHours(0, 0, 0, 0);

    const dias = Math.round((inicioFecha.getTime() - inicioHoy.getTime()) / 86_400_000);

    let etiqueta: string;
    if (dias === 0) {
      etiqueta = 'Hoy';
    } else if (dias === 1) {
      etiqueta = 'Mañana';
    } else if (dias === -1) {
      etiqueta = 'Ayer';
    } else if (dias > 1 && dias <= 7) {
      etiqueta = `En ${dias} días`;
    } else {
      etiqueta = fecha
        .toLocaleDateString('es-CO', { day: 'numeric', month: 'short' })
        .replace(/\s+de\s+/, ' ');
    }

    if (fecha.getHours() === 0 && fecha.getMinutes() === 0) {
      return etiqueta;
    }

    const hora = fecha.toLocaleTimeString('es-CO', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    });
    return `${etiqueta} · ${hora}`;
  }

  private estadoDe(notificacion: AppNotification) {
    const clave = notificacion.status?.trim().toUpperCase();
    return clave ? this.estados[clave] : undefined;
  }

  trackByKey(_indice: number, notificacion: AppNotification): string {
    return notificacion.id;
  }

  private finalizarCarga(): void {
    this.cargando = false;
    if (this.pendiente) {
      this.pendiente = false;
      this.cargar();
    }
  }

  private hasSession(): boolean {
    try {
      return typeof localStorage !== 'undefined' && !!localStorage.getItem('epq_access_token');
    } catch {
      return false;
    }
  }
}
