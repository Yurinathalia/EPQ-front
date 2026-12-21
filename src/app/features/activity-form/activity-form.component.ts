import { Component, OnInit } from '@angular/core';

import { ActivatedRoute, Router } from '@angular/router';

import { Activity } from '../../core/models/activity.model';

import { ActivityService } from '../../core/services/activity.service';


@Component({
  selector: 'app-activity-form',
  standalone: false,
  templateUrl: './activity-form.component.html',
  styleUrls: ['./activity-form.component.scss']
})
export class ActivityFormComponent implements OnInit {

  isEditMode = false;

  activityId: number | null = null;

  saving = false;

  errorMessage = '';


  form: Activity = {

    title: '',

    description: '',

    activityType: '',

    status: 'PLANNED',

    startAt: '',

    endAt: '',

    location: '',

    agenda: '',

    responsable: ''

  };


  constructor(
    private activityService: ActivityService,
    private route: ActivatedRoute,
    private router: Router
  ) {}


  ngOnInit(): void {

    const id = this.route.snapshot.paramMap.get('id');

    if (id !== null) {

      const parsedId = Number(id);

      if (!Number.isInteger(parsedId) || parsedId <= 0) {
        this.errorMessage = 'Identificador de actividad inválido.';
        return;
      }

      this.isEditMode = true;

      this.activityId = parsedId;

      this.loadActivity(parsedId);

    }

  }


  loadActivity(id: number): void {

    this.activityService.getById(id).subscribe({

      next: (response) => {

        this.form = {
          ...response,
          startAt: response.startAt
            ? response.startAt.substring(0, 16)
            : '',
          endAt: response.endAt
            ? response.endAt.substring(0, 16)
            : ''
        };

      },

      error: (error) => {

        console.error(error);

        this.errorMessage =
          'No fue posible cargar la actividad.';

      }

    });

  }


  save(): void {

    this.errorMessage = '';

    if (
      !this.form.title.trim() ||
      !this.form.activityType ||
      !this.form.startAt ||
      !this.form.endAt
    ) {

      this.errorMessage =
        'Completa los campos obligatorios.';

      return;

    }


    if (
      new Date(this.form.endAt).getTime() <
      new Date(this.form.startAt).getTime()
    ) {

      this.errorMessage =
        'La fecha de finalización no puede ser anterior al inicio.';

      return;

    }


    this.saving = true;


    const request$ =
      this.isEditMode && this.activityId !== null

        ? this.activityService.update(
            this.activityId,
            this.form
          )

        : this.activityService.create(this.form);


    request$.subscribe({

      next: () => {

        this.saving = false;

        this.router.navigate(['/activities']);

      },

      error: (error) => {

        console.error(error);

        this.errorMessage =
          'No fue posible guardar la actividad.';

        this.saving = false;

      }

    });

  }

}
