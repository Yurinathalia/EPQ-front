import { Injectable, OnDestroy } from '@angular/core';
import { BehaviorSubject, Observable, Subject } from 'rxjs';

export type SocketState = 'inactivo' | 'reconectando' | 'conectado';

const TOKEN_KEY = 'epq_access_token';

/**
 * WebSocket nativo contra `/ws/notifications`.
 *
 * El navegador no permite enviar cabeceras `Authorization` al abrir un
 * WebSocket, por eso el JWT viaja en el query param `token` y el backend lo
 * valida en el handshake. El servidor solo manda
 * `{"type":"notifications-changed"}`; la lista se recarga por HTTP.
 */
@Injectable({ providedIn: 'root' })
export class NotificationSocketService implements OnDestroy {

  private readonly base = 'http://localhost:8080';

  /**
   * Tras varios fallos seguidos se deja de reintentar: si el token vencio o
   * el servidor esta caido, no tiene sentido golpearlo cada 30 s. El panel
   * sigue funcionando con el refresco por HTTP de cada minuto y se reconecta
   * al volver a iniciar sesion (el componente se recrea).
   */
  private static readonly MAX_INTENTOS = 10;

  private readonly cambios = new Subject<void>();
  private readonly estadoActual = new BehaviorSubject<SocketState>('inactivo');

  private socket?: WebSocket;
  private temporizador?: ReturnType<typeof setTimeout>;
  private intentos = 0;
  private cerradoManualmente = true;

  onCambio(): Observable<void> {
    return this.cambios.asObservable();
  }

  estado(): Observable<SocketState> {
    return this.estadoActual.asObservable();
  }

  conectar(): void {
    if (typeof window === 'undefined' || typeof WebSocket === 'undefined') {
      this.estadoActual.next('inactivo');
      return;
    }

    const token = this.token();
    if (!token) {
      this.estadoActual.next('inactivo');
      return;
    }

    if (this.socket
        && (this.socket.readyState === WebSocket.OPEN
            || this.socket.readyState === WebSocket.CONNECTING)) {
      return;
    }

    this.cerradoManualmente = false;
    const url = `${this.base.replace(/^http/, 'ws')}/ws/notifications`
      + `?token=${encodeURIComponent(token)}`;

    let socket: WebSocket;
    try {
      socket = new WebSocket(url);
    } catch {
      this.programarReconexion();
      return;
    }

    this.socket = socket;
    this.estadoActual.next('reconectando');

    socket.onopen = () => {
      this.intentos = 0;
      this.estadoActual.next('conectado');
    };

    socket.onmessage = (evento: MessageEvent) => {
      try {
        const dato = JSON.parse(evento.data as string);
        if (dato?.type === 'notifications-changed') {
          this.cambios.next();
        }
      } catch {
        // mensaje que no es JSON: se ignora
      }
    };

    socket.onerror = () => {
      // `onclose` se encarga de la reconexion
    };

    socket.onclose = () => {
      if (this.socket === socket) {
        this.socket = undefined;
      }
      if (!this.cerradoManualmente) {
        this.programarReconexion();
      }
    };
  }

  desconectar(): void {
    this.cerradoManualmente = true;
    this.intentos = 0;
    if (this.temporizador) {
      clearTimeout(this.temporizador);
      this.temporizador = undefined;
    }

    const socket = this.socket;
    this.socket = undefined;
    if (socket) {
      socket.onclose = null;
      try {
        socket.close(1000, 'componente destruido');
      } catch {
        // ya estaba cerrado
      }
    }
    this.estadoActual.next('inactivo');
  }

  ngOnDestroy(): void {
    this.desconectar();
  }

  private programarReconexion(): void {
    if (this.cerradoManualmente || !this.token()) {
      this.estadoActual.next('inactivo');
      return;
    }
    if (this.temporizador) {
      clearTimeout(this.temporizador);
    }

    if (this.intentos >= NotificationSocketService.MAX_INTENTOS) {
      this.estadoActual.next('inactivo');
      return;
    }

    this.estadoActual.next('reconectando');
    const espera = Math.min(30_000, 2_000 * 2 ** Math.min(this.intentos, 4));
    this.intentos += 1;
    this.temporizador = setTimeout(() => {
      this.temporizador = undefined;
      this.conectar();
    }, espera);
  }

  private token(): string | null {
    if (typeof localStorage === 'undefined') {
      return null;
    }
    try {
      return localStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  }
}
