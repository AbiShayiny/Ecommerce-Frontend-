import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, effect, inject, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminCategoriesApi, AdminCategory } from '../../../../core/api/admin-categories-api';
import { AuthService } from '../../../../core/services/auth.service';
import { StatusBadgeComponent } from '../../../../shared/components/status-badge/status-badge';

@Component({ selector: 'app-admin-categories', standalone: true, imports: [FormsModule, StatusBadgeComponent], templateUrl: './categories.html', styleUrl: './categories.scss' })
export class AdminCategoriesComponent {
  private readonly api = inject(AdminCategoriesApi);
  private readonly auth = inject(AuthService);
  private readonly destroy = inject(DestroyRef);
  private listVersion = 0;
  private detailVersion = 0;
  private mutationVersion = 0;
  private effectVersion = -1; private listSession = -1; private detailSession = -1; private confirmationSession = -1;
  protected readonly categories = signal<AdminCategory[]>([]);
  protected readonly loading = signal(false);
  protected readonly loaded = signal(false);
  protected readonly listError = signal('');
  protected readonly selected = signal<AdminCategory | null>(null);
  protected readonly detailId = signal<number | null>(null);
  protected readonly detailLoading = signal(false);
  protected readonly detailError = signal('');
  protected readonly editing = signal<AdminCategory | null>(null);
  protected readonly name = signal('');
  protected readonly code = signal('');
  protected readonly description = signal('');
  protected readonly parentId = signal<number | null>(null);
  protected readonly confirmation = signal<'save' | 'deactivate' | 'reactivate' | null>(null);
  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly message = signal('');
  protected readonly rows = computed(() => {
    const all = this.categories(), seen = new Set<number>(), rows: { category: AdminCategory; depth: number }[] = [];
    const visit = (category: AdminCategory, depth: number) => { if (seen.has(category.id)) return; seen.add(category.id); rows.push({ category, depth }); all.filter(item => item.parentId === category.id).forEach(item => visit(item, depth + 1)); };
    all.filter(item => item.parentId === null || !all.some(parent => parent.id === item.parentId)).forEach(item => visit(item, 0));
    all.forEach(item => visit(item, 0));
    return rows;
  });
  protected readonly parentOptions = computed(() => {
    const all = this.categories(), current = this.editing(), root = all.find(item => item.code === 'electronics' && item.parentId === null);
    if (!root || !root.isActive || current?.code === 'electronics') return [];
    const hasChildren = !!current && all.some(item => item.parentId === current.id);
    return all.filter(item => (item.id === root.id || item.parentId === root.id) && item.id !== current?.id &&
      (!current || !current.isActive || item.isActive) && !(hasChildren && item.id !== root.id));
  });
  protected readonly children = computed(() => this.categories().filter(item => item.parentId === this.selected()?.id));
  constructor() {
    effect(() => {
      const session = this.auth.session(); const version = this.auth.sessionVersion();
      if (session.status === 'authenticated' && session.role === 'Admin' && version === this.effectVersion) return;
      this.effectVersion = session.status === 'authenticated' && session.role === 'Admin' ? version : -1;
      this.listSession = this.detailSession = this.confirmationSession = -1;
      this.listVersion++; this.detailVersion++; this.mutationVersion++;
      this.categories.set([]); this.loaded.set(false); this.selected.set(null); this.detailId.set(null); this.detailLoading.set(false);
      this.loading.set(false); this.saving.set(false); this.listError.set(''); this.detailError.set(''); this.error.set(''); this.message.set('');
      untracked(() => { this.reset(); if (session.status === 'authenticated' && session.role === 'Admin') this.load(); });
    });
    this.destroy.onDestroy(() => { this.listVersion++; this.detailVersion++; this.mutationVersion++; });
  }
  private valid(session: number): boolean { return !this.destroy.destroyed && this.auth.sessionVersion() === session && this.auth.isAdminSignedIn(); }
  protected load(): void {
    if (!this.auth.isAdminSignedIn()) return;
    const request = ++this.listVersion, session = this.auth.sessionVersion();
    this.loading.set(true); this.loaded.set(false); this.listSession = this.confirmationSession = -1; this.confirmation.set(null); this.listError.set(''); this.categories.set([]);
    this.api.list().subscribe({ next: data => { if (request === this.listVersion && this.valid(session)) { this.categories.set(data); this.listSession = session; this.loaded.set(true); this.loading.set(false); } }, error: error => { if (request === this.listVersion && this.valid(session)) { this.loading.set(false); this.listError.set(this.errorMessage(error)); } } });
  }
  protected view(id: number): void {
    if (!this.auth.isAdminSignedIn() || this.saving()) return;
    const request = ++this.detailVersion, session = this.auth.sessionVersion();
    this.detailSession = -1; this.detailId.set(id); this.selected.set(null); this.detailLoading.set(true); this.detailError.set(''); this.reset();
    this.api.detail(id).subscribe({ next: data => { if (request === this.detailVersion && this.valid(session)) { this.detailSession = session; this.selected.set(data); this.detailLoading.set(false); } }, error: error => { if (request === this.detailVersion && this.valid(session)) { this.detailLoading.set(false); this.detailError.set(this.errorMessage(error)); } } });
  }
  protected edit(): void {
    const category = this.selected(); if (!category || this.detailSession !== this.auth.sessionVersion() || this.listSession !== this.auth.sessionVersion() || this.saving() || !this.auth.isAdminSignedIn()) return;
    this.editing.set(category); this.name.set(category.name); this.description.set(category.description ?? ''); this.parentId.set(category.parentId); this.error.set(''); this.message.set('');
  }
  protected reset(): void { this.confirmationSession = -1; this.editing.set(null); this.name.set(''); this.code.set(''); this.description.set(''); this.parentId.set(null); this.confirmation.set(null); this.error.set(''); }
  protected prepareSave(): void {
    if (!this.auth.isAdminSignedIn() || this.saving() || this.listSession !== this.auth.sessionVersion() || (this.editing() && this.detailSession !== this.auth.sessionVersion())) return;
    const name = this.name().trim(), code = this.code().trim(), parent = this.parentId(), current = this.editing();
    if (!name || name.length > 200 || this.description().length > 2000 || (!current && code && (code.length > 64 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(code)))) { this.error.set('Enter a name up to 200 characters, a valid lowercase code up to 64 characters, and a description up to 2000 characters.'); return; }
    if (!this.loaded() || (current?.code !== 'electronics' && (parent === null || !this.parentOptions().some(item => item.id === parent)))) { this.error.set('Select an eligible parent in the Electronics hierarchy.'); return; }
    if (current && !current.rowVersion) { this.error.set('Reload category details before editing.'); return; }
    this.error.set(''); this.confirmationSession = this.auth.sessionVersion(); this.confirmation.set('save');
  }
  protected canReactivate(category: AdminCategory): boolean {
    const all = this.categories(), root = all.find(item => item.code === 'electronics' && item.parentId === null);
    const parent = all.find(item => item.id === category.parentId);
    return this.loaded() && !!root?.isActive && !!parent?.isActive && (parent.id === root.id || parent.parentId === root.id);
  }
  protected prepareStatus(action: 'deactivate' | 'reactivate'): void {
    const category = this.selected();
    if (!this.auth.isAdminSignedIn() || this.listSession !== this.auth.sessionVersion() || this.detailSession !== this.auth.sessionVersion() || this.saving() || !category || category.code === 'electronics' || (action === 'deactivate') !== category.isActive || (action === 'reactivate' && !this.canReactivate(category))) return;
    this.error.set(''); this.confirmationSession = this.auth.sessionVersion(); this.confirmation.set(action);
  }
  protected submit(): void {
    const action = this.confirmation(), category = this.selected(), edit = this.editing();
    if (!this.auth.isAdminSignedIn() || this.saving() || !action || this.confirmationSession !== this.auth.sessionVersion() || this.listSession !== this.auth.sessionVersion() || (category && this.detailSession !== this.auth.sessionVersion())) return;
    if (action === 'save') {
      this.prepareSave(); if (this.confirmation() !== 'save' || this.error()) return;
      if (edit && (!category || category.id !== edit.id)) return;
    } else if (!category || category.code === 'electronics' || (action === 'deactivate') !== category.isActive || (action === 'reactivate' && !this.canReactivate(category))) return;
    const request = ++this.mutationVersion, session = this.auth.sessionVersion();
    this.saving.set(true); this.error.set(''); this.message.set('');
    const name = this.name().trim(), description = this.description().trim() || null;
    const operation = action === 'save' ? (edit ? this.api.update(edit.id, { name, description, parentId: this.parentId(), isActive: edit.isActive, rowVersion: edit.rowVersion }) : this.api.create({ code: this.code().trim(), name, description, parentId: this.parentId() })) : action === 'deactivate' ? this.api.deactivate(category!.id) : this.api.reactivate(category!.id);
    operation.subscribe({ next: value => { if (request === this.mutationVersion && this.valid(session)) { this.saving.set(false); this.reset(); this.message.set('Category saved.'); this.load(); this.view(value.id); } }, error: error => { if (request === this.mutationVersion && this.valid(session)) { this.saving.set(false); this.confirmation.set(null); this.error.set(this.errorMessage(error)); } } });
  }
  private errorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 401) return 'Your session has expired. Please sign in again.';
      if (error.status === 403) return 'You are not authorized to manage categories.';
      if (error.status === 404) return 'Category not found. Reload the list.';
      if (error.status === 409) return 'The category changed or the name or code already exists. Reload and check before trying again.';
      if (error.status === 400) return 'The category or parent is invalid. Check the values and active hierarchy.';
      if (error.status === 503) return 'The Electronics root or category service is unavailable.';
    }
    return 'Unable to complete the request. A write may have succeeded; reload before trying again.';
  }
}
