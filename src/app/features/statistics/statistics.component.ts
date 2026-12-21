import { Component, OnInit } from '@angular/core';
import { ActiveElement, ChartOptions } from 'chart.js';
import { StatisticsOverview, StatisticsService } from '../../core/services/statistics.service';

@Component({
  selector: 'app-statistics',
  standalone: false,
  templateUrl: './statistics.component.html',
  styleUrls: ['./statistics.component.scss']
})
export class StatisticsComponent implements OnInit {
  loading = false;
  error = '';

  overview: StatisticsOverview = {
    employees: 0,
    activeEmployees: 0,
    dependencies: 0,
    subdependencies: 0,
    absences: 0,
    activities: 0
  };

  /* ESTADO DE LAS ACTIVIDADES (sin endpoint real todavía) */
  activityStatusLabels = ['Finalizadas', 'Programadas', 'Canceladas'];
  activityStatusData = [{ data: [0, 0, 0] }];

  /* ACTIVIDADES POR MES (sin endpoint real todavía) */
  monthlyActivitiesLabels = [
    'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
    'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
  ];
  monthlyActivitiesData = [{ label: 'Actividades', data: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] }];

  /* EMPLEADOS POR DEPENDENCIA (real) */
  dependencyLabels: string[] = [];
  dependencyData = [{ data: [] as number[] }];
  selectedDependency: { name: string; employees: number } | null = null;

  dependencyChartOptions: ChartOptions<'bar'> = {
    responsive: true,
    maintainAspectRatio: false,
    animation: { duration: 500 },
    layout: { padding: { top: 8, right: 8 } },
    plugins: {
      legend: { display: false },
      tooltip: {
        callbacks: {
          label: (context) => `${context.parsed.y} empleado(s)`
        }
      }
    },
    scales: {
      x: {
        ticks: { display: false },
        grid: { display: false },
        border: { display: false }
      },
      y: {
        beginAtZero: true,
        grace: '10%',
        ticks: { precision: 0, color: '#64748b' },
        grid: { color: '#eef2f7' }
      }
    },
    datasets: {
      bar: {
        minBarLength: 10,
        maxBarThickness: 70,
        borderRadius: 6,
        backgroundColor: '#2563eb',
        hoverBackgroundColor: '#1d4ed8'
      }
    }
  };

  selectedSummaryKey = '';

  /* AUSENCIAS (sin endpoint real todavía) */
  absenceLabels = ['Incapacidad', 'Permiso', 'Vacaciones', 'Ausencia'];
  absenceData = [{ data: [0, 0, 0, 0] }];

  /* DEPENDENCIAS CON MÁS ACTIVIDAD (sin endpoint real todavía) */
  activeDependencyLabels: string[] = [];
  activeDependencyData = [{ label: 'Actividades', data: [] as number[] }];

  sickLeavesMonthLabels = this.monthlyActivitiesLabels;
  sickLeavesMonthData = [{ label: 'Incapacidades', data: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] }];

  vacationMonthLabels = this.monthlyActivitiesLabels;
  vacationMonthData = [{ label: 'Vacaciones', data: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] }];

  constructor(private statisticsService: StatisticsService) {}

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading = true;
    this.error = '';

    this.statisticsService.getOverview().subscribe({
      next: (overview) => {
        this.overview = overview;
        this.loading = false;
      },
      error: () => {
        this.error = 'No se pudieron cargar las estadísticas.';
        this.loading = false;
      }
    });

    this.statisticsService.getEmployeeCountsByDependency().subscribe({
      next: (data) => {
        const entries = Object.entries(data ?? {});
        this.dependencyLabels = entries.map(([name]) => name);
        this.dependencyData = [{ data: entries.map(([, count]) => Number(count) || 0) }];
        this.selectedDependency = null;
      },
      error: () => {
        this.dependencyLabels = [];
        this.dependencyData = [{ data: [] }];
        this.selectedDependency = null;
      }
    });
  }

  selectSummary(key: string): void {
    this.selectedSummaryKey = this.selectedSummaryKey === key ? '' : key;
  }

  onDependencyChartClick(payload: { active?: object[] }): void {
    const element = (payload.active?.[0] ?? null) as ActiveElement | null;

    if (!element) {
      this.selectedDependency = null;
      return;
    }

    const name = this.dependencyLabels[element.index];
    if (!name) {
      this.selectedDependency = null;
      return;
    }

    this.selectedDependency = {
      name,
      employees: Number(this.dependencyData[0].data[element.index]) || 0
    };
  }
}
