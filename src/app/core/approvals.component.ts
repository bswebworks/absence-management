import { CUSTOM_ELEMENTS_SCHEMA, Component, ElementRef, computed, effect, inject, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { APP_CODE, APP_SHORT, TYPES } from '../app.meta';
import { ApiService, ApprovalRequest, errorText } from './api.service';
import { CONFIG } from './config';
import { PEOPLE, isManager, reportsOf } from './people';
import { RequestListComponent } from './request-list.component';
import { SessionService } from './session.service';
import { loadApprovalViewer } from './viewer-modal.component';

/**
 * Manager view, two panes: LEFT the requests of my direct reports as short cards (each drawn by
 * <approval-viewer mode="card"> from the template published for its type), RIGHT the selected request in the
 * full <approval-viewer> - approve / reject there. The first request is selected by default; after a decision
 * the next one opens. Tabs: waiting for me / decided by me.
 */
@Component({
  selector: 'app-approvals',
  standalone: true,
  imports: [FormsModule, RequestListComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  template: `
  <div class="mb-3">
    <h1 class="mb-1">Approvals</h1>
    <p class="text-muted mb-0">
      Requests from {{ session.user().name }}'s team in {{ appShort }}
      @if (team().length) { · {{ teamNames() }} }
    </p>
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
  <div class="card">
    <div class="card-header d-flex flex-wrap align-items-center gap-2">
      <ul class="nav nav-tabs card-header-tabs me-auto">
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

    @if (error()) { <div class="alert alert-danger m-3" role="alert">{{ error() }}</div> }

    @if (viewerError()) {
      <!-- the viewer server is not reachable: the plain list still works -->
      <div class="card-body">
        <div class="alert alert-warning" role="status">{{ viewerError() }} Showing the plain list instead.</div>
        <app-request-list [requests]="list()" mode="approve" [showEmployee]="true" [empty]="emptyText()" (changed)="load()" />
      </div>
    } @else if (loading() && !list().length) {
      <div class="card-body"><p class="text-muted mb-0">Loading…</p></div>
    } @else if (!list().length) {
      <div class="card-body"><p class="text-muted mb-0">{{ emptyText() }}</p></div>
    } @else {
      <div class="ap-panes">
        <div class="ap-list" role="listbox" [attr.aria-label]="tab() === 'waiting' ? 'Requests waiting for me' : 'Requests I decided'">
          @for (r of list(); track r.reference) {
            <div class="ap-item" role="option" tabindex="0" [attr.data-ref]="r.reference"
                 [class.active]="r.reference === selectedRef()" [attr.aria-selected]="r.reference === selectedRef()"
                 (click)="select(r)" (keydown.enter)="select(r)" (keydown.space)="select(r); $event.preventDefault()">
              @if (viewerReady()) {
                <approval-viewer mode="card" [attr.app]="app" [attr.api-base]="apiBase" [attr.app-key]="appKey"
                                 [attr.reference]="r.reference" [request]="r"></approval-viewer>
              }
            </div>
          }
        </div>
        <div class="ap-detail" #detail>
          @if (viewerReady() && selectedRef(); as ref) {
            <approval-viewer [attr.app]="app" [attr.reference]="ref" [request]="selected()" [attr.api-base]="apiBase" [attr.app-key]="appKey"
              [attr.actor-id]="session.user().id" [attr.actor-name]="session.user().name"
              (decided)="onDecided($any($event).detail.request)"></approval-viewer>
          } @else if (!viewerReady()) {
            <p class="text-muted mb-0">Loading the viewer…</p>
          }
        </div>
      </div>
    }
  </div>
  }`,
  styles: [`
    .ap-panes { display: grid; grid-template-columns: minmax(0, 1fr); }
    .ap-list { display: flex; flex-direction: column; gap: 12px; padding: 16px; background: #f6f6f6; }
    .ap-item { cursor: pointer; outline: 3px solid transparent; outline-offset: 2px; }
    .ap-item:focus-visible { outline-color: #000; }
    .ap-item.active { outline-color: #f16e00; }
    .ap-detail { padding: 20px; min-width: 0; }
    @media (min-width: 992px) {
      .ap-panes { grid-template-columns: minmax(300px, 420px) minmax(0, 1fr); }
      .ap-list { max-height: calc(100vh - 230px); overflow-y: auto; border-right: 1px solid #ddd; }
      .ap-detail { max-height: calc(100vh - 230px); overflow-y: auto; }
    }
  `],
})
export class ApprovalsComponent {
  session = inject(SessionService);
  private api = inject(ApiService);
  private host = inject<ElementRef<HTMLElement>>(ElementRef);
  appShort = APP_SHORT;
  types = TYPES;
  app = APP_CODE;
  apiBase = CONFIG.apiBase;
  appKey = CONFIG.appKey;
  managers = PEOPLE.filter(p => isManager(p.id));
  team = computed(() => reportsOf(this.session.userId()));
  teamNames = computed(() => this.team().map(p => p.name).join(', '));
  tab = signal<'waiting' | 'decided'>('waiting');
  type = '';
  list = signal<ApprovalRequest[]>([]);
  selectedRef = signal<string | null>(null);
  /** the selected request object - handed to the viewer, so opening it costs no API call */
  selected = computed(() => this.list().find(r => r.reference === this.selectedRef()) ?? null);
  loading = signal(false);
  error = signal('');
  viewerReady = signal(false);
  viewerError = signal('');

  constructor() {
    loadApprovalViewer().then(() => this.viewerReady.set(true)).catch(e => this.viewerError.set(e.message));
    effect(() => { this.session.userId(); untracked(() => { this.selectedRef.set(null); this.load(); }); }, { allowSignalWrites: true });
  }

  emptyText() { return this.tab() === 'waiting' ? 'Nothing waiting for your approval.' : 'You have not decided any request yet.'; }

  setTab(t: 'waiting' | 'decided') { this.tab.set(t); this.selectedRef.set(null); this.load(); }

  async load(keepIndex = -1) {
    if (!this.session.isManager()) { this.list.set([]); return; }
    this.loading.set(true);
    this.error.set('');
    try {
      const list = await this.api.list({
        manager: this.session.userId(), type: this.type,
        status: this.tab() === 'waiting' ? 'pending' : 'approved,rejected',
      });
      this.list.set(list);
      // the badge counts what is waiting for me - this list already is that (no extra call)
      if (this.tab() === 'waiting' && !this.type) this.session.pending.set(list.length);
      // keep the selection when it is still in the list; otherwise the one at the same place (after a decision) or the first
      const cur = this.selectedRef();
      if (!cur || !list.some(r => r.reference === cur)) {
        const i = keepIndex >= 0 ? Math.min(keepIndex, list.length - 1) : 0;
        this.selectedRef.set(list[i]?.reference ?? null);
      }
    } catch (e) {
      this.error.set(errorText(e));
      this.list.set([]);
    } finally {
      this.loading.set(false);
    }
  }

  select(r: ApprovalRequest) {
    this.selectedRef.set(r.reference);
    // phones: the detail is below the list - bring it into view
    if (window.innerWidth < 992) {
      setTimeout(() => this.host.nativeElement.querySelector('.ap-detail')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
    }
  }

  /** approved / rejected in the viewer: the next request opens (on "Waiting"), the badge updates */
  onDecided(r: ApprovalRequest) {
    const i = this.list().findIndex(x => x.reference === r.reference);
    setTimeout(() => {                         // let the person see the result for a moment
      if (this.tab() === 'waiting') this.selectedRef.set(null);
      this.load(i);                          // also updates the badge
    }, 1200);
  }
}
