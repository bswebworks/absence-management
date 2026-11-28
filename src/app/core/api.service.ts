import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { APP_CODE } from '../app.meta';
import { CONFIG } from './config';

/** One entry of a request's approval history (submitted / approved / rejected / cancelled). */
export interface HistoryEvent {
  action: 'submitted' | 'approved' | 'rejected' | 'cancelled';
  action_label: string;
  actor_id: string;
  actor_name: string;
  comment: string;
  created_at: string;
}

export type RequestStatus = 'pending' | 'approved' | 'rejected' | 'cancelled';

/** A request as htmlBuilder-api returns it - also the data a page-builder template binds to. */
export interface ApprovalRequest {
  reference: string;
  application: string;
  request_type: string;
  type_name: string;
  title: string;
  status: RequestStatus;
  status_label: string;
  employee: { id: string; name: string; email: string; department: string };
  manager: { id: string; name: string };
  data: Record<string, any>;
  decision_comment: string;
  decided_at: string | null;
  created_at: string;
  updated_at: string;
  history: HistoryEvent[];
}

export interface RequestFilters { employee?: string; manager?: string; status?: string; type?: string; q?: string }
export interface PersonRef { id: string; name: string; email?: string; department?: string }
export type Decision = 'approve' | 'reject' | 'cancel';

/** htmlBuilder-api, /api/apps/<this app>/... - every call carries the app key (X-App-Key). */
@Injectable({ providedIn: 'root' })
export class ApiService {
  private http = inject(HttpClient);

  private url(path: string) { return `${CONFIG.apiBase}apps/${APP_CODE}/${path}`; }
  private get headers() { return { 'X-App-Key': CONFIG.appKey }; }

  /** identical list requests made at the same moment (e.g. two panels of one page) share one call */
  private inflight = new Map<string, Promise<ApprovalRequest[]>>();

  list(filters: RequestFilters = {}): Promise<ApprovalRequest[]> {
    const params: Record<string, string> = {};
    for (const [k, v] of Object.entries(filters).sort(([a], [b]) => a.localeCompare(b))) if (v) params[k] = v;
    const key = JSON.stringify(params);
    let p = this.inflight.get(key);
    if (!p) {
      p = firstValueFrom(this.http.get<ApprovalRequest[]>(this.url('requests/'), { headers: this.headers, params }));
      this.inflight.set(key, p);
      p.finally(() => this.inflight.delete(key)).catch(() => {});
    }
    return p;
  }

  get(reference: string): Promise<ApprovalRequest> {
    return firstValueFrom(this.http.get<ApprovalRequest>(this.url(`requests/${reference}/`), { headers: this.headers }));
  }

  create(body: { request_type: string; employee: PersonRef; manager: PersonRef; data: Record<string, unknown>; title?: string }): Promise<ApprovalRequest> {
    return firstValueFrom(this.http.post<ApprovalRequest>(this.url('requests/'), body, { headers: this.headers }));
  }

  decide(reference: string, action: Decision, actor: PersonRef, comment = ''): Promise<ApprovalRequest> {
    return firstValueFrom(this.http.post<ApprovalRequest>(this.url(`requests/${reference}/${action}/`),
      { actor_id: actor.id, actor_name: actor.name, comment }, { headers: this.headers }));
  }
}

/** A readable message for any API error. */
export function errorText(e: unknown): string {
  const err = e as HttpErrorResponse;
  if (err?.status === 0) return `Can't reach the approvals API at ${CONFIG.apiBase} - is the htmlBuilder-api server running?`;
  if (err?.status === 401) return 'The API refused this app\'s key - check "appKey" in src/assets/app-config.json.';
  const body = err?.error;
  if (body?.detail) return body.detail;
  if (body && typeof body === 'object') {
    return Object.entries(body).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(' ') : typeof v === 'object' ? JSON.stringify(v) : v}`).join(' · ');
  }
  return err?.message || 'Something went wrong.';
}
