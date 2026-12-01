import { Component, Inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';

@Component({
  imports: [MatDialogModule, MatButtonModule],
  selector: 'app-override-dialog',
  styleUrl: './override-dialog.component.scss',
  templateUrl: './override-dialog.component.html',
})
export class OverrideDialogComponent {
  title: string;
  message: string;

  constructor(@Inject(MAT_DIALOG_DATA) private data: OverrideDialogModel) {
    this.title = data.title;
    this.message = data.message;
  }
}

export class OverrideDialogModel {
  constructor(
    public title: string,
    public message: string,
  ) {}
}
