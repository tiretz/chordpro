import { provideHttpClient, withInterceptors, withXhr } from '@angular/common/http';
import { ApplicationConfig, importProvidersFrom, provideZoneChangeDetection } from '@angular/core';
import { provideRouter } from '@angular/router';
import { MonacoEditorModule, NgxMonacoEditorConfig } from 'ngx-monaco-editor-v2';

import { routes } from './app.routes';
import { apiInterceptor } from './core/interceptors/api.interceptor';

const monacoConfig: NgxMonacoEditorConfig = {
  baseUrl: 'monaco',
};

export const appConfig: ApplicationConfig = {
  providers: [provideZoneChangeDetection({ eventCoalescing: true }), provideRouter(routes), provideHttpClient(withXhr(), withInterceptors([apiInterceptor])), importProvidersFrom(MonacoEditorModule.forRoot(monacoConfig))],
};
