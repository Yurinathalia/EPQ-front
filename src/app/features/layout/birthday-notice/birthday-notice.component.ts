import { Component, Input, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { BirthdayService, BirthdaySettings } from '../../../core/services/birthday.service';
import { Birthday } from '../../../core/models/birthday.model';

@Component({
  selector: 'app-birthday-notice',
  standalone: false,
  templateUrl: './birthday-notice.component.html',
  styleUrl: './birthday-notice.component.scss'
})
export class BirthdayNoticeComponent implements OnInit {
  /** 'floating' = nube abajo a la derecha; 'banner' = rectángulo amplio */
  @Input() variant: 'floating' | 'banner' = 'floating';
  @Input() closable = true;

  birthdays: Birthday[] = [];
  visible = true;
  loading = true;
  sendMode: 'MANUAL' | 'AUTO' = 'MANUAL';

  constructor(
    private birthdayService: BirthdayService,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.birthdayService.getSettings().subscribe({
      next: (s: BirthdaySettings) => { this.sendMode = s?.sendMode || 'MANUAL'; },
      error: () => { this.sendMode = 'MANUAL'; }
    });

    this.birthdayService.getUpcoming(7).subscribe({
      next: (data) => {
        this.birthdays = data ?? [];
        this.loading = false;
      },
      error: () => {
        this.birthdays = [];
        this.loading = false;
      }
    });
  }

  get hasBirthdays(): boolean {
    return this.birthdays.length > 0;
  }

  get todayBirthdays(): Birthday[] {
    return this.birthdays.filter((b) => this.dayLabel(b.nextBirthday || b.birthDate) === 'Hoy');
  }

  get upcomingBirthdays(): Birthday[] {
    return this.birthdays.filter((b) => this.dayLabel(b.nextBirthday || b.birthDate) !== 'Hoy');
  }

  get title(): string {
    const today = this.todayBirthdays;
    if (today.length === 1) return `Hoy está de cumpleaños ${this.name(today[0])}`;
    if (today.length > 1) return `Hoy celebramos ${today.length} cumpleaños`;
    if (this.birthdays.length === 1) return `Pronto celebra ${this.name(this.birthdays[0])}`;
    return `Se acercan ${this.birthdays.length} cumpleaños`;
  }

  get message(): string {
    if (!this.hasBirthdays) {
      return 'Cuando se acerque el cumpleaños de un empleado, aquí te avisaremos para que no se pase la fecha.';
    }

    const today = this.todayBirthdays;
    const upcoming = this.upcomingBirthdays;
    const upcomingText = this.upcomingText(upcoming);

    if (today.length > 0) {
      const names = today.map((b) => this.nameWithDependency(b)).join(', ');
      let base = '';
      if (this.sendMode === 'AUTO') {
        base = today.length === 1
          ? `Ya se le envió un mensaje de felicitación a ${names}.`
          : `Ya se les envió un mensaje de felicitación a ${names}.`;
      } else {
        base = today.length === 1
          ? `Envíale felicitaciones a ${names}.`
          : `Envíales felicitaciones a ${names}.`;
      }
      return upcomingText ? `${base} ${upcomingText}` : base;
    }

    const next = upcoming.slice(0, 3).map((b) => `${this.nameWithDependency(b)} (${this.dayLabel(b.nextBirthday || b.birthDate)})`).join(', ');
    const extra = upcoming.length > 3 ? ` y ${upcoming.length - 3} más` : '';
    return `Próximos cumpleaños: ${next}${extra}. Prepara una felicitación para que su día se sienta especial.`;
  }

  private upcomingText(upcoming: Birthday[]): string {
    if (upcoming.length === 0) return '';
    const next = upcoming.slice(0, 2).map((b) => `${this.nameWithDependency(b)} (${this.dayLabel(b.nextBirthday || b.birthDate)})`).join(', ');
    const extra = upcoming.length > 2 ? ` y ${upcoming.length - 2} más` : '';
    return `Próximamente: ${next}${extra}.`;
  }

  name(b: Birthday): string {
    return (b.fullName || `${b.firstName ?? ''} ${b.lastName ?? ''}`.trim()) || 'Empleado';
  }

  nameWithDependency(b: Birthday): string {
    const fullName = this.name(b);
    const dep = (b.dependencyName || '').trim();
    return dep ? `${fullName} (${dep})` : fullName;
  }

  dayLabel(dateStr?: string): string {
    if (!dateStr) return '';
    const d = new Date(dateStr + 'T00:00:00');
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(today.getDate() + 1);
    if (d.getTime() === today.getTime()) return 'Hoy';
    if (d.getTime() === tomorrow.getTime()) return 'Mañana';
    return d.toLocaleDateString('es-CO', { weekday: 'short', day: 'numeric', month: 'short' });
  }

  goToTemplates(): void {
    if (this.variant === 'banner') return;
    this.router.navigate(['/birthday-templates']);
  }

  close(event: MouseEvent): void {
    event.stopPropagation();
    this.visible = false;
  }
}
