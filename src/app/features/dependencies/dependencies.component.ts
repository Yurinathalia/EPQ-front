import { Component, Inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { Dependency } from '../../core/models/dependency.model';
import { DependencyParent } from '../../core/models/dependency-parent.model';
import { DependencyService } from '../../core/services/dependency.service';
import { Employee } from '../../core/models/employee.model';
import { EmployeeService } from '../../core/services/employee.service';
import { forkJoin } from 'rxjs';

@Component({
  selector: 'app-dependencies',
  standalone: false,
  templateUrl: './dependencies.component.html',
  styleUrls: ['./dependencies.component.scss']
})
export class DependenciesComponent {
  selectedParent = '';
  selectedParentId: number | null = null;
  selectedDependencies: Dependency[] = [];
  selectedChildDependencies: Dependency[] = [];
  selectedParentEmployeeDependency: Dependency | null = null;
  parentDependencies: DependencyParent[] = [];
  selectedDependencyId: number | null = null;
  dependencyEmployees: Employee[] = [];
  loadingDependencies = true;
  loadingEmployees = false;
  dependencyLoadError = '';
  employeeLoadError = '';

  private databaseDependencies: Dependency[] = [];

  constructor(
    private readonly route: ActivatedRoute,
    @Inject(DependencyService) private readonly dependencyService: DependencyService,
    private readonly employeeService: EmployeeService
  ) {
    this.route.queryParamMap.subscribe(params => {
      const parent = params.get('parent');
      if (parent) this.selectParent(parent);
    });

    this.loadDependencies();
  }

  private loadDependencies(): void {
    this.loadingDependencies = true;
    this.dependencyLoadError = '';

    forkJoin({
      dependencies: this.dependencyService.getAll(),
      parents: this.dependencyService.getParents()
    }).subscribe({
      next: ({ dependencies, parents }) => {
        this.databaseDependencies = dependencies;
        this.parentDependencies = parents;
        this.loadingDependencies = false;

        if (this.selectedParent) this.selectParent(this.selectedParent);
      },
      error: error => {
        console.error('No se pudieron cargar las dependencias.', error);
        this.loadingDependencies = false;
        this.dependencyLoadError = 'No se pudieron cargar las dependencias. Inténtalo de nuevo.';
      }
    });
  }

  selectParent(parent: string | DependencyParent): void {
    this.selectedParent = typeof parent === 'string' ? parent : parent.name;
    this.selectedParentId = null;
    this.selectedDependencies = [];
    this.selectedChildDependencies = [];
    this.selectedParentEmployeeDependency = null;
    this.selectedDependencyId = null;
    this.dependencyEmployees = [];
    this.employeeLoadError = '';

    if (this.loadingDependencies || this.databaseDependencies.length === 0) return;

    const normalizedParent = this.normalizeName(this.selectedParent);
    const parentRecord = this.parentDependencies.find((item: DependencyParent) =>
      this.normalizeName(item.name) === normalizedParent
    );

    if (!parentRecord) {
      this.dependencyLoadError = `No se encontró “${this.selectedParent}” en la tabla de dependencias.`;
      return;
    }

    this.dependencyLoadError = '';
    this.selectedParentId = parentRecord.id;
    this.selectedParentEmployeeDependency = this.databaseDependencies.find((item: Dependency) =>
      item.parentId == null && this.normalizeName(item.name) === normalizedParent
    ) || null;
    this.selectedChildDependencies = this.databaseDependencies.filter((item: Dependency) =>
      item.parentId === parentRecord.id && item.active !== false
    );
    this.selectedDependencies = [
      ...(this.selectedParentEmployeeDependency ? [this.selectedParentEmployeeDependency] : []),
      ...this.selectedChildDependencies
    ];
  }

  toggleEmployees(dependency: Dependency): void {
    if (this.selectedDependencyId === dependency.id) {
      this.selectedDependencyId = null;
      this.dependencyEmployees = [];
      this.employeeLoadError = '';
      return;
    }

    this.selectedDependencyId = dependency.id;
    this.dependencyEmployees = [];
    this.employeeLoadError = '';
    this.loadingEmployees = true;

    this.employeeService.getByDependency(dependency.id).subscribe({
      next: employees => {
        this.dependencyEmployees = employees;
        this.loadingEmployees = false;
      },
      error: error => {
        console.error('No se pudieron cargar los empleados de la dependencia.', error);
        this.loadingEmployees = false;
        this.employeeLoadError = 'No se pudieron cargar los empleados. Inténtalo de nuevo.';
      }
    });
  }

  getEmployeeName(employee: Employee): string {
    return employee.fullName ||
      [
        employee.firstName,
        employee.middleName,
        employee.lastName,
        employee.secondLastName
      ].filter(Boolean).join(' ');
  }

  private normalizeName(name: string): string {
    return name
      .trim()
      .toLocaleLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/\b(de|del|la|las|el|los)\b/g, '')
      .replace(/[^a-z0-9]/g, '');
  }
}
