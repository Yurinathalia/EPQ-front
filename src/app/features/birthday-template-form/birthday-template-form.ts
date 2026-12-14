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
  imageProcessing = false;
  saving = false;
  error = '';
  success = '';
  isEdit = false;
  sampleName = 'María González';
  private pendingImageDataUrl: string | null = null;

  // Limite del formulario: la imagen se optimiza para no superar este peso.
  private static readonly MAX_STORED_KB = 300;
  private static readonly MAX_SIDE = 1200;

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
    this.previewImageError = false;
    this.imageProcessing = true;

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : null;
      if (!result) {
        this.imageProcessing = false;
        this.localImageWarning = 'No se pudo leer la imagen. Intenta de nuevo.';
        return;
      }
      this.previewImage = result;
      this.previewImageError = false;
      const originalKb = this.dataUrlKb(result);

      if (originalKb <= BirthdayTemplateFormComponent.MAX_STORED_KB) {
        this.pendingImageDataUrl = result;
        this.template.imageUrl = ''; // se guarda la imagen local, no el campo URL
        this.localImageWarning = `Imagen cargada (${originalKb} KB). Se guardará en la plantilla.`;
        this.imageProcessing = false;
        return;
      }

      this.localImageWarning = `Optimizando imagen (${originalKb} KB)...`;
      this.compressImage(result)
        .then((compressed) => {
          this.previewImage = compressed;
          this.previewImageError = false;
          this.pendingImageDataUrl = compressed;
          this.template.imageUrl = ''; // se guarda la imagen local, no el campo URL
          this.localImageWarning = `Imagen optimizada automáticamente: ${originalKb} KB → ${this.dataUrlKb(compressed)} KB. Se guardará en la plantilla.`;
          this.imageProcessing = false;
        })
        .catch(() => {
          this.pendingImageDataUrl = null;
          this.localImageWarning = `La imagen pesa ${originalKb} KB y no se pudo optimizar. Prueba con otra foto o usa una URL de imagen.`;
          this.imageProcessing = false;
        });
    };
    reader.onerror = () => {
      this.imageProcessing = false;
      this.localImageWarning = 'No se pudo leer la imagen. Intenta de nuevo.';
    };
    reader.readAsDataURL(file);
  }

  /** Redimensiona y comprime la imagen para que quepa en el correo (JPEG <= ~300 KB). */
  private compressImage(source: string): Promise<string> {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        try {
          const naturalWidth = img.naturalWidth || img.width;
          const naturalHeight = img.naturalHeight || img.height;
          if (!naturalWidth || !naturalHeight) {
            reject(new Error('La imagen no tiene dimensiones válidas.'));
            return;
          }

          const canvas = document.createElement('canvas');
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            reject(new Error('El navegador no permite procesar la imagen.'));
            return;
          }

          const draw = (width: number, height: number, quality: number): string => {
            canvas.width = width;
            canvas.height = height;
            ctx.fillStyle = '#ffffff'; // fondo blanco si la foto tenía transparencia
            ctx.fillRect(0, 0, width, height);
            ctx.drawImage(img, 0, 0, width, height);
            return canvas.toDataURL('image/jpeg', quality);
          };

          const scale = Math.min(1, BirthdayTemplateFormComponent.MAX_SIDE / Math.max(naturalWidth, naturalHeight));
          let width = Math.max(1, Math.round(naturalWidth * scale));
          let height = Math.max(1, Math.round(naturalHeight * scale));

          let quality = 0.82;
          let dataUrl = draw(width, height, quality);

          // 1) Bajar la calidad mientras siga pesando demasiado.
          while (this.dataUrlKb(dataUrl) > BirthdayTemplateFormComponent.MAX_STORED_KB && quality > 0.5) {
            quality = Math.max(0.5, Math.round((quality - 0.08) * 100) / 100);
            dataUrl = draw(width, height, quality);
          }

          // 2) Si aún no alcanza, reducir dimensiones.
          while (this.dataUrlKb(dataUrl) > BirthdayTemplateFormComponent.MAX_STORED_KB && Math.max(width, height) > 480) {
            width = Math.max(1, Math.round(width * 0.78));
            height = Math.max(1, Math.round(height * 0.78));
            dataUrl = draw(width, height, Math.max(0.55, quality));
          }

          if (this.dataUrlKb(dataUrl) > BirthdayTemplateFormComponent.MAX_STORED_KB) {
            reject(new Error('La imagen sigue siendo demasiado pesada.'));
            return;
          }
          resolve(dataUrl);
        } catch (err) {
          reject(err);
        }
      };
      img.onerror = () => reject(new Error('No se pudo abrir la imagen.'));
      img.src = source;
    });
  }

  private dataUrlKb(dataUrl: string): number {
    return Math.round((dataUrl.length * 3) / 4 / 1024);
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
    if (this.imageProcessing) {
      this.error = 'Espera a que termine de optimizar la imagen.';
      return;
    }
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