import { Component } from '@angular/core';
import { MatDialogModule } from '@angular/material/dialog';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

@Component({
  imports: [MatDialogModule, MatProgressSpinnerModule],
  selector: 'app-loading-overlay',
  styleUrl: './loading-overlay.component.scss',
  templateUrl: './loading-overlay.component.html',
})
export class LoadingOverlayComponent {
  message: string = '';
}
