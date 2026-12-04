import type * as Monaco from 'monaco-editor';

import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDividerModule } from '@angular/material/divider';
import { MatGridListModule } from '@angular/material/grid-list';

import { ChordProFormatService } from '../../../../core/services/chordpro-format.service';
import { EditorService } from '../../services/editor.service';

export enum SectionType {
  Bridge = 'Bridge',
  Chorus = 'Chorus',
  Comment = 'Comment',
  Instrumental = 'Instrumental',
  Intro = 'Intro',
  Outro = 'Outro',
  Post_Chorus = 'Post-Chorus',
  Pre_Chorus = 'Pre-Chorus',
  Solo = 'Solo',
  Tab = 'Tab',
  Verse = 'Verse',
}

type SectionSnippet = {
  footer?: string;
  header: string;
  selectedTextIsHeader?: boolean;
};

const sectionSnippets: Record<SectionType, SectionSnippet> = {
  [SectionType.Bridge]: { footer: '{eob}', header: '{sob: Bridge}' },
  [SectionType.Chorus]: { footer: '{eoc}', header: '{soc: Chorus}' },
  [SectionType.Comment]: { footer: '}', header: '{c: ', selectedTextIsHeader: true },
  [SectionType.Instrumental]: { footer: '{eop}', header: '{sop: Instrumental}' },
  [SectionType.Intro]: { footer: '{eop}', header: '{sop: Intro}' },
  [SectionType.Outro]: { footer: '{eop}', header: '{sop: Outro}' },
  [SectionType.Post_Chorus]: { footer: '{eop}', header: '{sop: Post-Chorus}' },
  [SectionType.Pre_Chorus]: { footer: '{eop}', header: '{sop: Pre-Chorus}' },
  [SectionType.Solo]: { footer: '{eop}', header: '{sop: Solo}' },
  [SectionType.Tab]: { footer: '{eot}', header: '{sot}' },
  [SectionType.Verse]: { footer: '{eov}', header: '{sov: Verse 1}' },
};

@Component({
  imports: [MatGridListModule, MatDividerModule, MatButtonModule],
  selector: 'app-section-selector',
  styleUrl: './section-selector.component.scss',
  templateUrl: './section-selector.component.html',
})
export class SectionSelectorComponent {
  private readonly editorService: EditorService = inject(EditorService);
  private readonly formatSettingsService: ChordProFormatService = inject(ChordProFormatService);

  protected sections: SectionType[] = [
    SectionType.Comment,
    SectionType.Intro,
    SectionType.Instrumental,
    SectionType.Chorus,
    SectionType.Pre_Chorus,
    SectionType.Verse,
    SectionType.Post_Chorus,
    SectionType.Bridge,
    SectionType.Solo,
    SectionType.Outro,
    SectionType.Tab,
  ];

  insertSection(section: SectionType): void {
    const editor = this.editorService.monacoEditor;
    const model = editor.getModel();
    const selection = editor.getSelection();

    if (!model || !selection) {
      return;
    }

    const selectedText = model.getValueInRange(selection);
    const verseInsertion = section === SectionType.Verse ? this.getVerseInsertion(model, selection) : undefined;
    const snippet = this.getSectionSnippet(section, verseInsertion?.number);
    const text = snippet.selectedTextIsHeader ? `${snippet.header}${selectedText}${snippet.footer ?? ''}` : `${snippet.header}\n${selectedText}${snippet.footer ? `\n${snippet.footer}` : ''}`;

    const edits: Monaco.editor.IIdentifiedSingleEditOperation[] = [
      {
        forceMoveMarkers: true,
        range: selection,
        text,
      },
      ...(verseInsertion?.edits ?? []),
    ];

    editor.executeEdits('insert-section', edits);

    if (section === SectionType.Comment && !selectedText && this.formatSettingsService.format() === 'songbookpro') {
      editor.setPosition({
        column: selection.startColumn + 1,
        lineNumber: selection.startLineNumber,
      });
    }

    editor.focus();
  }

  private getVerseInsertion(model: Monaco.editor.ITextModel, selection: Monaco.Selection): { edits: Monaco.editor.IIdentifiedSingleEditOperation[]; number: number } {
    const content: string = model.getValue();
    const insertionOffset: number = model.getOffsetAt(selection.getStartPosition());
    const selectionEndOffset: number = model.getOffsetAt(selection.getEndPosition());

    const verseHeader: RegExp = /^[ \t]*\{(?:sov|start_of_verse|verse|c)(?:-[\w!]+)?[ \t]*:[ \t]*Verse[ \t]+(\d+)[ \t]*\}/gim;

    const versesBelow: RegExpMatchArray[] = [];
    let previousVerseNumber: number = 0;

    for (const match of content.matchAll(verseHeader)) {
      const matchOffset: number = match.index ?? 0;

      if (matchOffset < insertionOffset) {
        previousVerseNumber = Number(match[1]);
      } else if (matchOffset >= selectionEndOffset) {
        versesBelow.push(match);
      }
    }

    const number: number = previousVerseNumber + 1;
    let minimumFollowingNumber: number = number + 1;
    const edits: Monaco.editor.IIdentifiedSingleEditOperation[] = [];

    for (const match of versesBelow) {
      const existingNumber: number = Number(match[1]);
      const updatedNumber: number = Math.max(existingNumber, minimumFollowingNumber);

      if (updatedNumber !== existingNumber) {
        const numberOffset: number = (match.index ?? 0) + match[0].lastIndexOf(match[1]);
        const start: Monaco.Position = model.getPositionAt(numberOffset);
        const end: Monaco.Position = model.getPositionAt(numberOffset + match[1].length);

        edits.push({
          forceMoveMarkers: true,
          range: {
            endColumn: end.column,
            endLineNumber: end.lineNumber,
            startColumn: start.column,
            startLineNumber: start.lineNumber,
          },
          text: String(updatedNumber),
        });
      }

      minimumFollowingNumber = updatedNumber + 1;
    }

    return { edits, number };
  }

  private getSectionSnippet(section: SectionType, verseNumber = 1): SectionSnippet {
    const snippet = sectionSnippets[section];

    if (section === SectionType.Verse) {
      return { ...snippet, header: `{sov: Verse ${verseNumber}}` };
    }

    if (this.formatSettingsService.format() !== 'songbookpro') {
      return snippet;
    }

    if (section === SectionType.Bridge) {
      return { header: '{c: Bridge}' };
    }

    if (section === SectionType.Comment) {
      return { footer: ')', header: '(', selectedTextIsHeader: true };
    }

    const partLabel = snippet.header.match(/^\{sop: (.*?)\}$/)?.[1];
    if (partLabel) {
      return { header: `{c: ${partLabel}}` };
    }

    return snippet;
  }
}
