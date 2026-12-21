import { Component, OnInit } from '@angular/core';

import { ActivatedRoute } from '@angular/router';

import { Activity } from '../../core/models/activity.model';

import { ActivityService } from '../../core/services/activity.service';


@Component({
  selector: 'app-activity-detail',
  standalone: false,
  templateUrl: './activity-detail.component.html',
  styleUrls: ['./activity-detail.component.scss']
})
export class ActivityDetailComponent implements OnInit {

  activity: Activity | null = null;

  loading = false;

  errorMessage = '';


  constructor(
    private route: ActivatedRoute,
    private activityService: ActivityService
  ) {}


  ngOnInit(): void {

    const id = this.route.snapshot.paramMap.get('id');

    if (id !== null) {

      const activityId = Number(id);

      if (Number.isInteger(activityId) && activityId > 0) {
        this.loadActivity(activityId);
      } else {
        this.errorMessage = 'Identificador de actividad inválido.';
      }

    } else {

      this.errorMessage =
        'No se ha seleccionado ninguna actividad.';

    }

  }


  loadActivity(id: number): void {

    this.loading = true;

    this.activityService.getById(id).subscribe({

      next: (response) => {

        this.activity = response;

        this.loading = false;

      },

      error: (error) => {

        console.error(error);

        this.errorMessage =
          'No fue posible cargar la actividad.';

        this.loading = false;

      }

    });

  }


  getStatusLabel(status: string): string {

    const labels: Record<string, string> = {
      PLANNED: 'Programada',
      SCHEDULED: 'Programada',
      IN_PROGRESS: 'En curso',
      COMPLETED: 'Finalizada',
      CANCELLED: 'Cancelada',
      CANCELED: 'Cancelada'
    };

    return labels[status] || 'Sin especificar';

  }


  getActivityTypeLabel(type: string): string {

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

    return labels[type] || 'Otra';

  }

}
