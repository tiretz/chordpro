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
  Verse_1 = 'Verse 1',
  Verse_2 = 'Verse 2',
  Verse_3 = 'Verse 3',
  Verse_4 = 'Verse 4',
  Verse_5 = 'Verse 5',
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
  [SectionType.Verse_1]: { footer: '{eov}', header: '{sov: Verse 1}' },
  [SectionType.Verse_2]: { footer: '{eov}', header: '{sov: Verse 2}' },
  [SectionType.Verse_3]: { footer: '{eov}', header: '{sov: Verse 3}' },
  [SectionType.Verse_4]: { footer: '{eov}', header: '{sov: Verse 4}' },
  [SectionType.Verse_5]: { footer: '{eov}', header: '{sov: Verse 5}' },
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
    SectionType.Intro,
    SectionType.Verse_1,
    SectionType.Chorus,
    SectionType.Verse_2,
    SectionType.Bridge,
    SectionType.Verse_3,
    SectionType.Pre_Chorus,
    SectionType.Verse_4,
    SectionType.Post_Chorus,
    SectionType.Verse_5,
    SectionType.Instrumental,
    SectionType.Solo,
    SectionType.Outro,
    SectionType.Comment,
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
    const snippet = this.getSectionSnippet(section);
    const text = snippet.selectedTextIsHeader ? `${snippet.header}${selectedText}${snippet.footer ?? ''}` : `${snippet.header}\n${selectedText}${snippet.footer ? `\n${snippet.footer}` : ''}`;

    editor.executeEdits('insert-section', [
      {
        forceMoveMarkers: true,
        range: selection,
        text,
      },
    ]);

    if (section === SectionType.Comment && !selectedText && this.formatSettingsService.format === 'songbookpro') {
      editor.setPosition({
        column: selection.startColumn + 1,
        lineNumber: selection.startLineNumber,
      });
    }

    editor.focus();
  }

  private getSectionSnippet(section: SectionType): SectionSnippet {
    const snippet = sectionSnippets[section];

    if (this.formatSettingsService.format !== 'songbookpro') {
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
