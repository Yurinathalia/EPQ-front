import { Component, OnInit } from '@angular/core';
import { Birthday } from '../../core/models/birthday.model';
import { BirthdayService, BirthdayTemplate } from '../../core/services/birthday.service';

@Component({
  selector: 'app-birthdays',
  standalone: false,
  templateUrl: './birthdays.html',
  styleUrls: ['./birthdays.scss']
})
export class BirthdaysComponent implements OnInit {
  birthdays: Birthday[] = [];
  filteredBirthdays: Birthday[] = [];
  templates: BirthdayTemplate[] = [];
  loading = false;
  searchTerm = '';
  feedback = '';
  feedbackType: 'success' | 'error' | 'info' = 'info';
  sendingId: number | null = null;
  pendingUndo: { logId: number; name: string; seconds: number; timer?: any } | null = null;
  pendingSend: Birthday | null = null;
  sendMode: 'MANUAL' | 'AUTO' = 'MANUAL';

  constructor(private birthdayService: BirthdayService) {}

  ngOnInit(): void {
    this.loadBirthdays();
    this.birthdayService.getSettings().subscribe({ next: (s) => this.sendMode = s?.sendMode || 'MANUAL', error: () => this.sendMode = 'MANUAL' });
    this.birthdayService.getTemplates().subscribe({ next: (t) => this.templates = (t || []).filter(x => x.active) });
  }

  private normalize(b: any): Birthday {
    const rawSent = b.notificationSent ?? b.notification_sent;
    return {
      ...b,
      employeeId: b.employeeId ?? b.employee_id ?? b.id,
      documentNumber: b.documentNumber ?? b.document_number ?? '',
      firstName: b.firstName ?? b.first_name ?? '',
      lastName: b.lastName ?? b.last_name ?? '',
      fullName: b.fullName ?? b.full_name ?? '',
      dependencyName: b.dependencyName ?? b.dependency_name ?? '',
      birthDate: b.birthDate ?? b.birth_date ?? '',
      nextBirthday: b.nextBirthday ?? b.next_birthday,
      notificationSent: rawSent === true || rawSent === 1 || rawSent === '1',
    } as Birthday;
  }

  loadBirthdays(): void {
    this.loading = true;
    const month = new Date().getMonth() + 1;
    this.birthdayService.getBirthdaysByMonth(month).subscribe({
      next: (response: Birthday[]) => {
        const list = (response || []).map((b: any) => this.normalize(b));
        this.birthdays = list;
        this.filteredBirthdays = list;
        this.loading = false;
      },
      error: () => { this.loading = false; }
    });
  }

  filterBirthdays(): void {
    const value = this.searchTerm.toLowerCase().trim();
    this.filteredBirthdays = this.birthdays.filter(employee =>
      (employee.firstName || '').toLowerCase().includes(value) ||
      (employee.lastName || '').toLowerCase().includes(value) ||
      (employee.fullName || '').toLowerCase().includes(value) ||
      (employee.documentNumber || '').includes(value)
    );
  }

  nameOf(b: Birthday): string {
    return b.fullName || `${b.firstName || ''} ${b.lastName || ''}`.trim();
  }

  sendGreeting(birthday: Birthday): void {
    const id = birthday.employeeId ?? birthday.id;
    if (!id) return;
    this.pendingSend = birthday;
  }

  cancelSendConfirm(): void {
    if (this.sendingId) return;
    this.pendingSend = null;
  }

  confirmSend(): void {
    const birthday = this.pendingSend;
    if (!birthday) return;
    const id = birthday.employeeId ?? birthday.id;
    if (!id) return;
    this.sendingId = id;
    this.feedback = '';
    this.birthdayService.sendTest(id).subscribe({
      next: (res: any) => {
        this.sendingId = null;
        this.pendingSend = null;
        if (res.status === 'PENDING') {
          this.feedbackType = 'info';
          this.feedback = `Felicitación para ${this.nameOf(birthday)} programada. Puedes deshacer en ${res.undoSeconds || 20} segundos.`;
          this.startUndo(res.logId, this.nameOf(birthday), res.undoSeconds || 20);
        } else if (res.status === 'SENT') {
          this.feedbackType = 'success';
          this.feedback = `Felicitación enviada a ${this.nameOf(birthday)} (${res.email || 'correo registrado'}).`;
        } else {
          this.feedbackType = 'error';
          this.feedback = `No se pudo enviar a ${this.nameOf(birthday)}: ${res.reason || res.status}.`;
        }
        this.loadBirthdays();
      },
      error: (err) => {
        this.sendingId = null;
        this.pendingSend = null;
        this.feedbackType = 'error';
        this.feedback = err?.error?.message || err?.error?.error || 'No se pudo enviar la felicitación.';
      }
    });
  }

  startUndo(logId: number, name: string, seconds: number): void {
    if (this.pendingUndo?.timer) clearInterval(this.pendingUndo.timer);
    this.pendingUndo = { logId, name, seconds };
    this.pendingUndo.timer = setInterval(() => {
      if (!this.pendingUndo) return;
      this.pendingUndo.seconds -= 1;
      if (this.pendingUndo.seconds <= 0) {
        clearInterval(this.pendingUndo.timer);
        const n = this.pendingUndo.name;
        this.pendingUndo = null;
        this.feedbackType = 'success';
        this.feedback = `Felicitación para ${n} enviada.`;
        this.loadBirthdays();
      }
    }, 1000);
  }

  undoSend(): void {
    if (!this.pendingUndo) return;
    const p = this.pendingUndo;
    this.birthdayService.cancelSend(p.logId).subscribe({
      next: (res: any) => {
        if (p.timer) clearInterval(p.timer);
        this.pendingUndo = null;
        if (res.cancelled) {
          this.feedbackType = 'success';
          this.feedback = `Envío a ${p.name} cancelado. No se envió el correo.`;
        } else {
          this.feedbackType = 'error';
          this.feedback = res.message || 'No se pudo deshacer: el mensaje ya fue enviado.';
        }
        this.loadBirthdays();
      },
      error: () => {
        this.feedbackType = 'error';
        this.feedback = 'No se pudo cancelar el envío.';
      }
    });
  }
}

