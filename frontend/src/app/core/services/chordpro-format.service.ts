import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';

export type ChordProFormat = 'chordpro' | 'songbookpro';

@Injectable({
  providedIn: 'root',
})
export class ChordProFormatService {
  private readonly storageKey = 'chordpro.format';
  private readonly formatSubject = new BehaviorSubject<ChordProFormat>(this.loadFormat());

  public readonly format$: Observable<ChordProFormat> = this.formatSubject.asObservable();

  public get format(): ChordProFormat {
    return this.formatSubject.value;
  }

  public setFormat(format: ChordProFormat): void {
    this.formatSubject.next(format);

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
