import { Component, ElementRef, HostListener, ViewChild } from '@angular/core';
import { Router } from '@angular/router';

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
  showDependencies = false;

  @ViewChild('dependencyContainer')
  private dependencyContainer?: ElementRef<HTMLElement>;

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

  constructor(private router: Router) {
    this.leerUsuario();
  }

  isNavigationActive(section: NavigationSection): boolean {
    const currentRoute = this.router.url.split(/[?#]/)[0];
    return this.sectionRoutes[section].some(
      route => currentRoute === route || currentRoute.startsWith(`${route}/`)
    );
  }

  toggleDependencies(event?: MouseEvent): void {
    event?.stopPropagation();
    this.showDependencies = !this.showDependencies;
  }

  closeDependencies(): void {
    this.showDependencies = false;
  }

  @HostListener('document:click', ['$event'])
  closeDependenciesOnOutsideClick(event: MouseEvent): void {
    if (!this.dependencyContainer?.nativeElement.contains(event.target as Node)) {
      this.closeDependencies();
    }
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

  /** Lee el nombre de usuario del token JWT ya guardado por AuthService. */
  private leerUsuario(): void {
    try {
      if (typeof localStorage === 'undefined') return;

      const token = localStorage.getItem('epq_access_token');
      if (!token) return;

      const payload = token.split('.')[1];
      if (!payload) return;

      const normalizado = payload.replace(/-/g, '+').replace(/_/g, '/');
      const relleno = '='.repeat((4 - (normalizado.length % 4)) % 4);
      const datos = JSON.parse(atob(normalizado + relleno));

      this.usuario = datos.username ?? datos.sub ?? 'Mi cuenta';
    } catch {
      this.usuario = 'Mi cuenta';
    }
  }
}
