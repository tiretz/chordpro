import { AfterViewInit, ChangeDetectorRef, Component, ElementRef, inject, OnInit, viewChild } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatDividerModule } from '@angular/material/divider';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { Song } from 'chordsheetjs';

import { ChordProFormat } from '../../../../core/services/chordpro-format.service';
import { ChordSheetService } from '../../services/chord-sheet.service';

interface PreviewDialogData {
  format: ChordProFormat;
  htmlPreview: string;
}

interface PreviewSettings {
  capo?: number;
  selectedKey?: string;
}

const sharpKeyNames: string[] = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const flatKeyNames: string[] = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
const keyPitchClasses: Record<string, number> = {
  A: 9,
  'A#': 10,
  Ab: 8,
  B: 11,
  'B#': 0,
  Bb: 10,
  C: 0,
  'C#': 1,
  Cb: 11,
  D: 2,
  'D#': 3,
  Db: 1,
  E: 4,
  'E#': 5,
  Eb: 3,
  F: 5,
  'F#': 6,
  Fb: 4,
  G: 7,
  'G#': 8,
  Gb: 6,
};

@Component({
  imports: [MatDialogModule, MatButtonModule, MatDividerModule, MatFormFieldModule, MatIconModule, MatInputModule, MatSelectModule],
  selector: 'app-preview-dialog',
  styleUrl: './preview-dialog.component.scss',
  templateUrl: './preview-dialog.component.html',
})
export class PreviewDialogComponent implements AfterViewInit, OnInit {
  private readonly settingsStorageKey = 'chordpro.preview.settings';
  private readonly chordSheetService: ChordSheetService = inject(ChordSheetService);
  private readonly changeDetectorRef = inject(ChangeDetectorRef);
  private readonly data = inject<PreviewDialogData>(MAT_DIALOG_DATA);
  private readonly dialogRef = inject(MatDialogRef<PreviewDialogComponent>);
  protected htmlPreview?: SafeHtml;
  protected columnCount: number = 1;
  protected readonly format: ChordProFormat = this.data.format;
  protected availableKeys: string[] = [];
  protected capo: number = 0;
  protected originalKey: string = 'C';
  protected selectedKey: string = 'C';
  protected trackArtists?: string | null;
  protected trackTitle?: string | null;
  private readonly sanitizer: DomSanitizer = inject(DomSanitizer);
  private originalSong?: Song;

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
    this.originalKey = this.resolveOriginalKey(song.key, this.data.htmlPreview);
    this.availableKeys = this.createKeyOptions(this.originalKey);
    const savedSettings: PreviewSettings = this.readSettings();
    this.selectedKey = savedSettings.selectedKey && this.availableKeys.includes(savedSettings.selectedKey) ? savedSettings.selectedKey : this.originalKey;
    this.capo = savedSettings.capo ?? 0;
    this.originalSong = song.key === this.originalKey ? song : song.setKey(this.originalKey);

    this.updatePreview();
  }

  protected onKeyChange(key: string): void {
    if (!this.availableKeys.includes(key)) {
      return;
    }

    this.selectedKey = key;
    this.saveSettings();
    this.updatePreview();
  }

  protected adjustCapo(change: number): void {
    this.setCapo(this.capo + change);
  }

  protected onCapoInput(event: Event): void {
    const value = Number((event.target as HTMLInputElement).value);

    if (Number.isFinite(value)) {
      this.setCapo(value);
    }
  }

  private setCapo(capo: number): void {
    const nextCapo: number = Math.max(0, Math.min(12, Math.trunc(capo)));

    if (nextCapo === this.capo) {
      return;
    }

    this.capo = nextCapo;
    this.saveSettings();
    this.updatePreview();
  }

  private readSettings(): PreviewSettings {
    try {
      const savedValue: string | null = localStorage.getItem(this.settingsStorageKey);

      if (!savedValue) {
        return {};
      }

      const parsedValue: unknown = JSON.parse(savedValue);

      if (typeof parsedValue !== 'object' || parsedValue === null) {
        return {};
      }

      const settings = parsedValue as Record<string, unknown>;
      const capo = settings['capo'];

      return {
        capo: typeof capo === 'number' && Number.isFinite(capo) ? Math.max(0, Math.min(12, Math.trunc(capo))) : 0,
        selectedKey: typeof settings['selectedKey'] === 'string' ? settings['selectedKey'] : undefined,
      };
    } catch {
      return {};
    }
  }

  private saveSettings(): void {
    try {
      localStorage.setItem(this.settingsStorageKey, JSON.stringify({ capo: this.capo, selectedKey: this.selectedKey }));
    } catch {
      return;
    }
  }

  private updatePreview(): void {
    if (!this.originalSong) {
      return;
    }

    const selectedKey = this.getKeyParts(this.selectedKey);
    const originalKey = this.getKeyParts(this.originalKey);

    if (!selectedKey || !originalKey) {
      return;
    }

    const shapePitchClass = (selectedKey.pitchClass - this.capo + 12) % 12;
    const pitchNames: string[] = originalKey.root.endsWith('b') ? [...flatKeyNames] : [...sharpKeyNames];
    pitchNames[originalKey.pitchClass] = originalKey.root;
    const shapeKey: string = `${pitchNames[shapePitchClass]}${selectedKey.minor ? 'm' : ''}`;
    const renderSong: Song = this.originalSong.changeKey(shapeKey).setCapo(this.capo);
    const songAsHtml: string | undefined = this.chordSheetService.htmlFormatter?.format(renderSong);

    if (!songAsHtml) {
      this.reset();
      return;
    }

    const previewHtml: string = this.data.format === 'songbookpro' ? this.wrapSongbookProComments(songAsHtml) : songAsHtml;

    this.htmlPreview = this.sanitizer.bypassSecurityTrustHtml(previewHtml);
    requestAnimationFrame(() => this.updateColumnCount());
  }

  private resolveOriginalKey(key: string | null | undefined, source: string): string {
    if (key && this.getKeyParts(key)) {
      return key;
    }

    const firstChordRoot: string | undefined = source.match(/\[([A-G](?:#|b)?)/)?.[1];
    return firstChordRoot ? `${firstChordRoot[0].toUpperCase()}${firstChordRoot.slice(1)}` : 'C';
  }

  private createKeyOptions(key: string): string[] {
    const originalKey = this.getKeyParts(key);

    if (!originalKey) {
      return [];
    }

    const pitchNames: string[] = originalKey.root.endsWith('b') ? [...flatKeyNames] : [...sharpKeyNames];
    pitchNames[originalKey.pitchClass] = originalKey.root;

    return pitchNames.map((pitchName: string) => `${pitchName}${originalKey.minor ? 'm' : ''}`);
  }

  private getKeyParts(key: string): { minor: boolean; pitchClass: number; root: string } | undefined {
    const match: RegExpMatchArray | null = key.match(/^([A-G])([#b]?)(m?)$/);

    if (!match) {
      return;
    }

    const root: string = `${match[1]}${match[2]}`;
    const pitchClass: number | undefined = keyPitchClasses[root];

    if (pitchClass === undefined) {
      return;
    }

    return { minor: match[3] === 'm', pitchClass, root };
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
    const preview: HTMLElement | null | undefined = viewport?.querySelector('.preview-columns');

    if (!viewport || !preview || viewport.clientHeight === 0) {
      return;
    }

    const currentColumnCount: string = preview.style.columnCount;
    preview.style.columnCount = '1';
    const singleColumnHeight: number = preview.scrollHeight;
    preview.style.columnCount = currentColumnCount;

    const columnCount: number = singleColumnHeight <= viewport.clientHeight ? 1 : Math.min(3, Math.ceil(singleColumnHeight / viewport.clientHeight));

    if (columnCount === this.columnCount) {
      return;
    }

    this.columnCount = columnCount;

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
