import { AfterViewInit, ChangeDetectorRef, Component, ElementRef, inject, OnInit, viewChild } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatDividerModule } from '@angular/material/divider';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { Song } from 'chordsheetjs';

import { ChordProFormat } from '../../../../core/services/chordpro-format.service';
import { ChordSheetService } from '../../services/chord-sheet.service';

interface PreviewDialogData {
  format: ChordProFormat;
  htmlPreview: string;
}

@Component({
  imports: [MatDialogModule, MatButtonModule, MatDividerModule],
  selector: 'app-preview-dialog',
  styleUrl: './preview-dialog.component.scss',
  templateUrl: './preview-dialog.component.html',
})
export class PreviewDialogComponent implements AfterViewInit, OnInit {
  private readonly chordSheetService: ChordSheetService = inject(ChordSheetService);
  private readonly changeDetectorRef = inject(ChangeDetectorRef);
  private readonly data = inject<PreviewDialogData>(MAT_DIALOG_DATA);
  private readonly dialogRef = inject(MatDialogRef<PreviewDialogComponent>);
  protected htmlPreview?: SafeHtml;
  protected columnCount: number = 1;
  protected readonly format: ChordProFormat = this.data.format;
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

    const previewHtml: string = this.data.format === 'songbookpro' ? this.wrapSongbookProComments(songAsHtml) : songAsHtml;

    this.htmlPreview = this.sanitizer.bypassSecurityTrustHtml(previewHtml);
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

  private wrapSongbookProComments(html: string): string {
    const previewDocument = new DOMParser().parseFromString(html, 'text/html');
    const textWalker: TreeWalker = previewDocument.createTreeWalker(previewDocument.body, NodeFilter.SHOW_TEXT);
    const textNodes: Text[] = [];

    while (textWalker.nextNode()) {
      const node: Node = textWalker.currentNode;

      if (node.nodeType === Node.TEXT_NODE && node.parentElement?.closest('.chord, .comment') === null && node.textContent?.includes('(')) {
        textNodes.push(node as Text);
      }
    }

    for (const textNode of textNodes) {
      const matches: RegExpExecArray[] = [...textNode.data.matchAll(/\([^()\n]*\)/g)];

      if (matches.length === 0) {
        continue;
      }

      const content: DocumentFragment = previewDocument.createDocumentFragment();

      let lastIndex: number = 0;

      for (const match of matches) {
        const startIndex: number = match.index ?? 0;
        const endIndex: number = startIndex + match[0].length;

        content.append(textNode.data.slice(lastIndex, startIndex));

        const comment: HTMLElement = previewDocument.createElement('span');
        comment.className = 'songbookpro-comment';
        comment.textContent = match[0];

        content.append(comment);

        lastIndex = endIndex;
      }

      content.append(textNode.data.slice(lastIndex));
      textNode.replaceWith(content);
    }

    return previewDocument.body.innerHTML;
  }

  private reset(): void {
    this.htmlPreview = undefined;
    this.trackArtists = undefined;
    this.trackTitle = undefined;
  }
}
