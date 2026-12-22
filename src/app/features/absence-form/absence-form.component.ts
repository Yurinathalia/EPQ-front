import { Component, OnDestroy, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { AbsenceService } from '../../core/services/absence.service';
import { EmployeeService } from '../../core/services/employee.service';
import { Employee } from '../../core/models/employee.model';
import { EmployeeAbsence } from '../../core/models/employee-absence.model';

interface RecentEmployee {
  id: number;
  fullName: string;
  documentNumber: string;
  dependencyName: string;
}

@Component({
  selector: 'app-absence-form',
  standalone: false,
  templateUrl: './absence-form.component.html',
  styleUrls: ['./absence-form.component.scss']
})
export class AbsenceFormComponent implements OnInit, OnDestroy {
  readonly recentStorageKey = 'epq_recent_absence_employees';
  private redirectTimer: ReturnType<typeof setTimeout> | null = null;

  employees: Employee[] = [];
  recentEmployees: RecentEmployee[] = [];
  selectedEmployee: Employee | null = null;
  employeeQuery = '';
  employeeResults: Employee[] = [];
  showEmployeeResults = false;
  employeeHistory: EmployeeAbsence[] = [];
  loadingEmployees = false;
  loadingHistory = false;
  saving = false;
  error = '';
  success = '';
  saveSuccess = false;

  form = {
    absenceType: '',
    startDate: '',
    endDate: '',
    daysCount: 0,
    supportDocument: '',
    generalNote: ''
  };

  readonly absenceTypes = [
    { value: 'SICK_LEAVE', label: 'Incapacidad' },
    { value: 'VACATION', label: 'Vacaciones' },
    { value: 'PERMISSION', label: 'Permiso' },
    { value: 'ABSENCE', label: 'Ausencia' },
    { value: 'LICENSE', label: 'Licencia' },
    { value: 'COMMISSION', label: 'Comisión' },
    { value: 'OTHER', label: 'Otro' }
  ];

  constructor(
    private employeeService: EmployeeService,
    private absenceService: AbsenceService,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.loadRecentEmployees();
    this.loadEmployees();
  }

  loadEmployees(): void {
    this.loadingEmployees = true;
    this.employeeService.getAll().subscribe({
      next: (employees) => {
        this.employees = employees ?? [];
        this.loadingEmployees = false;
        this.refreshRecentEmployees();
      },
      error: () => {
        this.loadingEmployees = false;
        this.error = 'No se pudieron cargar los empleados.';
      }
    });
  }

  onEmployeeQueryChange(): void {
    this.success = '';
    const term = this.normalize(this.employeeQuery);
    if (!term) {
      this.employeeResults = [];
      this.showEmployeeResults = false;
      return;
    }

    this.employeeResults = this.employees
      .filter((employee) => this.matchesEmployee(employee, term))
      .slice(0, 8);
    this.showEmployeeResults = true;
  }

  onEmployeeFocus(): void {
    if (this.employeeQuery.trim()) {
      this.showEmployeeResults = true;
      this.onEmployeeQueryChange();
    }
  }

  selectEmployee(employee: Employee): void {
    this.selectedEmployee = employee;
    this.employeeQuery = '';
    this.employeeResults = [];
    this.showEmployeeResults = false;
    this.error = '';
    this.success = '';
    this.loadEmployeeHistory(employee.id);
  }

  selectRecent(recent: RecentEmployee): void {
    const employee = this.employees.find((item) => item.id === recent.id);
    if (employee) {
      this.selectEmployee(employee);
      return;
    }

    this.selectedEmployee = {
      id: recent.id,
      fullName: recent.fullName,
      documentNumber: recent.documentNumber,
      dependencyName: recent.dependencyName
    } as Employee;
    this.loadEmployeeHistory(recent.id);
  }

  clearSelectedEmployee(): void {
    this.selectedEmployee = null;
    this.employeeHistory = [];
    this.employeeQuery = '';
    this.employeeResults = [];
    this.showEmployeeResults = false;
  }

  loadEmployeeHistory(employeeId: number): void {
    this.loadingHistory = true;
    this.employeeHistory = [];
    this.absenceService.getByEmployee(employeeId).subscribe({
      next: (history) => {
        this.employeeHistory = (history ?? []).slice(0, 3);
        this.loadingHistory = false;
      },
      error: () => {
        this.employeeHistory = [];
        this.loadingHistory = false;
      }
    });
  }

  onStartDateChange(): void {
    if (this.form.startDate && !this.form.endDate) {
      this.form.endDate = this.form.startDate;
    }
    if (this.form.startDate && this.form.endDate && this.form.endDate < this.form.startDate) {
      this.form.endDate = this.form.startDate;
    }
    this.updateDaysCount();
  }

  onEndDateChange(): void {
    this.updateDaysCount();
  }

  updateDaysCount(): void {
    const start = this.parseDate(this.form.startDate);
    const end = this.parseDate(this.form.endDate);
    if (!start || !end) {
      this.form.daysCount = 0;
      return;
    }

    const diff = Math.round((end.getTime() - start.getTime()) / 86400000) + 1;
    this.form.daysCount = diff > 0 ? diff : 0;
  }

  canSave(): boolean {
    return !!(
      this.selectedEmployee &&
      this.form.absenceType &&
      this.form.startDate &&
      this.form.endDate &&
      this.form.daysCount > 0 &&
      !this.saving &&
      !this.saveSuccess
    );
  }

  save(): void {
    this.error = '';
    this.success = '';

    if (!this.selectedEmployee) {
      this.error = 'Selecciona un empleado antes de guardar.';
      return;
    }
    if (!this.form.absenceType || !this.form.startDate || !this.form.endDate) {
      this.error = 'Completa el tipo y las fechas de la ausencia.';
      return;
    }
    if (this.form.endDate < this.form.startDate) {
      this.error = 'La fecha de fin no puede ser anterior a la fecha de inicio.';
      return;
    }

    this.saving = true;
    this.absenceService.create({
      employeeId: this.selectedEmployee.id,
      absenceType: this.form.absenceType,
      startDate: this.form.startDate,
      endDate: this.form.endDate,
      daysCount: this.form.daysCount,
      status: 'REPORTED',
      generalNote: this.form.generalNote.trim() || undefined,
      supportDocument: this.form.supportDocument.trim() || undefined
    }).subscribe({
      next: () => {
        this.saving = false;
        this.saveSuccess = true;
        this.success = `La ausencia de ${this.employeeDisplayName(this.selectedEmployee!)} se registró correctamente.`;
        this.rememberRecentEmployee(this.selectedEmployee!);
        this.redirectTimer = setTimeout(() => {
          this.router.navigate(['/absences']);
        }, 1800);
      },
      error: (err) => {
        this.saving = false;
        const message = err?.error?.message || err?.error?.error || 'No se pudo registrar la ausencia.';
        this.error = typeof message === 'string' ? message : 'No se pudo registrar la ausencia.';
      }
    });
  }

  ngOnDestroy(): void {
    if (this.redirectTimer) {
      clearTimeout(this.redirectTimer);
    }
  }

  goToAbsences(): void {
    this.router.navigate(['/absences']);
  }

  resetForm(keepEmployee: boolean): void {
    this.form = {
      absenceType: '',
      startDate: '',
      endDate: '',
      daysCount: 0,
      supportDocument: '',
      generalNote: ''
    };
    if (!keepEmployee) {
      this.clearSelectedEmployee();
    } else if (this.selectedEmployee) {
      this.loadEmployeeHistory(this.selectedEmployee.id);
    }
  }

  employeeDisplayName(employee: Employee | RecentEmployee): string {
    const anyEmployee = employee as Employee & RecentEmployee;
    const fullName = anyEmployee.fullName
      || [anyEmployee.firstName, anyEmployee.middleName, anyEmployee.lastName, anyEmployee.secondLastName]
        .filter(Boolean)
        .join(' ')
        .trim();
    return fullName || 'Empleado';
  }

  employeeDependency(employee: Employee | RecentEmployee): string {
    const anyEmployee = employee as Employee & RecentEmployee;
    const dependency = anyEmployee.dependency;
    if (typeof dependency === 'string' && dependency.trim()) return dependency;
    if (dependency && typeof dependency === 'object') {
      return dependency.name || dependency.dependencyName || anyEmployee.dependencyName || 'Sin dependencia';
    }
    return anyEmployee.dependencyName || 'Sin dependencia';
  }

  getAbsenceTypeLabel(type: string | null | undefined): string {
    const found = this.absenceTypes.find((item) => item.value === type);
    if (found) return found.label;
    const labels: Record<string, string> = { SICK_LEAVE: 'Incapacidad', VACATION: 'Vacaciones', PERMISSION: 'Permiso', ABSENCE: 'Ausencia', OTHER: 'Otro', LICENSE: 'Licencia', COMMISSION: 'Comisión' };
    const key = (type ?? '').trim().toUpperCase();
    return labels[key] ?? 'Novedad';
  }

  getStatusLabel(status: string | null | undefined): string {
    const labels: Record<string, string> = {
      REPORTED: 'Reportada', APPROVED: 'Aprobada', REJECTED: 'Rechazada', CANCELLED: 'Cancelada'
    };
    return labels[(status ?? '').trim().toUpperCase()] ?? (status || 'Sin estado');
  }

  private matchesEmployee(employee: Employee, term: string): boolean {
    const haystack = [
      employee.documentNumber,
      employee.firstName,
      employee.middleName,
      employee.lastName,
      employee.secondLastName,
      employee.fullName
    ]
      .filter(Boolean)
      .join(' ');
    return this.normalize(haystack).includes(term);
  }

  private normalize(value: string): string {
    return (value || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim();
  }

  private parseDate(value: string): Date | null {
    if (!value) return null;
    const [year, month, day] = value.split('-').map(Number);
    if (!year || !month || !day) return null;
    return new Date(year, month - 1, day);
  }

  private loadRecentEmployees(): void {
    if (typeof localStorage === 'undefined') return;
    try {
      const raw = localStorage.getItem(this.recentStorageKey);
      const parsed = raw ? JSON.parse(raw) : [];
      this.recentEmployees = Array.isArray(parsed) ? parsed.slice(0, 5) : [];
    } catch {
      this.recentEmployees = [];
    }
  }

  private rememberRecentEmployee(employee: Employee): void {
    const entry: RecentEmployee = {
      id: employee.id,
      fullName: this.employeeDisplayName(employee),
      documentNumber: employee.documentNumber || '',
      dependencyName: this.employeeDependency(employee)
    };
    const next = [entry, ...this.recentEmployees.filter((item) => item.id !== entry.id)].slice(0, 5);
    this.recentEmployees = next;
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(this.recentStorageKey, JSON.stringify(next));
  }

  private refreshRecentEmployees(): void {
    if (!this.recentEmployees.length || !this.employees.length) return;
    this.recentEmployees = this.recentEmployees
      .map((recent) => {
        const employee = this.employees.find((item) => item.id === recent.id);
        if (!employee) return recent;
        return {
          id: employee.id,
          fullName: this.employeeDisplayName(employee),
          documentNumber: employee.documentNumber || recent.documentNumber,
          dependencyName: this.employeeDependency(employee)
        };
      })
      .slice(0, 5);
  }
}
