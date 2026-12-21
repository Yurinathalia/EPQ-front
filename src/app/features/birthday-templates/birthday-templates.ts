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
  settingsDraft: BirthdaySettings = { sendMode: 'MANUAL', selectionMode: 'MANUAL', defaultTemplateId: null };
  showSettings = false;
  showUnsavedSettingsConfirm = false;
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
      next: (s) => this.settings = this.normalizeSettings(s),
      error: () => { /* usa valores por defecto */ }
    });
  }

  get activeTemplates(): BirthdayTemplate[] {
    return this.templates.filter(t => t.active && t.id != null);
  }

  get settingsDirty(): boolean {
    return !this.sameSettings(this.settingsDraft, this.settings);
  }

  get manualDefaultMissing(): boolean {
    return this.settingsDraft.selectionMode === 'MANUAL' && !this.settingsDraft.defaultTemplateId;
  }

  get canSaveSettings(): boolean {
    if (this.savingSettings) return false;
    if (this.settingsDraft.selectionMode === 'MANUAL') {
      if (!this.settingsDraft.defaultTemplateId) return false;
      const exists = this.activeTemplates.some(t => t.id === this.settingsDraft.defaultTemplateId);
      if (!exists) return false;
    }
    return true;
  }

  openSettings(): void {
    this.error = '';
    this.success = '';
    this.settingsDraft = this.normalizeSettings(this.settings);
    this.showUnsavedSettingsConfirm = false;
    this.showSettings = true;
  }

  requestCloseSettings(): void {
    if (this.savingSettings) return;
    if (this.settingsDirty) {
      this.showUnsavedSettingsConfirm = true;
      return;
    }
    this.closeSettings();
  }

  closeSettings(): void {
    this.showSettings = false;
    this.showUnsavedSettingsConfirm = false;
    this.settingsDraft = this.normalizeSettings(this.settings);
  }

  continueEditingSettings(): void {
    this.showUnsavedSettingsConfirm = false;
  }

  discardSettingsChanges(): void {
    this.showUnsavedSettingsConfirm = false;
    this.closeSettings();
  }

  saveSettingsAndClose(): void {
    this.saveSettings('Configuración guardada.', true);
  }

  onSelectionModeChange(mode: 'MANUAL' | 'RANDOM'): void {
    if (mode === 'RANDOM') {
      this.settingsDraft.defaultTemplateId = null;
    }
  }

  saveSettings(okMsg = 'Configuración guardada.', closeAfterSave = false): void {
    this.error = '';
    this.success = '';

    if (this.settingsDraft.selectionMode === 'MANUAL' && !this.settingsDraft.defaultTemplateId) {
      this.error = 'Selecciona una plantilla predeterminada para el modo manual.';
      return;
    }

    const payload = this.normalizeSettings(this.settingsDraft);
    if (payload.selectionMode === 'RANDOM') payload.defaultTemplateId = null;

    this.savingSettings = true;
    this.birthdayService.saveSettings(payload).subscribe({
      next: (s) => {
        this.settings = this.normalizeSettings(s);
        this.settingsDraft = this.normalizeSettings(s);
        this.savingSettings = false;
        this.success = okMsg;
        this.showUnsavedSettingsConfirm = false;
        if (closeAfterSave) {
          this.showSettings = false;
        }
        this.load();
      },
      error: (err) => {
        this.savingSettings = false;
        this.error = err?.error?.message || err?.error?.error || 'No se pudo guardar la configuración.';
      }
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

  markImageBroken(template: BirthdayTemplate): void {
    if (template.id != null) this.brokenImages.add(template.id);
  }

  isImageBroken(template: BirthdayTemplate): boolean {
    return template.id != null && this.brokenImages.has(template.id);
  }

  isExternalImage(url?: string | null): boolean {
    return !!url && /^https?:\/\//i.test(url);
  }

  private normalizeSettings(s: BirthdaySettings | null | undefined): BirthdaySettings {
    const sendMode = s?.sendMode === 'AUTO' ? 'AUTO' : 'MANUAL';
    const selectionMode = s?.selectionMode === 'RANDOM' ? 'RANDOM' : 'MANUAL';
    const defaultTemplateId = s?.defaultTemplateId ?? null;
    return { ...s, sendMode, selectionMode, defaultTemplateId };
  }

  private sameSettings(a: BirthdaySettings, b: BirthdaySettings): boolean {
    return a.sendMode === b.sendMode
      && a.selectionMode === b.selectionMode
      && (a.defaultTemplateId ?? null) === (b.defaultTemplateId ?? null);
  }
}
