

import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  DestroyRef,
  Injector,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { forkJoin } from 'rxjs';

import {
  SupplierCollectionInformation,
  SupplierCollectionInformationUpdate,
  SupplierProfile,
  SupplierProfileApi,
  SupplierProfileUpdate,
} from '../../../../core/api/supplier-profile-api';

import {
  PublicCategoriesService,
  PublicCategory,
} from '../../../../core/api/public-categories.service';

import { AuthService } from '../../../../core/services/auth.service';
import { AccountProfileService } from '../../../../core/services/account-profile.service';

type SupplierCollectionForm = Omit<
  SupplierCollectionInformationUpdate,
  'confirmsActualCollectionLocation'
> & {
  confirmsActualCollectionLocation: boolean;
};

@Component({
  selector: 'app-supplier-profile',
  standalone: true,
  imports: [FormsModule, DatePipe],
  templateUrl: './profile.html',
  styleUrl: './profile.scss',
})
export class SupplierProfileComponent {
  private readonly injector = inject(Injector);
  private readonly api = inject(SupplierProfileApi);
  private readonly categoriesApi = inject(PublicCategoriesService);
  private readonly auth = inject(AuthService);
  private readonly destroy = inject(DestroyRef);

  private generation = 0;
  private profileRead = 0;
  private categoryRead = 0;
  private collectionRead = 0;

  private etag = '';

  private effectVersion = -1;
  private profileVersion = -1;
  private categoryVersion = -1;
  private collectionVersion = -1;

  private profileConfirmationVersion = -1;
  private categoryConfirmationVersion = -1;
  private collectionConfirmationVersion = -1;

  protected readonly profile = signal<SupplierProfile | null>(null);
  protected readonly loading = signal(false);
  protected readonly error = signal('');
  protected readonly message = signal('');
  protected readonly saving = signal(false);
  protected readonly confirmProfile = signal(false);

  protected readonly categories = signal<PublicCategory[]>([]);
  protected readonly assigned = signal<number[]>([]);
  protected readonly selection = signal<number[]>([]);
  protected readonly categoryError = signal('');
  protected readonly categoryLoading = signal(false);
  protected readonly categorySaving = signal(false);
  protected readonly categoryUncertain = signal(false);
  protected readonly confirmCategories = signal(false);

  protected readonly collection =
    signal<SupplierCollectionInformation | null>(null);
  protected readonly collectionLoading = signal(false);
  protected readonly collectionSaving = signal(false);
  protected readonly collectionUncertain = signal(false);
  protected readonly collectionError = signal('');
  protected readonly collectionMessage = signal('');
  protected readonly confirmCollection = signal(false);

  protected form: SupplierProfileUpdate = this.empty();
  protected collectionForm: SupplierCollectionForm =
  this.emptyCollection();

  constructor() {
    effect(() => {
      const version = this.auth.sessionVersion();
      const allowed = this.auth.isApprovedSupplier();

      if (allowed && version === this.effectVersion) return;

      this.effectVersion = allowed ? version : -1;

      this.profileVersion =
        this.categoryVersion =
        this.collectionVersion =
        this.profileConfirmationVersion =
        this.categoryConfirmationVersion =
        this.collectionConfirmationVersion = -1;

      this.generation++;
      this.etag = '';

      this.profile.set(null);
      this.categories.set([]);
      this.assigned.set([]);
      this.selection.set([]);
      this.collection.set(null);

      this.form = this.empty();
      this.collectionForm = this.emptyCollection();

      this.loading.set(false);
      this.categoryLoading.set(false);
      this.collectionLoading.set(false);

      this.saving.set(false);
      this.categorySaving.set(false);
      this.collectionSaving.set(false);
      this.categoryUncertain.set(false);
      this.collectionUncertain.set(false);

      this.confirmProfile.set(false);
      this.confirmCategories.set(false);
      this.confirmCollection.set(false);

      this.error.set('');
      this.categoryError.set('');
      this.collectionError.set('');
      this.message.set('');
      this.collectionMessage.set('');

      if (allowed) {
        untracked(() => {
          this.load();
          this.loadCategories();
          this.loadCollection();
        });
      }
    });

    this.destroy.onDestroy(() => this.generation++);
  }

  private empty(): SupplierProfileUpdate {
    return {
      phone: '',
      district: '',
      companyDescription: '',
      businessOfficialMail: '',
      businessAddress: '',
      cityOrTown: '',
      ownerResidentialAddress: ''
    };
  }

private emptyCollection(): SupplierCollectionForm {
      return {
      collectionAddress: '',
      collectionDistrict: '',
      collectionInstructions: '',
      confirmsActualCollectionLocation: false
    };
  }

  private valid(g: number, session: number): boolean {
    return !this.destroy.destroyed &&
      g === this.generation &&
      session === this.auth.sessionVersion() &&
      this.auth.isApprovedSupplier();
  }

  protected load(updateAccount = false): void {
    if (!this.auth.isApprovedSupplier() || this.saving()) return;

    const g = this.generation;
    const read = ++this.profileRead;
    const session = this.auth.sessionVersion();

    this.loading.set(true);
    this.error.set('');
    this.profile.set(null);
    this.etag = '';
    this.profileVersion = this.profileConfirmationVersion = -1;
    this.confirmProfile.set(false);

    this.api.get().subscribe({
      next: response => {
        if (!this.valid(g, session) || read !== this.profileRead) return;

        this.loading.set(false);

        const p = response.body;
        const tag = response.headers.get('ETag');

        if (
          !p ||
          !tag ||
          !/^"[A-Za-z0-9+/]{11}="$/.test(tag) ||
          !['businessName', 'ownerContactName', 'phone', 'district', 'businessAddress']
            .every(k => typeof (p as unknown as Record<string, unknown>)[k] === 'string')
        ) {
          this.error.set('Profile response or concurrency token is unavailable. Please retry.');
          return;
        }

        this.etag = tag;
        this.profileVersion = session;
        this.profile.set(p);

        if (updateAccount) {
          this.injector.get(AccountProfileService).acceptSupplierProfile(session, p);
        }

        this.form = {
          phone: p.phone,
          district: p.district,
          companyDescription: p.companyDescription ?? '',
          businessOfficialMail: p.businessOfficialMail ?? '',
          businessAddress: p.businessAddress,
          cityOrTown: p.cityOrTown ?? '',
          ownerResidentialAddress: p.ownerResidentialAddress ?? ''
        };
      },
      error: e => {
        if (this.valid(g, session) && read === this.profileRead) {
          this.loading.set(false);
          this.error.set(this.errorText(e));
        }
      }
    });
  }

  protected canSaveProfile(): boolean {
    return this.auth.isApprovedSupplier() &&
      this.profileVersion === this.auth.sessionVersion() &&
      !!this.profile() &&
      !!this.etag &&
      !this.saving();
  }

  protected prepare(): void {
    if (!this.canSaveProfile()) return;

    const f = this.form;

    if (
      !f.phone.trim() ||
      f.phone.trim().length > 32 ||
      !f.district.trim() ||
      f.district.trim().length > 100 ||
      (f.companyDescription?.length ?? 0) > 2000 ||
      !f.businessOfficialMail.trim() ||
      f.businessOfficialMail.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.businessOfficialMail.trim()) ||
      !f.businessAddress.trim() ||
      f.businessAddress.length > 500 ||
      !f.cityOrTown.trim() ||
      f.cityOrTown.length > 100 ||
      !f.ownerResidentialAddress.trim() ||
      f.ownerResidentialAddress.length > 500
    ) {
      this.error.set('Complete the required fields and check their lengths and email format.');
      return;
    }

    this.error.set('');
    this.message.set('');
    this.profileConfirmationVersion = this.profileVersion;
    this.confirmProfile.set(true);
  }

  protected save(): void {
    if (
      !this.confirmProfile() ||
      !this.canSaveProfile() ||
      this.profileConfirmationVersion !== this.auth.sessionVersion()
    ) return;

    const g = this.generation;
    const session = this.auth.sessionVersion();
    const f = this.form;

    const body: SupplierProfileUpdate = {
      phone: f.phone.trim(),
      district: f.district.trim(),
      companyDescription: f.companyDescription?.trim() || null,
      businessOfficialMail: f.businessOfficialMail.trim(),
      businessAddress: f.businessAddress.trim(),
      cityOrTown: f.cityOrTown.trim(),
      ownerResidentialAddress: f.ownerResidentialAddress.trim()
    };

    this.saving.set(true);

    this.api.update(body, this.etag).subscribe({
      next: () => {
        if (!this.valid(g, session)) return;

        this.saving.set(false);
        this.confirmProfile.set(false);
        this.message.set('Profile saved. Refreshing the latest information.');
        this.injector.get(AccountProfileService).invalidateSupplier(session);
        this.load(true);
      },
      error: e => {
        if (!this.valid(g, session)) return;

        this.saving.set(false);
        this.confirmProfile.set(false);
        this.etag = '';
        this.error.set(this.errorText(e));
      }
    });
  }

  protected canSaveCollection(): boolean {
    return this.auth.isApprovedSupplier() &&
      this.collectionVersion === this.auth.sessionVersion() &&
      !this.collectionSaving() && !this.collectionUncertain();
  }

  protected loadCategories(): void {
    if (!this.auth.isApprovedSupplier() || this.categorySaving() || this.categoryUncertain()) return;

    const g = this.generation;
    const read = ++this.categoryRead;
    const session = this.auth.sessionVersion();

    this.categoryLoading.set(true);
    this.categoryVersion = this.categoryConfirmationVersion = -1;
    this.confirmCategories.set(false);
    this.categoryError.set('');

    forkJoin({
      selected: this.api.categories(),
      all: this.categoriesApi.list()
    }).subscribe({
      next: ({ selected, all }) => {
        if (!this.valid(g, session) || read !== this.categoryRead) return;

        this.categoryLoading.set(false);

        if (
          !Array.isArray(selected?.categoryIds) ||
          !selected.categoryIds.every(id => Number.isInteger(id) && id > 0)
        ) {
          this.categoryError.set('Category assignments could not be verified.');
          return;
        }

        this.categoryVersion = session;
        this.categories.set(all);
        this.assigned.set(selected.categoryIds);
        this.selection.set([...selected.categoryIds]);
      },
      error: e => {
        if (this.valid(g, session) && read === this.categoryRead) {
          this.categoryLoading.set(false);
          this.categoryError.set(this.errorText(e));
        }
      }
    });
  }

  protected eligible(): PublicCategory[] {
    const all = this.categories();
    const byId = new Map(all.map(c => [c.id, c]));

    return all.filter(c => {
      const parent = c.parentId === null ? undefined : byId.get(c.parentId);
      const root = parent?.parentId == null ? parent : byId.get(parent.parentId);

      return c.isActive &&
        parent?.isActive &&
        root?.isActive &&
        root.parentId === null &&
        root.code === 'electronics';
    });
  }

  protected isEligible(id: number): boolean {
    return this.eligible().some(c => c.id === id);
  }

  protected toggle(id: number, checked: boolean): void {
    if (!this.categoryCurrent()) return;

    this.confirmCategories.set(false);
    this.categoryConfirmationVersion = -1;

    this.selection.update(ids =>
      checked ? [...new Set([...ids, id])] : ids.filter(x => x !== id)
    );
  }

  protected categoryCurrent(): boolean {
    return this.auth.isApprovedSupplier() &&
      this.categoryVersion === this.auth.sessionVersion() && !this.categoryUncertain();
  }

  protected prepareCategories(): void {
    if (!this.categoryCurrent() || this.categorySaving()) return;

    this.categoryConfirmationVersion = this.categoryVersion;
    this.confirmCategories.set(true);
  }

  protected saveCategories(): void {
    if (
      !this.confirmCategories() ||
      this.categorySaving() ||
      !this.categoryCurrent() ||
      this.categoryConfirmationVersion !== this.auth.sessionVersion()
    ) return;

    const g = this.generation;
    const session = this.auth.sessionVersion();

    this.categorySaving.set(true);

    this.api.replaceCategories([...this.selection()]).subscribe({
      next: () => {
        if (!this.valid(g, session)) return;

        this.categorySaving.set(false);
        this.confirmCategories.set(false);
        this.message.set('Categories saved.');
        this.loadCategories();
      },
      error: e => {
        if (!this.valid(g, session)) return;

        this.categorySaving.set(false);
        this.confirmCategories.set(false);
        if (this.ambiguous(e)) {
          this.categoryUncertain.set(true);
          this.categoryError.set('The category update outcome is uncertain. Contact support before submitting another change.');
        } else {
          this.categoryError.set(this.errorText(e));
        }
      }
    });
  }

  protected categoryName(id: number): string {
    return this.categories().find(c => c.id === id)?.name ??
      `Category #${id} (unavailable)`;
  }

  protected loadCollection(): void {
    if (!this.auth.isApprovedSupplier() || this.collectionSaving() || this.collectionUncertain()) return;

    const g = this.generation;
    const read = ++this.collectionRead;
    const session = this.auth.sessionVersion();

    this.collectionLoading.set(true);
    this.collectionError.set('');
    this.collection.set(null);
    this.collectionVersion = this.collectionConfirmationVersion = -1;
    this.confirmCollection.set(false);

    this.api.collectionInformation().subscribe({
      next: response => {
        if (!this.valid(g, session) || read !== this.collectionRead) return;

        this.collectionLoading.set(false);

        if (
          !response ||
          typeof response.collectionAddress !== 'string' ||
          typeof response.collectionDistrict !== 'string' ||
          (response.collectionInstructions !== null &&
            typeof response.collectionInstructions !== 'string') ||
          typeof response.collectionDetailsAttestedAtUtc !== 'string'
        ) {
          this.collectionError.set('Collection information could not be verified.');
          return;
        }

        this.collectionVersion = session;
        this.collection.set(response);

        this.collectionForm = {
          collectionAddress: response.collectionAddress,
          collectionDistrict: response.collectionDistrict,
          collectionInstructions: response.collectionInstructions ?? '',
          confirmsActualCollectionLocation: false
        };
      },
      error: e => {
        if (!this.valid(g, session) || read !== this.collectionRead) return;

        this.collectionLoading.set(false);

        if (e instanceof HttpErrorResponse && e.status === 404) {
          this.collectionVersion = session;
          this.collectionForm = this.emptyCollection();
          return;
        }

        this.collectionError.set(this.errorText(e));
      }
    });
  }

  protected prepareCollection(): void {
    if (!this.canSaveCollection()) return;

    const f = this.collectionForm;

    if (
      !f.collectionAddress.trim() ||
      f.collectionAddress.trim().length > 500 ||
      !f.collectionDistrict.trim() ||
      f.collectionDistrict.trim().length > 100 ||
      (f.collectionInstructions?.length ?? 0) > 1000
    ) {
      this.collectionError.set('Enter a collection address and district within the allowed lengths.');
      return;
    }

    if (!f.confirmsActualCollectionLocation) {
      this.collectionError.set('Confirm that these details describe the actual collection location.');
      return;
    }

    this.collectionError.set('');
    this.message.set('');
    this.collectionConfirmationVersion = this.collectionVersion;
    this.confirmCollection.set(true);
  }

  protected saveCollection(): void {
    if (
      !this.confirmCollection() ||
      !this.canSaveCollection() ||
      this.collectionConfirmationVersion !== this.auth.sessionVersion()
    ) return;

    const g = this.generation;
    const session = this.auth.sessionVersion();
    const f = this.collectionForm;

    const body: SupplierCollectionInformationUpdate = {
      collectionAddress: f.collectionAddress.trim(),
      collectionDistrict: f.collectionDistrict.trim(),
      collectionInstructions: f.collectionInstructions?.trim() || null,
      confirmsActualCollectionLocation: true
    };

    this.collectionSaving.set(true);
    this.collectionError.set('');

    this.api.updateCollectionInformation(body).subscribe({
      next: response => {
        if (!this.valid(g, session)) return;

        this.collectionSaving.set(false);
        this.confirmCollection.set(false);

        if (
          !response ||
          typeof response.collectionAddress !== 'string' ||
          typeof response.collectionDistrict !== 'string' ||
          typeof response.collectionDetailsAttestedAtUtc !== 'string'
        ) {
          this.collectionUncertain.set(true);
          this.collectionError.set('The saved collection information could not be verified. Contact support before submitting again.');
          return;
        }

        this.message.set('Collection information saved. Refreshing the latest information.');
        this.loadCollection();
      },
      error: e => {
        if (!this.valid(g, session)) return;

        this.collectionSaving.set(false);
        this.confirmCollection.set(false);
        if (this.ambiguous(e)) {
          this.collectionUncertain.set(true);
          this.collectionError.set('The collection update outcome is uncertain. Contact support before submitting another change.');
        } else {
          this.collectionError.set(this.errorText(e));
        }
      }
    });
  }

  private ambiguous(e: unknown): boolean {
    return !(e instanceof HttpErrorResponse) || ![400, 401, 403, 404, 409, 412, 428, 429].includes(e.status);
  }

  private errorText(e: unknown): string {
    if (e instanceof HttpErrorResponse) {
      if (e.status === 401) return 'Your session has expired.';
      if (e.status === 403) return 'Access requires an active, approved supplier account.';
      if (e.status === 412) return 'The profile changed elsewhere. Reload before saving again.';
      if (e.status === 428) return 'The profile version is required. Reload before saving again.';
      if (e.status === 400) return 'The server rejected the submitted information. Review your entries and category eligibility.';
    }

    return 'The request could not be completed. Reload before trying again.';
  }
}
