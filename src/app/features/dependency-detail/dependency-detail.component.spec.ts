import { CommonModule } from '@angular/common';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import { of } from 'rxjs';
import { Dependency } from '../../core/models/dependency.model';
import { Employee } from '../../core/models/employee.model';
import { DependencyService } from '../../core/services/dependency.service';
import { EmployeeService } from '../../core/services/employee.service';
import { DependencyDetailComponent } from './dependency-detail.component';

describe('DependencyDetailComponent', () => {
  let fixture: ComponentFixture<DependencyDetailComponent>;
  let component: DependencyDetailComponent;
  const dependency: Dependency = { id: 15, name: 'Control Interno', active: true };
  const makeEmployee = (
    id: number,
    dependencyId: number | null,
    dependencyName: string
  ): Employee => ({
    id,
    documentType: '',
    documentNumber: '',
    firstName: '',
    middleName: '',
    lastName: '',
    secondLastName: '',
    fullName: '',
    age: 0,
    sex: '',
    birthDate: '',
    address: '',
    city: '',
    phone: '',
    personalEmail: '',
    institutionalEmail: '',
    jobTitle: '',
    dependencyId,
    dependencyName,
    photoUrl: '',
    employmentStatus: '',
    hireDate: '',
    endDate: '',
    accountNumber: '',
    contractType: '',
    eps: null,
    salary: 0
  });
  const employeeFromOtherDependency = makeEmployee(1, 16, 'Control Interno Disciplinario');
  const employeeFromControlInterno = makeEmployee(2, null, 'GERENCIA - Control Interno');

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CommonModule],
      declarations: [DependencyDetailComponent],
      providers: [
        {
          provide: ActivatedRoute,
          useValue: {
            queryParamMap: of(convertToParamMap({})),
            paramMap: of(convertToParamMap({ id: '15' }))
          }
        },
        { provide: Router, useValue: { navigate: jasmine.createSpy('navigate') } },
        {
          provide: DependencyService,
          useValue: {
            getById: () => of(dependency),
            getAll: () => of([dependency])
          }
        },
        {
          provide: EmployeeService,
          useValue: {
            getByDependency: () => of([employeeFromOtherDependency]),
            getAll: () => of([
              employeeFromOtherDependency,
              employeeFromControlInterno,
              employeeFromControlInterno
            ])
          }
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(DependencyDetailComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('filters incorrect endpoint results and removes duplicate employees', () => {
    expect(component.employees.map(employee => employee.id)).toEqual([2]);
  });
});
