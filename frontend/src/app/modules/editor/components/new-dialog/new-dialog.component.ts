import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectorRef, Component, inject } from '@angular/core';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatGridListModule } from '@angular/material/grid-list';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatListModule, MatListOption, MatSelectionListChange } from '@angular/material/list';

import { ISearchTrack } from '../../../../core/models/search-track.interface';
import { ApiService } from '../../../../core/services/api.service';

@Component({
  imports: [FormsModule, ReactiveFormsModule, MatDialogModule, MatListModule, MatGridListModule, MatFormFieldModule, MatInputModule, MatButtonModule, MatIconModule],
  selector: 'app-new-dialog',
  styleUrl: './new-dialog.component.scss',
  templateUrl: './new-dialog.component.html',
})
export class NewDialogComponent {
  private readonly apiService: ApiService = inject(ApiService);
  private readonly changeDetectorRef: ChangeDetectorRef = inject(ChangeDetectorRef);
  private readonly dialogRef: MatDialogRef<NewDialogComponent> = inject(MatDialogRef<NewDialogComponent>);
  private readonly formBuilder: FormBuilder = inject(FormBuilder);

  protected formGroup: FormGroup;
  protected searchResults: ISearchTrack[] = [];
  protected searchError: string | null = null;
  protected selectedSearchTrack: ISearchTrack | undefined;

  constructor() {
    this.formGroup = this.formBuilder.group({
      query: ['', Validators.required],
    });
  }

  protected async onInsertTrackTemplateButtonClick(): Promise<void> {
    if (!this.selectedSearchTrack) {
      return;
    }

    this.dialogRef.close(this.selectedSearchTrack.id);
  }

  protected onSongSelected(event: MatSelectionListChange, selectedSongs: MatListOption[]): void {
    if (selectedSongs.length <= 0) {
      return;
    }

    this.selectedSearchTrack = selectedSongs[0].value;
  }

  protected async searchTracks(): Promise<void> {
    const query: string = this.formGroup.get('query')?.value.trim();
    if (!query) {
      return;
    }

    this.searchError = null;
    this.searchResults = [];
    this.selectedSearchTrack = undefined;

    this.apiService.searchTracks(query).subscribe({
      error: (error: HttpErrorResponse) => {
        const message: unknown = error.error?.message ?? error.error?.detail;
        this.searchError = typeof message === 'string' ? message : 'Spotify search failed. Please try again.';
        this.changeDetectorRef.detectChanges();
      },
      next: (searchTracks: ISearchTrack[]) => {
        this.searchResults = searchTracks;
        this.changeDetectorRef.detectChanges();
      },
    });
  }
}
