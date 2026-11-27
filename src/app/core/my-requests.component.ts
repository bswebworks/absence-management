import { Component, EventEmitter, Input, Output, effect, inject, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TYPES } from '../app.meta';
import { ApiService, ApprovalRequest, errorText } from './api.service';
import { RequestListComponent } from './request-list.component';
import { SessionService } from './session.service';

/** "My requests": everything the current person raised in this app, with filters. */
@Component({
  selector: 'app-my-requests',
  standalone: true,
  imports: [FormsModule, RequestListComponent],
  template: `
  <div class="card">
    <div class="card-header d-flex flex-wrap align-items-center gap-2">
      <h2 class="h5 mb-0 me-auto">{{ heading }}</h2>
      @if (!type && types.length > 1) {
        <label class="visually-hidden" for="mr-type">Type</label>
        <select id="mr-type" class="form-select form-select-sm w-auto" [(ngModel)]="typeFilter" (ngModelChange)="load()">
          <option value="">All types</option>
          @for (t of types; track t.code) { <option [value]="t.code">{{ t.name }}</option> }
        </select>
      }
      <label class="visually-hidden" for="mr-status">Status</label>
      <select id="mr-status" class="form-select form-select-sm w-auto" [(ngModel)]="status" (ngModelChange)="load()">
        <option value="">All statuses</option>
        <option value="pending">Pending</option><option value="approved">Approved</option>
        <option value="rejected">Rejected</option><option value="cancelled">Cancelled</option>
      </select>
      <button type="button" class="btn btn-sm btn-outline-light" (click)="load()">Refresh</button>
    </div>
    <div class="card-body">
      @if (error()) { <div class="alert alert-danger py-2" role="alert">{{ error() }}</div> }
      @if (loading() && !list().length) { <p class="text-muted">Loading…</p> }
      <app-request-list [requests]="list()" mode="mine" [empty]="'No requests from ' + session.user().name + ' yet.'" (changed)="onChanged($event)" />
    </div>
  </div>`,
})
export class MyRequestsComponent {
  /** fixed request type (e.g. 'leave'); empty = all types of this app with a type filter */
  @Input() type = '';
  @Input() heading = 'My requests';
  @Output() changed = new EventEmitter<ApprovalRequest>();

  session = inject(SessionService);
  private api = inject(ApiService);
  types = TYPES;
  typeFilter = '';
  status = '';
  list = signal<ApprovalRequest[]>([]);
  loading = signal(false);
  error = signal('');

  constructor() {
    effect(() => { this.session.userId(); untracked(() => this.load()); }, { allowSignalWrites: true });
  }

  async load() {
    this.loading.set(true);
    this.error.set('');
    try {
      this.list.set(await this.api.list({ employee: this.session.userId(), type: this.type || this.typeFilter, status: this.status }));
    } catch (e) {
      this.error.set(errorText(e));
      this.list.set([]);
    } finally {
      this.loading.set(false);
    }
  }

  onChanged(r: ApprovalRequest) {
    this.load();
    this.changed.emit(r);
  }
}
