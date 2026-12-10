import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { BirthdayService, BirthdaySettings, BirthdayTemplate } from '../../core/services/birthday.service';

@Component({
  selector: 'app-birthday-templates',
  standalone: false,
  templateUrl: './birthday-templates.html',
  styleUrls: ['./birthday-templates.scss']
})
export class BirthdayTemplatesComponent implements OnInit {
  templates: BirthdayTemplate[] = [];
  loading = false;
  error = '';
  success = '';
  settings: BirthdaySettings = { sendMode: 'MANUAL', selectionMode: 'MANUAL', defaultTemplateId: null };
  savingSettings = false;
  pendingDelete: BirthdayTemplate | null = null;
  deleting = false;
  brokenImages = new Set<number>();

  constructor(private birthdayService: BirthdayService, private router: Router) {}

  ngOnInit(): void {
    this.load();
    this.loadSettings();
  }

  load(): void {
    this.loading = true;
    this.birthdayService.getTemplates().subscribe({
      next: (data) => { this.templates = data ?? []; this.loading = false; },
      error: () => { this.error = 'No se pudieron cargar las plantillas.'; this.loading = false; }
    });
  }

  loadSettings(): void {
    this.birthdayService.getSettings().subscribe({
      next: (s) => this.settings = s,
      error: () => { /* usa valores por defecto */ }
    });
  }

  edit(template: BirthdayTemplate): void {
    if (template.id) this.router.navigate(['/birthday-template-form', template.id]);
  }

  remove(template: BirthdayTemplate): void {
    if (!template.id) return;
    if (template.isDefault) { this.error = 'No puedes eliminar la plantilla predeterminada.'; return; }
    this.error = '';
    this.success = '';
    this.pendingDelete = template;
  }

  cancelDelete(): void {
    if (this.deleting) return;
    this.pendingDelete = null;
  }

  confirmDelete(): void {
    const template = this.pendingDelete;
    if (!template?.id || this.deleting) return;
    this.deleting = true;
    this.error = '';
    this.success = '';
    this.birthdayService.deleteTemplate(template.id).subscribe({
      next: () => {
        this.deleting = false;
        this.pendingDelete = null;
        this.success = 'Plantilla eliminada correctamente.';
        this.load();
      },
      error: (err) => {
        this.deleting = false;
        this.pendingDelete = null;
        this.error = err?.error?.message || err?.error?.error || 'No se pudo eliminar la plantilla.';
      }
    });
  }

  setDefault(template: BirthdayTemplate): void {
    if (!template.id) return;
    this.settings.defaultTemplateId = template.id;
    this.settings.selectionMode = 'MANUAL';
    this.saveSettings('Plantilla predeterminada guardada.');
  }

  onDefaultCheck(template: BirthdayTemplate, event: Event): void {
    const checked = !!(event.target as HTMLInputElement)?.checked;
    if (!template.id) return;
    if (checked) {
      if (template.isDefault) return;
      this.settings.defaultTemplateId = template.id;
      this.settings.selectionMode = 'MANUAL';
      this.saveSettingsSilent();
      return;
    }
    if (template.isDefault) {
      this.clearDefault();
    }
  }

  clearDefault(): void {
    this.error = ''; this.savingSettings = true;
    const payload: BirthdaySettings = { ...this.settings, selectionMode: 'MANUAL', defaultTemplateId: null };
    this.birthdayService.saveSettings(payload).subscribe({
      next: (s) => { this.settings = s; this.savingSettings = false; this.load(); },
      error: (err) => { this.savingSettings = false; this.error = err?.error?.message || err?.error?.error || 'No se pudo quitar la plantilla predeterminada.'; }
    });
  }

  saveSettingsSilent(): void {
    this.error = ''; this.savingSettings = true;
    if (this.settings.selectionMode === 'RANDOM') this.settings.defaultTemplateId = null;
    this.birthdayService.saveSettings(this.settings).subscribe({
      next: (s) => { this.settings = s; this.savingSettings = false; this.load(); },
      error: (err) => { this.savingSettings = false; this.error = err?.error?.message || err?.error?.error || 'No se pudo guardar la configuración.'; }
    });
  }

  saveSettings(okMsg = 'Configuración guardada.'): void {
    this.error = ''; this.success = ''; this.savingSettings = true;
    if (this.settings.selectionMode === 'RANDOM') this.settings.defaultTemplateId = null;
    this.birthdayService.saveSettings(this.settings).subscribe({
      next: (s) => { this.settings = s; this.savingSettings = false; this.success = okMsg; this.load(); },
      error: (err) => { this.savingSettings = false; this.error = err?.error?.message || err?.error?.error || 'No se pudo guardar la configuración.'; }
    });
  }

  markImageBroken(template: BirthdayTemplate): void {
    if (template.id != null) this.brokenImages.add(template.id);
  }

  isImageBroken(template: BirthdayTemplate): boolean {
    return template.id != null && this.brokenImages.has(template.id);
  }

  isExternalImage(url?: string | null): boolean {
    return !!url && /^https?:\/\//i.test(url);
  }
}
