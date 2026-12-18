
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { ApiUrl } from './api-url';

export interface SupplierProfile {
  businessName: string;
  ownerContactName: string;
  phone: string;
  district: string;
  companyDescription: string | null;
  businessOfficialMail: string | null;
  businessAddress: string;
  cityOrTown: string | null;
  ownerResidentialAddress: string | null;
}

export interface SupplierProfileUpdate {
  phone: string;
  district: string;
  companyDescription: string | null;
  businessOfficialMail: string;
  businessAddress: string;
  cityOrTown: string;
  ownerResidentialAddress: string;
}

export interface SupplierCollectionInformation {
  collectionAddress: string;
  collectionDistrict: string;
  collectionInstructions: string | null;
  collectionDetailsAttestedAtUtc: string;
}

export interface SupplierCollectionInformationUpdate {
  collectionAddress: string;
  collectionDistrict: string;
  collectionInstructions: string | null;
  confirmsActualCollectionLocation: true;
}

@Injectable({ providedIn: 'root' })
export class SupplierProfileApi {
  private readonly http = inject(HttpClient);
  private readonly urls = inject(ApiUrl);

  get() {
    return this.http.get<SupplierProfile>(
      this.urls.resolve('supplier/profile'),
      { observe: 'response' },
    );
  }

  update(value: SupplierProfileUpdate, etag: string) {
    return this.http.put<SupplierProfile>(
      this.urls.resolve('supplier/profile'),
      value,
      {
        headers: new HttpHeaders({ 'If-Match': etag }),
        observe: 'response',
      },
    );
  }

  collectionInformation() {
    return this.http.get<SupplierCollectionInformation>(
      this.urls.resolve('supplier/collection-information'),
    );
  }

  updateCollectionInformation(
    value: SupplierCollectionInformationUpdate,
  ) {
    return this.http.put<SupplierCollectionInformation>(
      this.urls.resolve('supplier/collection-information'),
      value,
    );
  }

  categories() {
    return this.http.get<{ categoryIds: number[] }>(
      this.urls.resolve('supplier/categories'),
    );
  }

  replaceCategories(categoryIds: number[]) {
    return this.http.put<void>(
      this.urls.resolve('supplier/categories'),
      { categoryIds },
    );
  }
}
