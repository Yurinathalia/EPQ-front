import { Component, OnInit } from '@angular/core';

import { Activity } from '../../core/models/activity.model';

import { ActivityService } from '../../core/services/activity.service';


@Component({
  selector: 'app-activities',
  standalone: false,
  templateUrl: './activities.component.html',
  styleUrls: ['./activities.component.scss']
})
export class ActivitiesComponent implements OnInit {

  activities: Activity[] = [];

  filteredActivities: Activity[] = [];

  loading = false;

  searchTerm = '';

  selectedType = '';

  selectedStatus = '';

  errorMessage = '';


  constructor(
    private activityService: ActivityService
  ) {}


  ngOnInit(): void {
    this.loadActivities();
  }


  loadActivities(): void {

    this.loading = true;

    this.errorMessage = '';

    this.activityService.getAll().subscribe({

      next: (response) => {

        this.activities = response;

        this.filterActivities();

        this.loading = false;

      },

      error: (error) => {

        console.error(
          'Error al cargar actividades:',
          error
        );

        this.errorMessage =
          'No fue posible cargar las actividades.';

        this.loading = false;

      }

    });

  }


  filterActivities(): void {

    const search = this.searchTerm
      .toLowerCase()
      .trim();

    this.filteredActivities = this.activities.filter(
      activity => {

        const matchesSearch =
          (activity.title || '')
            .toLowerCase()
            .includes(search);

        const matchesType =
          !this.selectedType ||
          activity.activityType === this.selectedType;

        const matchesStatus =
          !this.selectedStatus ||
          activity.status === this.selectedStatus;

        return (
          matchesSearch &&
          matchesType &&
          matchesStatus
        );

      }
    );

  }


  deleteActivity(activity: Activity): void {

    if (activity.id == null) {
      return;
    }

    const confirmed = window.confirm(
      `¿Deseas eliminar la actividad "${activity.title}"?`
    );

    if (!confirmed) {
      return;
    }

    this.activityService.delete(activity.id).subscribe({

      next: () => {

        this.loadActivities();

      },

      error: (error) => {

        console.error(error);

        this.errorMessage =
          'No fue posible eliminar la actividad.';

      }

    });

  }


  getActivityTypeLabel(
    type: string | null | undefined
  ): string {

    const labels: Record<string, string> = {

      TRAINING: 'Capacitación',
      MEETING: 'Reunión',
      WORKDAY: 'Jornada',
      INVITATION: 'Invitación',
      CAMPAIGN: 'Campaña',
      EVENT: 'Evento',
      COMMITTEE: 'Comité',
      CELEBRATION: 'Celebración',
      OTHER: 'Otra'

    };

    return labels[type || ''] || 'Otra';

  }


  getStatusLabel(
    status: string | null | undefined
  ): string {

    const labels: Record<string, string> = {

      PLANNED: 'Programada',
      SCHEDULED: 'Programada',
      IN_PROGRESS: 'En curso',
      COMPLETED: 'Finalizada',
      CANCELLED: 'Cancelada',
      CANCELED: 'Cancelada'

    };

    return labels[status || ''] || 'Sin especificar';

  }


  getStatusClass(
    status: string | null | undefined
  ): string {

    switch (status) {

      case 'COMPLETED':
        return 'completed';

      case 'CANCELLED':
      case 'CANCELED':
        return 'cancelled';

      case 'IN_PROGRESS':
        return 'in-progress';

      default:
        return 'planned';

    }

  }

}