import { Component, HostListener, OnInit } from '@angular/core';
import { forkJoin } from 'rxjs';
import { EmployeeAbsence } from '../../core/models/employee-absence.model';
import { AbsenceService } from '../../core/services/absence.service';
import { EmployeeService } from '../../core/services/employee.service';
import { Employee } from '../../core/models/employee.model';

@Component({
  selector: 'app-absences',
  standalone: false,
  templateUrl: './absences.component.html',
  styleUrls: ['./absences.component.scss']
})
export class AbsencesComponent implements OnInit {
  absences: EmployeeAbsence[] = [];
  filteredAbsences: EmployeeAbsence[] = [];
  searchTerm = '';
  selectedType = 'ALL';
  typeDropdownOpen = false;
  readonly typeOptions: { value: string; label: string }[] = [
    { value: 'ALL', label: 'Todos los tipos' },
    { value: 'SICK_LEAVE', label: 'Incapacidad' },
    { value: 'VACATION', label: 'Vacaciones' },
    { value: 'PERMISSION', label: 'Permiso' },
    { value: 'ABSENCE', label: 'Ausencia' },
    { value: 'LICENSE', label: 'Licencia' },
    { value: 'COMMISSION', label: 'Comisión' },
    { value: 'OTHER', label: 'Otro' }
  ];
  loading = false;
  error = '';
  pendingDelete: EmployeeAbsence | null = null;
  deleting = false;

  constructor(
    private absenceService: AbsenceService,
    private employeeService: EmployeeService
  ) {}

  ngOnInit(): void {
    this.loadAbsences();
  }

  loadAbsences(): void {
    this.loading = true;
    this.error = '';

    forkJoin({
      absences: this.absenceService.getAll(),
      employees: this.employeeService.getAll()
    }).subscribe({
      next: ({ absences, employees }) => {
        const employeeMap = new Map<number, Employee>(
          (employees ?? []).map((employee) => [employee.id, employee])
        );

        this.absences = (absences ?? []).map((absence) => this.enrichAbsence(absence, employeeMap));
        this.filteredAbsences = this.absences;
        this.loading = false;
      },
      error: () => {
        this.error = 'No se pudieron cargar las ausencias.';
        this.loading = false;
      }
    });
  }

  filterAbsences(): void {
    const searchValue = this.searchTerm.toLowerCase().trim();

    this.filteredAbsences = this.absences.filter((absence) => {
      const matchesEmployee =
        (absence.employeeName ?? '').toLowerCase().includes(searchValue) ||
        (absence.employeeLastName ?? '').toLowerCase().includes(searchValue) ||
        (absence.documentNumber ?? '').toString().includes(searchValue);

      const matchesType = this.selectedType === 'ALL' || absence.absenceType === this.selectedType;
      return matchesEmployee && matchesType;
    });
  }

  toggleTypeDropdown(event: Event): void {
    event.stopPropagation();
    this.typeDropdownOpen = !this.typeDropdownOpen;
  }

  selectType(value: string, event: Event): void {
    event.stopPropagation();
    this.selectedType = value;
    this.typeDropdownOpen = false;
    this.filterAbsences();
  }

  get selectedTypeLabel(): string {
    return this.typeOptions.find((o) => o.value === this.selectedType)?.label ?? 'Todos los tipos';
  }

  @HostListener('document:click')
  closeTypeDropdown(): void {
    this.typeDropdownOpen = false;
  }

  getAbsenceTypeLabel(type: string | null | undefined): string {
    const labels: Record<string, string> = {
      SICK_LEAVE: 'Incapacidad',
      SICK: 'Incapacidad',
      INCAPACIDAD: 'Incapacidad',
      VACATION: 'Vacaciones',
      VACACIONES: 'Vacaciones',
      PERMISSION: 'Permiso',
      PERMISO: 'Permiso',
      ABSENCE: 'Ausencia',
      AUSENCIA: 'Ausencia',
      LICENSE: 'Licencia',
      LICENCIA: 'Licencia',
      COMMISSION: 'Comisión',
      COMISION: 'Comisión',
      OTHER: 'Otro',
      OTRO: 'Otro'
    };

    const key = (type ?? '').trim().toUpperCase().replace(/[\s-]+/g, '_');
    return labels[key] ?? 'Otro';
  }

  getStatusLabel(status: string | null | undefined): string {
    const labels: Record<string, string> = {
      REPORTED: 'Reportada',
      PENDING: 'Pendiente',
      PENDIENTE: 'Pendiente',
      APPROVED: 'Aprobada',
      APROBADA: 'Aprobada',
      APROBADO: 'Aprobada',
      REJECTED: 'Rechazada',
      RECHAZADA: 'Rechazada',
      RECHAZADO: 'Rechazada',
      COMPLETED: 'Finalizada',
      FINALIZADA: 'Finalizada',
      ACTIVE: 'Activa',
      IN_PROGRESS: 'En curso',
      CANCELLED: 'Cancelada',
      CANCELED: 'Cancelada',
      CANCELADA: 'Cancelada'
    };

    const key = (status ?? '').trim().toUpperCase().replace(/[\s-]+/g, '_');
    return labels[key] ?? (status || 'Sin estado');
  }

  getStatusClass(status: string | null | undefined): string {
    const key = (status ?? '').trim().toUpperCase().replace(/[\s-]+/g, '_');
    if (['APPROVED', 'APROBADA', 'APROBADO', 'COMPLETED', 'FINALIZADA', 'ACTIVE', 'ACTIVA'].includes(key)) return 'status-approved';
    if (['REJECTED', 'RECHAZADA', 'RECHAZADO', 'CANCELLED', 'CANCELED', 'CANCELADA'].includes(key)) return 'status-rejected';
    return 'status-pending';
  }

  getTypeClass(type: string | null | undefined): string {
    const key = (type ?? '').trim().toUpperCase().replace(/[\s-]+/g, '_');
    const map: Record<string, string> = {
      SICK_LEAVE: 'type-sick', INCAPACIDAD: 'type-sick',
      VACATION: 'type-vacation', VACACIONES: 'type-vacation',
      PERMISSION: 'type-permission', PERMISO: 'type-permission',
      ABSENCE: 'type-absence', AUSENCIA: 'type-absence',
      LICENSE: 'type-license', LICENCIA: 'type-license',
      COMMISSION: 'type-license', COMISION: 'type-license',
      OTHER: 'type-other', OTRO: 'type-other'
    };
    return map[key] ?? 'type-other';
  }

  get totalAbsences(): number {
    return this.absences.length;
  }

  get totalIncapacidades(): number {
    return this.absences.filter((a) => ['SICK_LEAVE', 'INCAPACIDAD'].includes((a.absenceType ?? '').toUpperCase())).length;
  }

  get totalVacaciones(): number {
    return this.absences.filter((a) => ['VACATION', 'VACACIONES'].includes((a.absenceType ?? '').toUpperCase())).length;
  }

  isExpired(absence: EmployeeAbsence): boolean {
    if (!absence.endDate) return false;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const end = new Date(absence.endDate + 'T00:00:00');
    return end < today;
  }

  requestDelete(absence: EmployeeAbsence): void {
    this.error = '';
    this.pendingDelete = absence;
  }

  cancelDelete(): void {
    if (this.deleting) return;
    this.pendingDelete = null;
  }

  confirmDelete(): void {
    if (!this.pendingDelete || this.deleting) return;
    const absence = this.pendingDelete;
    this.deleting = true;

    this.absenceService.delete(absence.id).subscribe({
      next: () => {
        this.absences = this.absences.filter((a) => a.id !== absence.id);
        this.filterAbsences();
        this.deleting = false;
        this.pendingDelete = null;
      },
      error: () => {
        this.error = 'No se pudo eliminar la ausencia. Intenta de nuevo.';
        this.deleting = false;
        this.pendingDelete = null;
      }
    });
  }

  pendingDeleteName(): string {
    if (!this.pendingDelete) return '';
    return [this.pendingDelete.employeeName, this.pendingDelete.employeeLastName].filter(Boolean).join(' ').trim() || 'este registro';
  }

  private enrichAbsence(absence: EmployeeAbsence, employeeMap: Map<number, Employee>): EmployeeAbsence {
    const employee = employeeMap.get(absence.employeeId);
    if (!employee) return absence;

    return {
      ...absence,
      employeeName: [employee.firstName, employee.middleName].filter(Boolean).join(' ').trim() || employee.fullName || absence.employeeName,
      employeeLastName: [employee.lastName, employee.secondLastName].filter(Boolean).join(' ').trim() || absence.employeeLastName,
      documentNumber: employee.documentNumber || absence.documentNumber
    };
  }
}
