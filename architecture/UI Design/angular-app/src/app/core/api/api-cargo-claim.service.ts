import { Injectable, inject } from '@angular/core';
import { map, timeout } from 'rxjs';
import { ApiClientService } from './api-client.service';
export type CargoSettlementMode = 'separate_compensation' | 'freight_offset';
export interface CargoSource {
  uuid: string; sequence: number; kind: string; reference: string; damaged: number; short: number; unit: string;
  claims: { uuid: string; status: string }[];
}
export interface CargoClaim {
  uuid: string; version: number; fingerprint: string; delivery_record_uuid: string; supersedes_uuid: string | null;
  source: { sequence: number; reference: string; damaged: string | number; short: string | number; unit: string; consignment: { number: string; version: number } };
  reference: string; requested_amount: string; settlement_mode: CargoSettlementMode; reason: string;
  status: 'submitted' | 'responded' | 'approved' | 'rejected' | 'withdrawn'; awarded_amount: string | null; withdrawal_note: string | null;
  evidence_name: string; evidence_available: boolean; submitted_at: string;
  response: { position: 'accepted' | 'disputed'; note: string; offset_consent: boolean; recorded_at: string } | null;
  decision: { outcome: string; amount: string; review_reference: string; summary: string; recorded_at: string } | null;
}
export interface CargoClaimView {
  booking_uuid: string; side: 'owner' | 'provider' | 'reviewer'; can_admin: boolean; can_submit: boolean; delivery_version: number | null;
  sources: CargoSource[]; summary: { version: number; pending: number; approved_offset: number; separate_compensation: number };
  original_freight: number; available_offset: number; can_offset: boolean; rows: CargoClaim[]; page: number; last_page: number;
}
@Injectable({ providedIn: 'root' })
export class ApiCargoClaimService {
  private readonly api = inject(ApiClientService);
  private root(id: string) { return 'marketplace-bookings/' + id + '/cargo-claims'; }
  get(id: string, page = 1) { return this.api.get<CargoClaimView>(this.root(id), { page }).pipe(timeout(30000), map(r => r.data)); }
  submit(id: string, data: FormData) { return this.api.post<CargoClaim>(this.root(id), data).pipe(timeout(60000), map(r => r.data)); }
  respond(id: string, claim: string, data: unknown) { return this.api.post<CargoClaimView>(this.root(id) + '/' + claim + '/response', data).pipe(timeout(30000), map(r => r.data)); }
  withdraw(id: string, claim: string, data: unknown) { return this.api.post<CargoClaimView>(this.root(id) + '/' + claim + '/withdraw', data).pipe(timeout(30000), map(r => r.data)); }
  decide(id: string, claim: string, data: unknown) { return this.api.post<CargoClaimView>(this.root(id) + '/' + claim + '/decision', data).pipe(timeout(30000), map(r => r.data)); }
  evidence(id: string, claim: string) { return this.api.getBlob(this.root(id) + '/' + claim + '/evidence').pipe(timeout(30000)); }
}
