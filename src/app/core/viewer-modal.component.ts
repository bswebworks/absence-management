import { CUSTOM_ELEMENTS_SCHEMA, Component, EventEmitter, HostListener, Input, OnInit, Output, inject, signal } from '@angular/core';
import { APP_CODE } from '../app.meta';
import { ApprovalRequest } from './api.service';
import { CONFIG } from './config';
import { SessionService } from './session.service';

let loading: Promise<void> | null = null;

/** Loads the <approval-viewer> micro-frontend once (script from CONFIG.viewerUrl). */
export function loadApprovalViewer(): Promise<void> {
  if (customElements.get('approval-viewer')) return Promise.resolve();
  loading ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement('script');
    s.type = 'module';
    s.src = CONFIG.viewerUrl + 'main.js';
    s.onerror = () => { loading = null; s.remove(); reject(new Error(`Could not load the approval viewer from ${CONFIG.viewerUrl} - is it running?`)); };
    document.head.appendChild(s);
    customElements.whenDefined('approval-viewer').then(() => resolve());
  });
  return loading;
}

/** Loads this app's published templates into the viewer up front (managers: right after the app starts), so
 *  opening a request later only needs its data. Silently does nothing when the viewer can't be loaded. */
export function preloadTemplates(): void {
  loadApprovalViewer()
    .then(() => (window as any).approvalViewer?.preload({ app: APP_CODE, apiBase: CONFIG.apiBase, appKey: CONFIG.appKey }))
    .catch(() => { /* the dialog shows the error when it is used */ });
}

/**
 * A dialog showing one request in the <approval-viewer> micro-frontend: the page-builder template published
 * for its type, with the request as data. The viewer has its own Approve / Reject (manager) and Cancel (employee).
 */
@Component({
  selector: 'app-viewer-modal',
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  template: `
  <div class="vm-backdrop" (click)="close.emit()"></div>
  <div class="vm-dialog" role="dialog" aria-modal="true" [attr.aria-label]="'Request ' + reference">
    <div class="vm-head">
      <h2 class="h5 mb-0">Request {{ reference }}</h2>
      <button type="button" class="btn-close" aria-label="Close" (click)="close.emit()"></button>
    </div>
    <div class="vm-body">
      @if (error()) { <div class="alert alert-danger mb-0" role="alert">{{ error() }}</div> }
      @else if (!ready()) { <p class="text-muted">Loading the viewer…</p> }
      @else {
        <approval-viewer [attr.app]="app" [attr.reference]="reference" [request]="request" [attr.api-base]="apiBase" [attr.app-key]="appKey"
          [attr.actor-id]="session.user().id" [attr.actor-name]="session.user().name"
          (decided)="decided.emit($any($event).detail.request)"></approval-viewer>
      }
    </div>
  </div>`,
  styles: [`
    :host { position: fixed; inset: 0; z-index: 1040; display: flex; align-items: flex-start; justify-content: center; padding: 3vh 12px; overflow: auto; }
    .vm-backdrop { position: fixed; inset: 0; background: rgba(0, 0, 0, .5); }
    .vm-dialog { position: relative; background: #fff; width: min(1100px, 100%); min-width: 0; max-width: 100%; border: 1px solid #ccc; }
    .vm-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 14px 20px; border-bottom: 1px solid #ddd; }
    .vm-body { padding: 20px; overflow-x: auto; }
    @media (max-width: 575.98px) { :host { padding: 0; } .vm-body { padding: 12px; } }
  `],
})
export class ViewerModalComponent implements OnInit {
  @Input({ required: true }) reference = '';
  /** the request itself when the host has it - the viewer then doesn't fetch it again */
  @Input() request: ApprovalRequest | null = null;
  @Output() close = new EventEmitter<void>();
  /** the viewer approved / rejected / cancelled it */
  @Output() decided = new EventEmitter<ApprovalRequest>();

  session = inject(SessionService);
  app = APP_CODE;
  apiBase = CONFIG.apiBase;
  appKey = CONFIG.appKey;
  ready = signal(false);
  error = signal('');

  async ngOnInit() {
    try { await loadApprovalViewer(); this.ready.set(true); }
    catch (e: any) { this.error.set(e.message); }
  }

  @HostListener('document:keydown.escape') esc() { this.close.emit(); }
}
