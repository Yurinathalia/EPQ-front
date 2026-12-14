import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { Dependency } from '../../core/models/dependency.model';
import { Employee } from '../../core/models/employee.model';
import { DependencyService } from '../../core/services/dependency.service';
import { EmployeeService } from '../../core/services/employee.service';

@Component({
  selector: 'app-dependency-detail',
  standalone: false,
  templateUrl: './dependency-detail.component.html',
  styleUrls: ['./dependency-detail.component.scss']
})
export class DependencyDetailComponent implements OnInit {
  dependency: Dependency | null = null;
  parentName = '';
  parentId: number | null = null;
  fromName = '';
  fromId: number | null = null;
  employees: Employee[] = [];
  loading = true;
  error = '';

  constructor(
    private readonly route: ActivatedRoute,
    private readonly router: Router,
    private readonly dependencyService: DependencyService,
    private readonly employeeService: EmployeeService
  ) {}

  ngOnInit(): void {
    this.route.queryParamMap.subscribe(qp => {
      this.fromName = qp.get('from') || '';
      const fromId = qp.get('fromId');
      this.fromId = fromId ? Number(fromId) : null;
    });

    this.route.paramMap.subscribe(params => {
      const id = Number(params.get('id'));
      if (!id) {
        this.error = 'No se recibió una dependencia válida.';
        this.loading = false;
        return;
      }
      this.load(id);
    });
  }

  private load(id: number): void {
    this.loading = true;
    this.error = '';

    forkJoin({
      dependency: this.dependencyService.getById(id).pipe(catchError(() => of(null))),
      employees: this.employeeService.getByDependency(id).pipe(catchError(() => of([] as Employee[]))),
      dependencies: this.dependencyService.getAll().pipe(catchError(() => of([] as Dependency[]))),
      allEmployees: this.employeeService.getAll().pipe(catchError(() => of([] as Employee[])))
    }).subscribe({
      next: ({ dependency, employees, dependencies, allEmployees }) => {
        const found = dependency || (dependencies || []).find(item => item.id === id) || null;
        this.dependency = found || { id, name: this.fromName || `Dependencia #${id}`, active: true };

        const direct = employees || [];
        const matchingDirect = this.filterEmployeesForDependency(direct, id, this.dependency);
        const matchingAll = this.filterEmployeesForDependency(allEmployees || [], id, this.dependency);
        this.employees = this.uniqueEmployees(
          matchingDirect.length > 0 ? matchingDirect :
            matchingAll.length > 0 ? matchingAll : direct
        );

        const parent = this.dependency.parentId != null
          ? (dependencies || []).find(item => item.id === this.dependency!.parentId)
          : null;
        this.parentName = parent?.name || '';
        this.parentId = parent?.id ?? null;
        this.loading = false;
      },
      error: err => {
        console.error('No se pudo cargar la dependencia.', err);
        this.error = 'No se pudo cargar la información de la dependencia.';
        this.loading = false;
      }
    });
  }

  getEmployeeName(employee: Employee): string {
    return employee.fullName ||
      [employee.firstName, employee.middleName, employee.lastName, employee.secondLastName]
        .filter(Boolean)
        .join(' ');
  }

  goBack(): void {
    // Prefer explicit origin (the map the user came from).
    const name = this.fromName || this.parentName || '';
    const focusId = this.fromId ?? this.parentId ?? null;

    if (focusId) {
      this.router.navigate(['/dependencies'], { queryParams: { parent: name, focusId } });
      return;
    }
    if (name) {
      this.router.navigate(['/dependencies'], { queryParams: { parent: name } });
      return;
    }
    // Last resort: go to the dependencies page (parent picker) instead of a broken URL.
    this.router.navigate(['/dependencies']);
  }

  private extractDependencyName(employee: Employee): string {
    if (typeof employee.dependency === 'string') return employee.dependency;
    if (employee.dependency && typeof employee.dependency === 'object') {
      return employee.dependency.name || employee.dependency.dependencyName || '';
    }
    if (typeof employee.dependencia === 'string') return employee.dependencia;
    if (employee.dependencia && typeof employee.dependencia === 'object') {
      return employee.dependencia.nombre || employee.dependencia.name || '';
    }
    return employee.dependencyName || '';
  }

  private filterEmployeesForDependency(
    employees: Employee[],
    dependencyId: number,
    dependency: Dependency
  ): Employee[] {
    const dependencyName = this.normalizeName(dependency.name);
    return employees.filter(employee => {
      if (Number(employee.dependencyId) === dependencyId) return true;

      const employeeDependency = this.extractDependencyName(employee);
      const names = employeeDependency.split(/\s*(?:>|\/|\||[-–—])\s*/);
      return names.some(name =>
        dependencyName.length > 0 && this.normalizeName(name) === dependencyName
      );
    });
  }

  private uniqueEmployees(employees: Employee[]): Employee[] {
    const seen = new Set<number>();
    return employees.filter(employee => {
      if (seen.has(employee.id)) return false;
      seen.add(employee.id);
      return true;
    });
  }

  private normalizeName(name: string): string {
    return (name || '')
      .trim()
      .toLocaleLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]/g, '');
  }
}
