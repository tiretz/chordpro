import { Injectable, signal } from '@angular/core';

export type ChordProFormat = 'chordpro' | 'songbookpro';

@Injectable({
  providedIn: 'root',
})
export class ChordProFormatService {
  private readonly storageKey = 'chordpro.format';
  private readonly formatSignal = signal<ChordProFormat>(this.loadFormat());
  public readonly format = this.formatSignal.asReadonly();

  public setFormat(format: ChordProFormat): void {
    this.formatSignal.set(format);

    try {
      globalThis.localStorage?.setItem(this.storageKey, format);
    } catch {
      // Keep the in-memory preference available when browser storage is blocked.
    }
  }

  private loadFormat(): ChordProFormat {
    try {
      return globalThis.localStorage?.getItem(this.storageKey) === 'chordpro' ? 'chordpro' : 'songbookpro';
    } catch {
      return 'songbookpro';
    }
  }
}
