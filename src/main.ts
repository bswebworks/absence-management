import { provideHttpClient } from '@angular/common/http';
import { bootstrapApplication } from '@angular/platform-browser';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { loadConfig } from './app/core/config';
import { ShellComponent } from './app/core/shell.component';
import { routes } from './app/app.routes';

// read src/assets/app-config.json (API address + this app's key) first, then start
loadConfig().then(() =>
  bootstrapApplication(ShellComponent, {
    providers: [provideRouter(routes, withComponentInputBinding()), provideHttpClient()],
  }).catch(err => console.error(err)));
