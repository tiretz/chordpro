import { Injectable } from '@angular/core';
import { ChordProFormatter, ChordProParser, HtmlFormatter, HtmlTableFormatter, Song, UltimateGuitarParser } from 'chordsheetjs';

import { ChordProFormat } from '../../../core/services/chordpro-format.service';

@Injectable({
  providedIn: 'root',
})
export class ChordSheetService {
  public chordProFormatter?: ChordProFormatter;
  public chordProParser?: ChordProParser;

  public get chordsOverTextParser(): UltimateGuitarParser {
    return new UltimateGuitarParser({ preserveWhitespace: false });
  }

  public htmlFormatter?: HtmlFormatter;

  constructor() {
    this.chordProFormatter = new ChordProFormatter({ evaluate: true, expandChorusDirective: true, normalizeChords: false });
    this.chordProParser = new ChordProParser();
    this.htmlFormatter = new HtmlTableFormatter({ evaluate: true, expandChorusDirective: true, normalizeChords: false });
  }

  public formatForSongbookPro(song: Song): string | undefined {
    const formattedSong = this.chordProFormatter?.format(song);

    if (formattedSong === undefined) {
      return;
    }

    return formattedSong
      .replace(/\{start_of_bridge(?::[^{}]*)?\}/g, '{bridge}')
      .replace(/\{end_of_bridge\}/g, '')
      .replace(/\{start_of_part(?::\s*([^{}]*))?\}/g, (_match: string, label?: string) => `{c: ${label?.trim() || 'Part'}}`)
      .replace(/\{end_of_part\}/g, '');
  }

  public format(song: Song, format: ChordProFormat): string | undefined {
    return format === 'songbookpro' ? this.formatForSongbookPro(song) : this.chordProFormatter?.format(song);
  }
}
