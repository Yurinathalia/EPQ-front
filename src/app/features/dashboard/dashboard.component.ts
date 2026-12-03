import { Component, OnInit } from '@angular/core';

import { Statistics } from '../../core/models/statistics.model';
import { StatisticsService } from '../../core/services/statistics.service';
import { DependencyService } from '../../core/services/dependency.service';
import { forkJoin } from 'rxjs';

@Component({
  selector: 'app-dashboard',
  standalone: false,
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.scss']
})
export class DashboardComponent implements OnInit {

  statistics: Statistics | null = null;

  loading = false;

  error = false;

  errorMessage = '';

  constructor(
    private statisticsService: StatisticsService,
    private dependencyService: DependencyService
  ) {}

  ngOnInit(): void {

    this.loadStatistics();

  }

  loadStatistics(): void {

    this.loading = true;

    this.error = false;

    forkJoin({
      statistics: this.statisticsService.getDashboardStatistics(),
      mainDependencies: this.dependencyService.getParents(),
      dependencies: this.dependencyService.getAll()
    }).subscribe({

        next: ({ statistics, mainDependencies, dependencies }) => {
          const activeMainDependencyIds = new Set(
            mainDependencies
              .filter(dependency => dependency.active !== false)
              .map(dependency => dependency.id)
          );
          const activeSubdependencyIds = new Set(
            dependencies
              .filter(dependency =>
                dependency.active !== false &&
                dependency.parentId != null &&
                activeMainDependencyIds.has(dependency.parentId)
              )
              .map(dependency => dependency.id)
          );

          this.statistics = {
            ...statistics,
            dependencies: activeMainDependencyIds.size,
            subdependencies: activeSubdependencyIds.size
          };

          this.loading = false;

        },

        error: (err) => {

          this.loading = false;

          this.error = true;

          this.errorMessage =
            'Error al cargar la información del panel.';

          console.error(err);

        }

      });

  }

}
