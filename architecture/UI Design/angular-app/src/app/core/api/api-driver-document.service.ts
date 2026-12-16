import { Injectable, inject } from '@angular/core';
import { map, timeout } from 'rxjs';
import { ApiClientService } from './api-client.service';

export type DriverLicenseStatus = 'valid' | 'expiring_soon' | 'expired' | 'not_recorded';
export interface DriverDocumentRecord {
  driver_uuid: string;
  name: string;
  license: { number: string; expiry_date: string | null; status: DriverLicenseStatus };
  downloads: never[];
}
export interface DriverDocuments { records: DriverDocumentRecord[]; generated_at: string; }

@Injectable({ providedIn: 'root' })
export class ApiDriverDocumentService {
  private readonly api = inject(ApiClientService);
  list() {
    return this.api.get<DriverDocuments>('account/driver/documents').pipe(
      timeout(25000),
      map((r) => {
        const d = r.data;
        if (!r.success || !d || !Array.isArray(d.records) || typeof d.generated_at !== 'string'
          || !d.records.every((v) => typeof v?.driver_uuid === 'string' && typeof v.name === 'string'
            && typeof v.license?.number === 'string' && (v.license.expiry_date === null || typeof v.license.expiry_date === 'string')
            && ['valid', 'expiring_soon', 'expired', 'not_recorded'].includes(v.license.status) && Array.isArray(v.downloads) && v.downloads.length === 0)) {
          throw new Error('Invalid private driver document response');
        }
        return d;
      }),
    );
  }
}
