import { Component, ElementRef, HostListener, ViewChild } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';
import { AuthService } from './core/services/auth.service';

type NavigationSection =
  | 'dashboard'
  | 'employees'
  | 'dependencies'
  | 'activities'
  | 'absences'
  | 'history'
  | 'statistics'
  | 'reports'
  | 'birthdays'
  | 'birthdayTemplates';

@Component({
  selector: 'app-root',
  standalone: false,
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss'
})
export class AppComponent {
  title = 'front-epq';
  usuario = 'Mi cuenta';
  usuarioRol = '';
  showDependencies = false;
  showUserMenu = false;

  @ViewChild('dependencyContainer')
  private dependencyContainer?: ElementRef<HTMLElement>;

  @ViewChild('userMenuContainer')
  private userMenuContainer?: ElementRef<HTMLElement>;

  private readonly titulos: Record<string, string> = {
    '/dashboard': 'Panel principal',
    '/employees': 'Empleados',
    '/dependencies': 'Dependencias',
    '/activities': 'Actividades',
    '/activity-form': 'Nueva actividad',
    '/absences': 'Ausencias',
    '/absence-form': 'Nueva ausencia',
    '/history': 'Historial',
    '/statistics': 'Estadísticas',
    '/reports': 'Informes',
    '/birthdays': 'Cumpleaños',
    '/birthday-templates': 'Plantillas',
    '/birthday-template-form': 'Nueva plantilla'
  };

  private readonly sectionRoutes: Record<NavigationSection, string[]> = {
    dashboard: ['/dashboard'],
    employees: ['/employees'],
    dependencies: ['/dependencies', '/dependency-detail'],
    activities: ['/activities', '/activity-form', '/activity-detail'],
    absences: ['/absences', '/absence-form'],
    history: ['/history'],
    statistics: ['/statistics'],
    reports: ['/reports'],
    birthdays: ['/birthdays'],
    birthdayTemplates: ['/birthday-templates', '/birthday-template-form']
  };

  constructor(
    private router: Router,
    private authService: AuthService
  ) {
    this.leerUsuario();
    this.router.events
      .pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd))
      .subscribe(() => this.leerUsuario());
  }

  isNavigationActive(section: NavigationSection): boolean {
    const currentRoute = this.router.url.split(/[?#]/)[0];
    return this.sectionRoutes[section].some(
      route => currentRoute === route || currentRoute.startsWith(`${route}/`)
    );
  }

  toggleDependencies(): void {
    this.showDependencies = !this.showDependencies;
  }

  closeDependencies(): void {
    this.showDependencies = false;
  }

  toggleUserMenu(): void {
    this.showUserMenu = !this.showUserMenu;
  }

  closeUserMenu(): void {
    this.showUserMenu = false;
  }

  cerrarSesion(): void {
    this.closeUserMenu();
    this.authService.logout();
    this.router.navigate(['/login']);
  }

  @HostListener('document:click', ['$event'])
  closeMenusOnOutsideClick(event: MouseEvent): void {
    const target = event.target as Node;
    if (!this.dependencyContainer?.nativeElement.contains(target)) {
      this.closeDependencies();
    }
    if (!this.userMenuContainer?.nativeElement.contains(target)) {
      this.closeUserMenu();
    }
  }

  @HostListener('document:keydown.escape')
  closeMenusOnEscape(): void {
    this.closeDependencies();
    this.closeUserMenu();
  }

  get isLoginRoute(): boolean {
    return this.router.url.split('?')[0] === '/login';
  }

  get isBirthdayTemplatesRoute(): boolean {
    const ruta = this.router.url.split('?')[0];
    return ruta === '/birthday-templates' || ruta === '/birthday-template-form';
  }

  get tituloPagina(): string {
    const ruta = this.router.url.split('?')[0];
    if (this.titulos[ruta]) return this.titulos[ruta];
    if (ruta.startsWith('/dependency-detail/')) return 'Detalle de dependencia';
    if (ruta.startsWith('/activity-detail/')) return 'Detalle de actividad';
    return 'Panel principal';
  }

  /** Lee el nombre de usuario y rol del token JWT ya guardado por AuthService. */
  private leerUsuario(): void {
    try {
      if (typeof localStorage === 'undefined') return;

      const token = localStorage.getItem('epq_access_token');
      if (!token) {
        this.usuario = 'Mi cuenta';
        this.usuarioRol = '';
        return;
      }

      const payload = token.split('.')[1];
      if (!payload) return;

      const normalizado = payload.replace(/-/g, '+').replace(/_/g, '/');
      const relleno = '='.repeat((4 - (normalizado.length % 4)) % 4);
      const datos = JSON.parse(atob(normalizado + relleno));

      this.usuario = datos.username ?? datos.sub ?? datos.email ?? 'Mi cuenta';
      this.usuarioRol = datos.role ?? '';
    } catch {
      this.usuario = 'Mi cuenta';
      this.usuarioRol = '';
    }
  }
}
