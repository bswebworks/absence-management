import { Component, computed, effect, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { APP_NAME, APP_SHORT, NAV } from '../app.meta';
import { CONFIG } from './config';
import { PEOPLE, initials, isManager } from './people';
import { SessionService } from './session.service';
import { preloadTemplates } from './viewer-modal.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [FormsModule, RouterLink, RouterLinkActive, RouterOutlet],
  template: `
  <nav class="navbar navbar-expand bg-dark" data-bs-theme="dark" aria-label="Main">
    <div class="container-xxl flex-wrap gap-2">
      <a class="navbar-brand" routerLink="/"><span class="app-logo">{{ appShort }}</span><span class="d-none d-xl-inline">{{ appName }}</span></a>
      <ul class="navbar-nav flex-wrap me-auto">
        @for (n of nav; track n.path) {
          <li class="nav-item"><a class="nav-link" [routerLink]="n.path" routerLinkActive="active">{{ n.label }}</a></li>
        }
        <li class="nav-item">
          <a class="nav-link" routerLink="/approvals" routerLinkActive="active">Approvals
            @if (session.pending()) { <span class="badge rounded-pill text-bg-warning ms-1" aria-label="waiting">{{ session.pending() }}</span> }
          </a>
        </li>
      </ul>
      <div class="acting d-flex align-items-center gap-2">
        <span class="avatar" aria-hidden="true">{{ userInitials() }}</span>
        <label for="acting" class="text-white small mb-0 text-nowrap">Acting as</label>
        <select id="acting" class="form-select form-select-sm" [ngModel]="session.userId()" (ngModelChange)="session.actAs($event)">
          <optgroup label="Managers">
            @for (p of managers; track p.id) { <option [value]="p.id">{{ p.name }} - {{ p.title }}</option> }
          </optgroup>
          <optgroup label="Employees">
            @for (p of employees; track p.id) { <option [value]="p.id">{{ p.name }} - {{ p.title }}</option> }
          </optgroup>
        </select>
      </div>
    </div>
  </nav>
  <div class="bg-white border-bottom">
    <div class="container-xxl py-2 small text-muted">
      Demo user <strong class="text-body">{{ session.user().name }}</strong> · {{ session.user().title }}, {{ session.user().department }}
      · Requests go to <strong class="text-body">{{ session.manager()?.name ?? 'nobody (top of the chain)' }}</strong>
    </div>
  </div>
  @if (configError) {
    <div class="container-xxl mt-3"><div class="alert alert-danger mb-0" role="alert">{{ configError }}</div></div>
  }
  <main class="container-xxl py-4"><router-outlet /></main>
  <footer class="container-xxl pb-4 small text-muted">
    Proof of concept - people are local demo data; requests and their approval history are stored in htmlBuilder-api.
  </footer>`,
})
export class ShellComponent {
  session = inject(SessionService);
  appName = APP_NAME;
  appShort = APP_SHORT;
  nav = NAV;
  configError = CONFIG.error;
  managers = PEOPLE.filter(p => isManager(p.id));
  employees = PEOPLE.filter(p => !isManager(p.id));
  userInitials = computed(() => initials(this.session.user().name));
  private preloaded = false;

  constructor() {
    // people who approve get the request templates loaded once, right away; afterwards only request data is fetched
    effect(() => {
      if (this.session.isManager() && !this.preloaded && !this.configError) { this.preloaded = true; preloadTemplates(); }
    });
  }
}
