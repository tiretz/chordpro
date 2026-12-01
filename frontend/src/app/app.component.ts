import { Component } from '@angular/core';

import { MainComponent } from './modules/main/main.component';

@Component({
  imports: [MainComponent],
  selector: 'app-root',
  styleUrl: './app.component.scss',
  templateUrl: './app.component.html',
})
export class AppComponent {
  title = 'Chordpro - Editor';
}
