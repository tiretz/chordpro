import { Component } from '@angular/core';

import { EditorComponent } from '../editor/editor.component';
import { FooterComponent } from './components/footer/footer.component';
import { HeaderComponent } from './components/header/header.component';

@Component({
  imports: [EditorComponent, HeaderComponent, FooterComponent],
  selector: 'app-main',
  styleUrl: './main.component.scss',
  templateUrl: './main.component.html',
})
export class MainComponent {}
