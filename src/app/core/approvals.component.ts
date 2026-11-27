import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { APP_SHORT, TYPES } from '../app.meta';
import { ApiService, ApprovalRequest, errorText } from './api.service';
import { PEOPLE, initials, isManager, reportsOf } from './people';
import { RequestListComponent } from './request-list.component';
import { SessionService } from './session.service';

/** Manager view: requests from my direct reports waiting for my decision, and the ones I already decided. */
@Component({
  selector: 'app-approvals',
  standalone: true,
  imports: [FormsModule, RequestListComponent],
  template: `
  <div class="d-flex flex-wrap align-items-end gap-2 mb-3">
    <div class="me-auto">
      <h1 class="mb-1">Approvals</h1>
      <p class="text-muted mb-0">Requests from {{ session.user().name }}'s team in {{ appShort }}.</p>
    </div>
  </div>

  @if (!session.isManager()) {
    <div class="alert alert-info" role="status">
      <strong>{{ session.user().name }}</strong> has no direct reports in {{ appShort }}, so there is nothing to approve.
      Switch to a manager in <em>Acting as</em> (top right), for example
      @for (m of managers; track m.id; let last = $last) {
        <button type="button" class="btn btn-link p-0 align-baseline" (click)="session.actAs(m.id)">{{ m.name }}</button>{{ last ? '.' : ', ' }}
      }
    </div>
  } @else {
  <div class="row g-4">
    <div class="col-lg-9">
      <div class="card">
        <div class="card-header d-flex flex-wrap align-items-center gap-2">
          <ul class="nav nav-tabs card-header-tabs me-auto" role="tablist">
            <li class="nav-item"><button type="button" class="nav-link" [class.active]="tab() === 'waiting'" (click)="setTab('waiting')">Waiting for me @if (tab() === 'waiting') {({{ list().length }})}</button></li>
            <li class="nav-item"><button type="button" class="nav-link" [class.active]="tab() === 'decided'" (click)="setTab('decided')">Decided by me</button></li>
          </ul>
          @if (types.length > 1) {
            <label class="visually-hidden" for="ap-type">Type</label>
            <select id="ap-type" class="form-select form-select-sm w-auto" [(ngModel)]="type" (ngModelChange)="load()">
              <option value="">All types</option>
              @for (t of types; track t.code) { <option [value]="t.code">{{ t.name }}</option> }
            </select>
          }
          <button type="button" class="btn btn-sm btn-outline-light" (click)="load()">Refresh</button>
        </div>
        <div class="card-body">
          @if (error()) { <div class="alert alert-danger py-2" role="alert">{{ error() }}</div> }
          @if (loading() && !list().length) { <p class="text-muted">Loading…</p> }
          <app-request-list [requests]="list()" mode="approve" [showEmployee]="true"
            [empty]="tab() === 'waiting' ? 'Nothing waiting for your approval.' : 'You have not decided any request yet.'"
            (changed)="load()" />
        </div>
      </div>
    </div>
    <div class="col-lg-3">
      <div class="card">
        <div class="card-header"><h2 class="h6 mb-0">My team ({{ team().length }})</h2></div>
        <ul class="list-group list-group-flush">
          @for (p of team(); track p.id) {
            <li class="list-group-item d-flex gap-2 align-items-center">
              <span class="avatar sm">{{ initials(p.name) }}</span>
              <span><span class="d-block">{{ p.name }}</span><small class="text-muted">{{ p.title }}</small></span>
            </li>
          }
        </ul>
      </div>
    </div>
  </div>
  }`,
})
export class ApprovalsComponent {
  session = inject(SessionService);
  private api = inject(ApiService);
  appShort = APP_SHORT;
  types = TYPES;
  initials = initials;
  managers = PEOPLE.filter(p => isManager(p.id));
  team = computed(() => reportsOf(this.session.userId()));
  tab = signal<'waiting' | 'decided'>('waiting');
  type = '';
  list = signal<ApprovalRequest[]>([]);
  loading = signal(false);
  error = signal('');

  constructor() {
    effect(() => { this.session.userId(); untracked(() => this.load()); }, { allowSignalWrites: true });
  }

  setTab(t: 'waiting' | 'decided') { this.tab.set(t); this.load(); }

  async load() {
    if (!this.session.isManager()) { this.list.set([]); return; }
    this.loading.set(true);
    this.error.set('');
    try {
      this.list.set(await this.api.list({
        manager: this.session.userId(), type: this.type,
        status: this.tab() === 'waiting' ? 'pending' : 'approved,rejected',
      }));
    } catch (e) {
      this.error.set(errorText(e));
      this.list.set([]);
    } finally {
      this.loading.set(false);
    }
  }
}
