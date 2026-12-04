import { AfterViewInit, ChangeDetectorRef, Component, ElementRef, inject, OnInit, viewChild } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatDividerModule } from '@angular/material/divider';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { Song } from 'chordsheetjs';

import { ChordSheetService } from '../../services/chord-sheet.service';

@Component({
  imports: [MatDialogModule, MatButtonModule, MatDividerModule],
  selector: 'app-preview-dialog',
  styleUrl: './preview-dialog.component.scss',
  templateUrl: './preview-dialog.component.html',
})
export class PreviewDialogComponent implements AfterViewInit, OnInit {
  private readonly chordSheetService: ChordSheetService = inject(ChordSheetService);
  private readonly changeDetectorRef = inject(ChangeDetectorRef);
  private readonly data = inject(MAT_DIALOG_DATA);
  private readonly dialogRef = inject(MatDialogRef<PreviewDialogComponent>);
  protected htmlPreview?: SafeHtml;
  protected columnCount: number = 1;
  protected trackArtists?: string | null;
  protected trackTitle?: string | null;
  private readonly sanitizer: DomSanitizer = inject(DomSanitizer);

  private readonly previewViewport = viewChild<ElementRef<HTMLElement>>('previewViewport');

  ngOnInit(): void {
    if (!this.data.htmlPreview) {
      this.reset();
      return;
    }

    const song: Song | undefined = this.chordSheetService.chordProParser?.parse(this.data.htmlPreview);

    if (!song) {
      this.reset();
      return;
    }

    this.trackTitle = song.title;
    this.trackArtists = Array.isArray(song.artist) ? song.artist.join(', ') : song.artist;

    const songAsHtml: string | undefined = this.chordSheetService.htmlFormatter?.format(song);

    if (!songAsHtml) {
      this.reset();
      return;
    }

    this.htmlPreview = this.sanitizer.bypassSecurityTrustHtml(songAsHtml);
    // console.log(this.htmlFormatter!.cssString());
  }

  ngAfterViewInit(): void {
    const scheduleColumnCountUpdate = (): void => {
      requestAnimationFrame(() => this.updateColumnCount());
    };

    scheduleColumnCountUpdate();

    this.dialogRef.afterOpened().subscribe(scheduleColumnCountUpdate);
  }

  private updateColumnCount(): void {
    const viewport: HTMLElement | undefined = this.previewViewport()?.nativeElement;

    if (!viewport || viewport.clientHeight === 0 || viewport.scrollHeight <= viewport.clientHeight) {
      return;
    }

    this.columnCount = Math.min(3, Math.max(2, Math.ceil(viewport.scrollHeight / viewport.clientHeight)));

    this.changeDetectorRef.detectChanges();
  }

  private reset(): void {
    this.htmlPreview = undefined;
    this.trackArtists = undefined;
    this.trackTitle = undefined;
  }
}
