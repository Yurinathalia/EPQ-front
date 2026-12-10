import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { BirthdayService, BirthdayTemplate } from '../../core/services/birthday.service';

@Component({
  selector: 'app-birthday-template-form',
  standalone: false,
  templateUrl: './birthday-template-form.html',
  styleUrls: ['./birthday-template-form.scss']
})
export class BirthdayTemplateFormComponent implements OnInit {
  template: BirthdayTemplate = {
    name: '',
    message: '',
    imageUrl: '',
    active: true
  };

  previewImage: string | null = null;
  previewImageError = false;
  selectedFileName = 'Ningún archivo seleccionado';
  localImageWarning = '';
  saving = false;
  error = '';
  success = '';
  isEdit = false;
  sampleName = 'María González';
  private pendingImageDataUrl: string | null = null;

  constructor(
    private birthdayService: BirthdayService,
    private route: ActivatedRoute,
    private router: Router
  ) {}

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (id) {
      this.isEdit = true;
      this.birthdayService.getTemplate(id).subscribe({
        next: (t) => {
          this.template = { ...t, imageUrl: t.imageUrl ?? '' };
          this.previewImage = t.imageUrl || null;
        this.previewImageError = false;
          if (t.imageUrl && t.imageUrl.startsWith('data:image/')) {
            this.selectedFileName = 'Imagen cargada (local)';
            this.pendingImageDataUrl = t.imageUrl;
            this.template.imageUrl = ''; // no mostrar data url en el campo de URL
          }
        },
        error: () => (this.error = 'No se pudo cargar la plantilla.')
      });
    }
  }

  onFileSelected(event: Event): void {
    const input = event.target;
    if (!(input instanceof HTMLInputElement)) return;
    const file = input.files?.[0];
    if (!file) {
      this.selectedFileName = 'Ningún archivo seleccionado';
      return;
    }
    this.localImageWarning = '';
    this.selectedFileName = file.name;
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : null;
      if (!result) return;
      this.previewImage = result;
        this.previewImageError = false;
      const sizeKb = Math.round((result.length * 3) / 4 / 1024);
      if (sizeKb <= 350) {
        this.pendingImageDataUrl = result;
        this.localImageWarning = `Imagen local cargada (${sizeKb} KB). Se guardará en la plantilla.`;
      } else {
        this.pendingImageDataUrl = null;
        this.localImageWarning = `La imagen pesa aprox. ${sizeKb} KB y es muy grande para guardarla. Se muestra en la vista previa, pero para guardarla usa una URL de imagen optimizada.`;
      }
      // importante: no llenar el campo URL con el data URL
    };
    reader.readAsDataURL(file);
  }

  onImageUrlChange(value: string): void {
    this.template.imageUrl = value;
    const trimmed = (value || '').trim();
    if (trimmed) {
      this.previewImage = trimmed;
      this.pendingImageDataUrl = null;
      this.localImageWarning = '';
      this.selectedFileName = 'Usando URL de imagen';
    } else {
      // si borran la URL, mantener preview local si existe
      this.previewImage = this.pendingImageDataUrl;
      if (!this.pendingImageDataUrl) this.selectedFileName = 'Ningún archivo seleccionado';
    }
  }

  onPreviewImageError(): void {
    this.previewImageError = true;
  }

  previewBossMessage(): string {
    const msg = (this.template.message || '').trim();
    return msg
      .replace(/\{\{\s*nombre\s*\}\}/gi, this.sampleName)
      .replace(/\{\{\s*nombre_completo\s*\}\}/gi, this.sampleName)
      .replace(/\{\{\s*dependencia\s*\}\}/gi, 'EPQ');
  }

  save(): void {
    this.error = '';
    this.success = '';
    if (!this.template.name?.trim()) {
      this.error = 'El nombre de la plantilla es obligatorio.';
      return;
    }
    const url = (this.template.imageUrl || '').trim();
    const imageToSave = url || this.pendingImageDataUrl || null;

    this.saving = true;
    const payload: BirthdayTemplate = {
      ...this.template,
      name: this.template.name.trim(),
      message: (this.template.message || '').trim(),
      imageUrl: imageToSave,
      active: this.template.active ?? true
    };

    const req = this.isEdit && this.template.id
      ? this.birthdayService.updateTemplate(this.template.id, payload)
      : this.birthdayService.createTemplate(payload);

    req.subscribe({
      next: () => {
        this.saving = false;
        this.success = 'Plantilla guardada correctamente.';
        setTimeout(() => this.router.navigate(['/birthday-templates']), 700);
      },
      error: (err) => {
        this.saving = false;
        this.error = err?.error?.message || err?.error?.error || 'No se pudo guardar la plantilla.';
      }
    });
  }
}