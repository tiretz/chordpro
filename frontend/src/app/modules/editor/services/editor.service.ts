import { inject, Injectable } from '@angular/core';
import { BehaviorSubject, firstValueFrom, Observable } from 'rxjs';

import { IChords } from '../../../core/models/chords.interface';
import { ApiService } from '../../../core/services/api.service';
import { BpmService } from './bpm.service';

@Injectable({
  providedIn: 'root',
})
export class EditorService {
  private readonly apiService: ApiService = inject(ApiService);
  private readonly bpmService: BpmService = inject(BpmService);

  public chords: BehaviorSubject<string[]> = new BehaviorSubject<string[]>([]);
  public chords$: Observable<string[]> = this.chords.asObservable();
  private currentKeyAndChords: [string | undefined, string[] | undefined] = [undefined, undefined];
  public monacoEditor: any | undefined;

  constructor() {
    this.onValueChange = this.onValueChange.bind(this);
  }

  public async applyBpm(): Promise<void> {
    const content: string | null | undefined = this.monacoEditor.getValue();

    if (!content) {
      return;
    }

    const replacedContent: string = content.replace(/({tempo: )(.*?)(})/g, `$1${(await firstValueFrom(this.bpmService.bpm$)).toFixed(0).toString()}$3`);

    this.monacoEditor.setValue(replacedContent);
  }

  private checkKeyChange(content: string): void {
    const regexMatches: IterableIterator<RegExpMatchArray> = content.matchAll(/{key: ?([A-G][b|#]?m?)}/g);
    const matches: RegExpMatchArray[] = [...regexMatches];

    if (matches.length === 0) {
      return;
    }

    for (const match of matches) {
      const newKey = match[1];

      if (newKey == this.currentKeyAndChords[0]) {
        break;
      }

      this.apiService.getChords(newKey).subscribe({
        next: (chords: IChords) => {
          this.currentKeyAndChords[0] = chords.key;
          this.currentKeyAndChords[1] = chords.chords;

          const content = this.monacoEditor.getValue();

          if (!content) {
            return;
          }

          this.updateChordSelector(content);
        },
      });

      break;
    }
  }

  public init(editor: any) {
    const monaco = (<any>window).monaco;

    // Register a new language
    monaco.languages.register({ id: 'chordpro' });

    // Language configuration
    const languageConfig = {
      autoClosingPairs: [
        { close: '}', open: '{' },
        { close: ']', open: '[' },
        { close: ')', open: '(' },
        { close: "'", notIn: ['string', 'comment'], open: "'" },
        { close: '"', notIn: ['string', 'comment'], open: '"' },
      ],
      surroundingPairs: [
        { close: '}', open: '{' },
        { close: ']', open: '[' },
        { close: ')', open: '(' },
        { close: '>', open: '<' },
        { close: "'", open: "'" },
        { close: '"', open: '"' },
      ],
    };

    monaco.languages.setLanguageConfiguration('chordpro', languageConfig);

    // Register a tokens provider for the language
    monaco.languages.setMonarchTokensProvider('chordpro', {
      defaultToken: '',
      tokenizer: {
        root: [
          [/\{(title|t|subtitle|st|su|album|artist|author|key|k|ok|capo|tempo|time|duration|book|number|flow|midi|midi-index|pitch|keywords|topic|copyright|footer|f|ccli|restrictions|composer|lyricist)(:[^{}]*)\}/, 'meta-data-directives'],
          [/\{(comment|c|comment_bold|cb|comment_italic|ci|guitar_comment|gc)(:[^{}]*)\}/, 'formatting-directives'],
          [/\{((start_of_chorus|soc)(:([^{}]*))?|end_of_chorus|eoc)\}/, 'environment-directives-chorus'],
          [/\{((start_of_verse|sov)(:([^{}]*))?|end_of_verse|eov)\}/, 'environment-directives-verse'],
          [/\{((start_of_tab|sot)(:([^{}]*))?|end_of_tab|eot)\}/, 'environment-directives-tab'],
          [/\{((start_of_bridge|sob)((:|\\s)([^{}]*))?|end_of_bridge|eob)\}/, 'environment-directives-bridge'],
          [/\{((start_of_part|sop)((:|\\s)([^{}]*))?|end_of_p|eop)\}/, 'environment-directives-part'],
          [/\[.*?\]/, 'chord-diagrams'],
          // [/((E|e|B|b|G|g|D|d|A|a){1}\\||\\|{1,2})/, "chord-diagrams-chords"],
          [/\{(define)(:([^{}]*))?\}/, 'chord-diagrams-define'],
          [/\{(textsize|textfont|chordsize|chordfont)(:([^{}]*))?\}/, 'fonts-sizes-colours'],
          [/\{(new_page|np|new_physical_page|npp)([^{}]*)\}/, 'output-related-directives'],
        ],
      },
    });

    // Define a new theme that contains only rules that match this language
    monaco.editor.defineTheme('chordpro-theme', {
      base: 'vs-dark',
      colors: {
        'editor.foreground': '#FFFFFF',
      },
      inherit: true,
      rules: [
        { foreground: 'D16969', token: 'meta-data-directives' },
        {
          fontStyle: 'italic',
          foreground: '808080',
          token: 'formatting-directives',
        },
        {
          foreground: '569CD6',
          token: 'environment-directives-chorus',
        },
        { foreground: 'FFFFFF', token: 'environment-directives-verse' },
        { foreground: 'DCDCAA', token: 'environment-directives-tab' },
        {
          foreground: 'FFFFFF',
          token: 'environment-directives-bridge',
        },
        { foreground: 'FFFFFF', token: 'environment-directives-part' },
        { foreground: 'B5CEA8', token: 'chord-diagrams' },
        // { token: "chord-diagrams-chords", foreground: "D16969" },
        { foreground: 'FFFFFF', token: 'chord-diagrams-define' },
        { foreground: '808080', token: 'fonts-sizes-colours' },
        { foreground: '808080', token: 'output-related-directives' },
      ],
    });

    // Register a completion item provider for the new language
    monaco.languages.registerCompletionItemProvider('chordpro', {
      provideCompletionItems: (model: any, position: any) => {
        var word = model.getWordUntilPosition(position);
        var range = {
          endColumn: word.endColumn,
          endLineNumber: position.lineNumber,
          startColumn: word.startColumn,
          startLineNumber: position.lineNumber,
        };
        var suggestions = [
          // Chorus
          {
            documentation: 'Chorus snipped.',
            insertText: ['{soc: Chorus}', '$0', '{eoc}'].join('\n'),
            insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            kind: monaco.languages.CompletionItemKind.Snippet,
            label: 'chorus',
            range: range,
          },
          {
            documentation: 'Start of chorus.',
            insertText: ['{soc: Chorus}', '$0'].join('\n'),
            insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            kind: monaco.languages.CompletionItemKind.Snippet,
            label: 'soc',
            range: range,
          },
          {
            documentation: 'End of chorus.',
            insertText: ['{eoc}'].join('\n'),
            kind: monaco.languages.CompletionItemKind.Text,
            label: 'eoc',
            range: range,
          },
          {
            documentation: 'Start of chorus.',
            insertText: ['{start_of_chorus: Chorus}', '$0'].join('\n'),
            insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            kind: monaco.languages.CompletionItemKind.Snippet,
            label: 'start_of_chorus',
            range: range,
          },
          {
            documentation: 'End of chorus.',
            insertText: ['{end_of_chorus}'].join('\n'),
            kind: monaco.languages.CompletionItemKind.Text,
            label: 'end_of_chorus',
            range: range,
          },

          // Verse
          {
            documentation: 'Verse snipped.',
            insertText: ['{sov: Verse $0}', '', '{eov}'].join('\n'),
            insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            kind: monaco.languages.CompletionItemKind.Snippet,
            label: 'verse',
            range: range,
          },
          {
            documentation: 'Verse 1 snipped.',
            insertText: ['{sov: Verse 1}', '$0', '{eov}'].join('\n'),
            insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            kind: monaco.languages.CompletionItemKind.Snippet,
            label: 'verse_1',
            range: range,
          },
          {
            documentation: 'Verse 2 snipped.',
            insertText: ['{sov: Verse 2}', '$0', '{eov}'].join('\n'),
            insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            kind: monaco.languages.CompletionItemKind.Snippet,
            label: 'verse_2',
            range: range,
          },
          {
            documentation: 'Verse 3 snipped.',
            insertText: ['{sov: Verse 3}', '$0', '{eov}'].join('\n'),
            insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            kind: monaco.languages.CompletionItemKind.Snippet,
            label: 'verse_3',
            range: range,
          },
          {
            documentation: 'Verse 4 snipped.',
            insertText: ['{sov: Verse 4}', '$0', '{eov}'].join('\n'),
            insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            kind: monaco.languages.CompletionItemKind.Snippet,
            label: 'verse_4',
            range: range,
          },
          {
            documentation: 'Verse 5 snipped.',
            insertText: ['{sov: Verse 5}', '$0', '{eov}'].join('\n'),
            insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            kind: monaco.languages.CompletionItemKind.Snippet,
            label: 'verse_5',
            range: range,
          },
          {
            documentation: 'Start of verse.',
            insertText: ['{sov: Verse $0}'].join('\n'),
            insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            kind: monaco.languages.CompletionItemKind.Snippet,
            label: 'sov',
            range: range,
          },
          {
            documentation: 'End of verse.',
            insertText: ['{eov}'].join('\n'),
            kind: monaco.languages.CompletionItemKind.Text,
            label: 'eov',
            range: range,
          },
          {
            documentation: 'Start of verse.',
            insertText: ['{start_of_verse: Verse $0}'].join('\n'),
            insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            kind: monaco.languages.CompletionItemKind.Snippet,
            label: 'start_of_verse',
            range: range,
          },
          {
            documentation: 'End of verse.',
            insertText: ['{end_of_verse}'].join('\n'),
            kind: monaco.languages.CompletionItemKind.Text,
            label: 'end_of_verse',
            range: range,
          },

          // Bridge
          {
            documentation: 'Bridge snipped.',
            insertText: ['{sob: Bridge}', '$0', '{eob}'].join('\n'),
            insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            kind: monaco.languages.CompletionItemKind.Snippet,
            label: 'bridge',
            range: range,
          },
          {
            documentation: 'Start of bridge.',
            insertText: ['{sob: Bridge}', '$0'].join('\n'),
            insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            kind: monaco.languages.CompletionItemKind.Snippet,
            label: 'sob',
            range: range,
          },
          {
            documentation: 'End of bridge.',
            insertText: ['{eob}'].join('\n'),
            kind: monaco.languages.CompletionItemKind.Text,
            label: 'eob',
            range: range,
          },
          {
            documentation: 'Start of bridge.',
            insertText: ['{start_of_bridge: Bridge}', '$0'].join('\n'),
            insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            kind: monaco.languages.CompletionItemKind.Snippet,
            label: 'start_of_bridge',
            range: range,
          },
          {
            documentation: 'End of bridge.',
            insertText: ['{end_of_bridge}'].join('\n'),
            kind: monaco.languages.CompletionItemKind.Text,
            label: 'end_of_bridge',
            range: range,
          },

          // Part
          {
            documentation: 'Part snipped.',
            insertText: ['{sop: $0}', '', '{eop}'].join('\n'),
            insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            kind: monaco.languages.CompletionItemKind.Snippet,
            label: 'part',
            range: range,
          },
          {
            documentation: 'Start of part.',
            insertText: ['{sop: $0}'].join('\n'),
            insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            kind: monaco.languages.CompletionItemKind.Snippet,
            label: 'sop',
            range: range,
          },
          {
            documentation: 'End of part.',
            insertText: ['{eop}'].join('\n'),
            kind: monaco.languages.CompletionItemKind.Text,
            label: 'eop',
            range: range,
          },
          {
            documentation: 'Start of part.',
            insertText: ['{start_of_part: $0}'].join('\n'),
            insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            kind: monaco.languages.CompletionItemKind.Snippet,
            label: 'start_of_part',
            range: range,
          },
          {
            documentation: 'End of part.',
            insertText: ['{end_of_part}'].join('\n'),
            kind: monaco.languages.CompletionItemKind.Text,
            label: 'end_of_part',
            range: range,
          },

          // Tab
          {
            documentation: 'Tab snipped.',
            insertText: ['{sot}', '$0', '{eot}'].join('\n'),
            insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            kind: monaco.languages.CompletionItemKind.Snippet,
            label: 'tab',
            range: range,
          },
          {
            documentation: 'Start of tab.',
            insertText: ['{sot}', '$0'].join('\n'),
            insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            kind: monaco.languages.CompletionItemKind.Snippet,
            label: 'sot',
            range: range,
          },
          {
            documentation: 'End of tab.',
            insertText: ['{eot}'].join('\n'),
            kind: monaco.languages.CompletionItemKind.Text,
            label: 'eot',
            range: range,
          },
          {
            documentation: 'Start of tab.',
            insertText: ['{start_of_tab}', '$0'].join('\n'),
            insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            kind: monaco.languages.CompletionItemKind.Snippet,
            label: 'start_of_tab',
            range: range,
          },
          {
            documentation: 'End of tab.',
            insertText: ['{end_of_tab}'].join('\n'),
            kind: monaco.languages.CompletionItemKind.Text,
            label: 'end_of_tab',
            range: range,
          },
          {
            documentation: 'Insert tab template.',
            insertText: ['e|----|', 'B|----|', 'G|----|', 'D|----|', 'A|----|', 'E|----|'].join('\n'),
            insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            kind: monaco.languages.CompletionItemKind.Snippet,
            label: 'tab_template',
            range: range,
          },

          // Custom sections
          {
            documentation: 'Insert pre-chorus section.',
            insertText: ['{sop: Pre-Chorus}', '$0', '{eop}'].join('\n'),
            insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            kind: monaco.languages.CompletionItemKind.Snippet,
            label: 'pre_chorus',
            range: range,
          },
          {
            documentation: 'Insert post-chorus section.',
            insertText: ['{sop: Post-Chorus}', '$0', '{eop}'].join('\n'),
            insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            kind: monaco.languages.CompletionItemKind.Snippet,
            label: 'post_chorus',
            range: range,
          },
          {
            documentation: 'Insert intro section.',
            insertText: ['{sop: Intro}', '$0', '{eop}'].join('\n'),
            insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            kind: monaco.languages.CompletionItemKind.Snippet,
            label: 'intro',
            range: range,
          },
          {
            documentation: 'Insert outro section.',
            insertText: ['{sop: Outro}', '$0', '{eop}'].join('\n'),
            insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            kind: monaco.languages.CompletionItemKind.Snippet,
            label: 'outro',
            range: range,
          },
          {
            documentation: 'Insert instrumental section.',
            insertText: ['{sop: Instrumental}', '$0', '{eop}'].join('\n'),
            insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            kind: monaco.languages.CompletionItemKind.Snippet,
            label: 'instrumental',
            range: range,
          },
          {
            documentation: 'Insert solo section.',
            insertText: ['{sop: Solo}', '$0', '{eop}'].join('\n'),
            insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            kind: monaco.languages.CompletionItemKind.Snippet,
            label: 'solo',
            range: range,
          },
          {
            documentation: 'Insert comment.',
            insertText: '{c: $0}',
            insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            kind: monaco.languages.CompletionItemKind.Snippet,
            label: 'comment',
            range: range,
          },
        ];
        return { suggestions: suggestions };
      },
    });

    // Update editor options
    editor.updateOptions({
      autoClosingBrackets: 'languageDefined',
      automaticLayout: true,
      fixedOverflowWidgets: true,
      minimap: { enabled: true },
      scrollBeyondLastLine: false,
      theme: 'chordpro-theme',
      value: null,
      wordWrap: 'on',
      wrappingStrategy: 'advanced',
    });

    // Add chord-insert commands
    for (let index = 0; index < 9; index++) {
      editor.addCommand(monaco.KeyMod.WinCtrl | monaco.KeyCode[`Digit${index + 1}`], () => {
        if (this.chords && this.chords.value.length > index) {
          this.insertChord(this.chords.value[index]);
        }
      });
    }

    const model = editor.getModel();

    monaco.editor.setModelLanguage(model, 'chordpro');

    model.onDidChangeContent(this.onValueChange);

    this.monacoEditor = editor;
  }

  public insertChord(chord: string): void {
    this.monacoEditor.executeEdits('insert-chord', [
      {
        forceMoveMarkers: true,
        range: this.monacoEditor.getSelection(),
        text: `[${chord}]`,
      },
    ]);

    this.monacoEditor.focus();
  }

  public getDownloadFilename(): string {
    return `${[...this.monacoEditor.getValue().matchAll(/{artist: ?(.*?)}/g)]?.[0]?.[1] || 'Artist'} - ${[...this.monacoEditor.getValue().matchAll(/{title: ?(.*?)}/g)]?.[0]?.[1] || 'Title'}.chopro`;
  }

  private async onValueChange(event: any): Promise<void> {
    const content = this.monacoEditor.getValue();

    if (!content) {
      return;
    }

    this.checkKeyChange(content);
    this.updateChordSelector(content);
  }

  public reset(): void {
    this.monacoEditor.setValue('');
    this.bpmService.reset();
    this.chords.next([]);
  }

  private updateChordSelector(content: string): void {
    const regexMatches: IterableIterator<RegExpMatchArray> = content.matchAll(/\[(([A-G](#|b)?(\d)?)(\(?(M|maj|major|m|min|minor|dim|sus|dom|aug)?(\+|-|add)?\d*\)?)(\/([A-G](#|b)?))?)\]/g);
    const matches: RegExpMatchArray[] = [...regexMatches];

    if (matches.length === 0) {
      this.chords.next(this.currentKeyAndChords[1] ?? []);
      return;
    }

    const chordMap = new Map<string, { chord: string; occurence: number }>();

    for (const match of matches) {
      const chord: string = match[1].toLowerCase();

      if (chord === '') {
        continue;
      }

      chordMap.set(chord, {
        chord: match[1],
        occurence: (chordMap.get(chord)?.occurence ?? 0) + 1,
      });
    }

    const chordsSortedByOccurrence: string[] = [...chordMap.entries()].sort((a, b) => b[1].occurence - a[1].occurence).map((pair) => pair[1].chord);

    const finalChords: string[] = chordsSortedByOccurrence;

    const keyChords: string[] | undefined = this.currentKeyAndChords[1];

    if (keyChords) {
      for (const chord of keyChords) {
        if (finalChords.indexOf(chord) === -1) {
          finalChords.push(chord);
        }
      }
    }

    this.chords.next(finalChords);
  }
}
