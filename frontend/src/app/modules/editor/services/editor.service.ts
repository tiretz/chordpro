import type * as Monaco from 'monaco-editor';

import { inject, Injectable } from '@angular/core';
import { BehaviorSubject, firstValueFrom, Observable, Subscription } from 'rxjs';

import { IChords } from '../../../core/models/chords.interface';
import { ApiService } from '../../../core/services/api.service';
import { ChordProFormat, ChordProFormatService } from '../../../core/services/chordpro-format.service';
import { BpmService } from './bpm.service';

const monarchRule = (pattern: RegExp, token: string): Monaco.languages.IMonarchLanguageRule => [pattern, token];

@Injectable({
  providedIn: 'root',
})
export class EditorService {
  private readonly apiService: ApiService = inject(ApiService);
  private readonly bpmService: BpmService = inject(BpmService);
  private readonly contentStorageKey = 'chordpro.editor.content';
  private readonly formatSettingsService: ChordProFormatService = inject(ChordProFormatService);

  public chords: BehaviorSubject<string[]> = new BehaviorSubject<string[]>([]);
  public chords$: Observable<string[]> = this.chords.asObservable();
  private currentKeyAndChords: [string | undefined, string[] | undefined] = [undefined, undefined];
  private formatSubscription: Subscription | undefined;
  public monacoEditor!: Monaco.editor.IStandaloneCodeEditor;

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

  public init(editor: Monaco.editor.IStandaloneCodeEditor): void {
    const monaco = (window as unknown as { monaco: typeof import('monaco-editor') }).monaco;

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

    const formats: ChordProFormat[] = ['chordpro', 'songbookpro'];

    for (const format of formats) {
      monaco.languages.register({ id: format });
      monaco.languages.setLanguageConfiguration(format, languageConfig);

      const languageDefinition: Monaco.languages.IMonarchLanguage = {
        defaultToken: '',
        tokenizer: {
          root: [
            monarchRule(/\{(new_song|ns)(?:-[\w!]+)?(?::[^{}]*|\s[^{}]*)?\}/, 'preamble-directives'),
            monarchRule(
              format === 'chordpro'
                ? /\{(title|t|sorttitle|subtitle|st|artist|sortartist|composer|lyricist|copyright|album|year|key|time|tempo|duration|capo|tag|meta)(?:-[\w!]+)?(?::[^{}]*|\s[^{}]*)?\}/
                : /\{(title|t|sorttitle|subtitle|st|su|sortartist|artist|author|composer|lyricist|copyright|album|year|key|k|ok|time|tempo|duration|capo|tag|meta|book|number|flow|midi|midi-index|pitch|keywords|topic|footer|f|ccli|CCLI|restrictions)(?:-[\w!]+)?(?::[^{}]*|\s[^{}]*)?\}/,
              'meta-data-directives',
            ),
            ...(format === 'songbookpro' ? [monarchRule(/\{c(?:-[\w!]+)?(?::[^{}]*|\s[^{}]*)?\}/, 'normal-text-directive')] : []),
            monarchRule(/\{(comment|c|highlight|comment_italic|ci|comment_box|cb|image)(?:-[\w!]+)?(?::[^{}]*|\s[^{}]*)?\}/, 'formatting-directives'),
            monarchRule(/\{(chorus|start_of_chorus|soc|end_of_chorus|eoc)(?:-[\w!]+)?(?::[^{}]*|\s[^{}]*)?\}/, 'environment-directives-chorus'),
            format === 'songbookpro'
              ? monarchRule(/\{(verse|start_of_verse|sov|end_of_verse|eov)(?:-[\w!]+)?(?::[^{}]*|\s[^{}]*)?\}/, 'environment-directives-verse')
              : monarchRule(/\{(start_of_verse|sov|end_of_verse|eov)(?:-[\w!]+)?(?::[^{}]*|\s[^{}]*)?\}/, 'environment-directives-verse'),
            format === 'songbookpro'
              ? monarchRule(/\{(bridge)(?:-[\w!]+)?(?::[^{}]*|\s[^{}]*)?\}/, 'environment-directives-bridge')
              : monarchRule(/\{(start_of_bridge|sob|end_of_bridge|eob)(?:-[\w!]+)?(?::[^{}]*|\s[^{}]*)?\}/, 'environment-directives-bridge'),
            monarchRule(/\{(start_of_tab|sot|end_of_tab|eot)(?:-[\w!]+)?(?::[^{}]*|\s[^{}]*)?\}/, 'environment-directives-tab'),
            monarchRule(/\{(grid|g|no_grid|ng|start_of_grid|sog|end_of_grid|eog)(?:-[\w!]+)?(?::[^{}]*|\s[^{}]*)?\}/, 'environment-directives-grid'),
            monarchRule(/\{(start_of_abc|end_of_abc|start_of_ly|end_of_ly|start_of_svg|end_of_svg|start_of_textblock|end_of_textblock)(?:-[\w!]+)?(?::[^{}]*|\s[^{}]*)?\}/, 'delegated-environment-directives'),
            monarchRule(/\{(define|chord|transpose)(?:-[\w!]+)?(?::[^{}]*|\s[^{}]*)?\}/, 'chordpro-function-directives'),
            monarchRule(
              /\{(chordfont|cf|chordsize|cs|chordcolour|chorusfont|chorussize|choruscolour|footerfont|footersize|footercolour|gridfont|gridsize|gridcolour|tabfont|tabsize|tabcolour|labelfont|labelsize|labelcolour|tocfont|tocsize|toccolour|textfont|tf|textsize|ts|textcolour|titlefont|titlesize|titlecolour)(?:-[\w!]+)?(?::[^{}]*|\s[^{}]*)?\}/,
              'fonts-sizes-colours',
            ),
            monarchRule(/\{(new_page|np|new_physical_page|npp|column_break|colb|pagetype|diagrams|titles|columns|col)(?:-[\w!]+)?(?::[^{}]*|\s[^{}]*)?\}/, 'output-related-directives'),
            ...(format === 'songbookpro' ? [monarchRule(/\{(textcolor|textfill)(?:-[\w!]+)?(?::[^{}]*|\s[^{}]*)?\}/, 'songbookpro-colour-directives')] : []),
            monarchRule(/\{(x_[\w-]+)(?::[^{}]*|\s[^{}]*)?\}/, 'custom-directives'),
            ...(format === 'songbookpro' ? [monarchRule(/\([^()\n]*\)/, 'formatting-directives')] : []),
            monarchRule(/\[.*?\]/, 'chord-diagrams'),
            monarchRule(/\{[^{}]+\}/, 'unsupported-directives'),
          ],
        },
      };

      monaco.languages.setMonarchTokensProvider(format, languageDefinition);
    }

    // Define a new theme that contains only rules that match this language
    monaco.editor.defineTheme('chordpro-theme', {
      base: 'vs-dark',
      colors: {
        'editor.foreground': '#FFFFFF',
      },
      inherit: true,
      rules: [
        { foreground: 'D16969', token: 'preamble-directives' },
        { foreground: 'D16969', token: 'meta-data-directives' },
        { foreground: 'FFFFFF', token: 'normal-text-directive' },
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
        { foreground: 'FFFFFF', token: 'environment-directives-grid' },
        { foreground: 'FFFFFF', token: 'delegated-environment-directives' },
        { foreground: 'FFFFFF', token: 'chordpro-function-directives' },
        { foreground: 'B5CEA8', token: 'chord-diagrams' },
        { foreground: '808080', token: 'fonts-sizes-colours' },
        { foreground: '808080', token: 'output-related-directives' },
        { foreground: 'DCDCAA', token: 'songbookpro-colour-directives' },
        { foreground: 'DCDCAA', token: 'custom-directives' },
        { fontStyle: 'underline', foreground: 'F44747', token: 'unsupported-directives' },
      ],
    });

    // Register completion providers for both format modes.
    const completionItemProvider = {
      provideCompletionItems: (model: Monaco.editor.ITextModel, position: Monaco.Position): Monaco.languages.CompletionList => {
        var word = model.getWordUntilPosition(position);

        var range = {
          endColumn: word.endColumn,
          endLineNumber: position.lineNumber,
          startColumn: word.startColumn,
          startLineNumber: position.lineNumber,
        };

        const importOnlyDirectives = ['title', 't', 'subtitle', 'st', 'artist', 'composer', 'lyricist', 'copyright', 'footer', 'ccli', 'CCLI', 'key', 'time', 'tempo', 'duration', 'capo', 'meta', 'x_sbp_tags', 'x_spb_tag'];

        const suggestions: Array<Monaco.languages.CompletionItem & { insertText: string; label: string }> = [
          ...importOnlyDirectives.map((directive: string) => ({
            documentation: 'SongbookPro import/export directive.',
            insertText: `{${directive}: $0}`,
            insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            kind: monaco.languages.CompletionItemKind.Snippet,
            label: directive,
            range: range,
          })),
          {
            documentation: 'Insert a section heading.',
            insertText: '{c: $0}',
            insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            kind: monaco.languages.CompletionItemKind.Snippet,
            label: 'c',
            range: range,
          },
          {
            documentation: 'Insert a section heading using the long directive name.',
            insertText: '{comment: $0}',
            insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            kind: monaco.languages.CompletionItemKind.Snippet,
            label: 'comment',
            range: range,
          },
          {
            documentation: 'Use the most recently defined chorus.',
            insertText: '{chorus}',
            kind: monaco.languages.CompletionItemKind.Text,
            label: 'chorus',
            range: range,
          },
          {
            documentation: 'Insert a verse directive.',
            insertText: '{verse}',
            kind: monaco.languages.CompletionItemKind.Text,
            label: 'verse',
            range: range,
          },
          {
            documentation: 'Insert a bridge directive.',
            insertText: '{bridge}',
            kind: monaco.languages.CompletionItemKind.Text,
            label: 'bridge',
            range: range,
          },
          ...['textcolor', 'textcolour', 'textfill'].map((directive: string) => ({
            documentation: 'Set the text or highlight colour.',
            insertText: `{${directive}: $0}`,
            insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            kind: monaco.languages.CompletionItemKind.Snippet,
            label: directive,
            range: range,
          })),
          {
            documentation: 'Reset the text colour.',
            insertText: '{textcolor}',
            kind: monaco.languages.CompletionItemKind.Text,
            label: 'textcolor_reset',
            range: range,
          },
          // Chorus
          {
            documentation: 'Chorus snipped.',
            insertText: ['{soc: Chorus}', '$0', '{eoc}'].join('\n'),
            insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            kind: monaco.languages.CompletionItemKind.Snippet,
            label: 'chorus_section',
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
            label: 'verse_section',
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

          {
            documentation: 'Insert a bridge section.',
            insertText: ['{bridge}', '$0'].join('\n'),
            insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            kind: monaco.languages.CompletionItemKind.Snippet,
            label: 'bridge_section',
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
            insertText: ['{c: Pre-Chorus}', '$0'].join('\n'),
            insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            kind: monaco.languages.CompletionItemKind.Snippet,
            label: 'pre_chorus',
            range: range,
          },
          {
            documentation: 'Insert post-chorus section.',
            insertText: ['{c: Post-Chorus}', '$0'].join('\n'),
            insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            kind: monaco.languages.CompletionItemKind.Snippet,
            label: 'post_chorus',
            range: range,
          },
          {
            documentation: 'Insert intro section.',
            insertText: ['{c: Intro}', '$0'].join('\n'),
            insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            kind: monaco.languages.CompletionItemKind.Snippet,
            label: 'intro',
            range: range,
          },
          {
            documentation: 'Insert outro section.',
            insertText: ['{c: Outro}', '$0'].join('\n'),
            insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            kind: monaco.languages.CompletionItemKind.Snippet,
            label: 'outro',
            range: range,
          },
          {
            documentation: 'Insert instrumental section.',
            insertText: ['{c: Instrumental}', '$0'].join('\n'),
            insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            kind: monaco.languages.CompletionItemKind.Snippet,
            label: 'instrumental',
            range: range,
          },
          {
            documentation: 'Insert solo section.',
            insertText: ['{c: Solo}', '$0'].join('\n'),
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
            label: 'comment_heading',
            range: range,
          },
        ];
        const format = this.formatSettingsService.format;
        const filteredSuggestions = suggestions
          .filter((suggestion) => {
            if (format === 'songbookpro') {
              return !['start_of_chorus', 'end_of_chorus', 'start_of_verse', 'end_of_verse', 'start_of_tab', 'end_of_tab'].includes(suggestion.label);
            }

            return !['x_sbp_tags', 'x_spb_tag', 'textcolor', 'textfill', 'textcolor_reset'].includes(suggestion.label);
          })
          .map((suggestion) => {
            if (typeof suggestion.insertText !== 'string') {
              return suggestion;
            }

            if (format === 'chordpro' && suggestion.label === 'bridge_section') {
              return { ...suggestion, insertText: '{sob: Bridge}\n$0\n{eob}' };
            }

            if (format === 'chordpro' && ['pre_chorus', 'post_chorus', 'intro', 'outro', 'instrumental', 'solo'].includes(suggestion.label)) {
              return {
                ...suggestion,
                insertText: suggestion.insertText.replace(/\{c: (.*?)\}/, '{sop: $1}').replace('$0', '$0\n{eop}'),
              };
            }

            if (format === 'songbookpro') {
              if (suggestion.label === 'bridge_section') {
                return { ...suggestion, insertText: '{c: Bridge}\n$0' };
              }

              if (suggestion.label === 'comment_heading') {
                return { ...suggestion, insertText: '($0)' };
              }
            }

            return suggestion;
          });

        return { suggestions: filteredSuggestions };
      },
    };

    monaco.languages.registerCompletionItemProvider('chordpro', completionItemProvider);
    monaco.languages.registerCompletionItemProvider('songbookpro', completionItemProvider);

    // Update editor options
    editor.updateOptions({
      autoClosingBrackets: 'languageDefined',
      automaticLayout: true,
      fixedOverflowWidgets: true,
      minimap: { enabled: true },
      scrollBeyondLastLine: false,
      theme: 'chordpro-theme',
      wordWrap: 'on',
      wrappingStrategy: 'advanced',
    });

    // Add chord-insert commands
    const digitKeys = [monaco.KeyCode.Digit1, monaco.KeyCode.Digit2, monaco.KeyCode.Digit3, monaco.KeyCode.Digit4, monaco.KeyCode.Digit5, monaco.KeyCode.Digit6, monaco.KeyCode.Digit7, monaco.KeyCode.Digit8, monaco.KeyCode.Digit9];

    for (const [index, digitKey] of digitKeys.entries()) {
      editor.addCommand(monaco.KeyMod.WinCtrl | digitKey, () => {
        if (this.chords && this.chords.value.length > index) {
          this.insertChord(this.chords.value[index]);
        }
      });
    }

    const model = editor.getModel();

    this.formatSubscription?.unsubscribe();
    if (model) {
      this.formatSubscription = this.formatSettingsService.format$.subscribe((format: ChordProFormat) => {
        monaco.editor.setModelLanguage(model, format);
      });

      model.onDidChangeContent(this.onValueChange);
    }

    this.monacoEditor = editor;

    const savedContent = this.readSavedContent();

    if (savedContent !== null) {
      editor.setValue(savedContent);
    }
  }

  public insertChord(chord: string): void {
    const selection = this.monacoEditor.getSelection();

    if (!selection) {
      return;
    }

    this.monacoEditor.executeEdits('insert-chord', [
      {
        forceMoveMarkers: true,
        range: selection,
        text: `[${chord}]`,
      },
    ]);

    this.monacoEditor.focus();
  }

  public getDownloadFilename(): string {
    return `${[...this.monacoEditor.getValue().matchAll(/{artist: ?(.*?)}/g)]?.[0]?.[1] || 'Artist'} - ${[...this.monacoEditor.getValue().matchAll(/{title: ?(.*?)}/g)]?.[0]?.[1] || 'Title'}.chopro`;
  }

  private async onValueChange(): Promise<void> {
    const content = this.monacoEditor.getValue();

    this.saveContent(content);

    if (!content) {
      return;
    }

    this.checkKeyChange(content);
    this.updateChordSelector(content);
  }

  public reset(): void {
    this.clearSavedContent();
    this.monacoEditor.setValue('');
    this.bpmService.reset();
    this.chords.next([]);
  }

  private readSavedContent(): string | null {
    try {
      return localStorage.getItem(this.contentStorageKey);
    } catch {
      return null;
    }
  }

  private saveContent(content: string): void {
    try {
      if (content) {
        localStorage.setItem(this.contentStorageKey, content);
      } else {
        this.clearSavedContent();
      }
    } catch {
      return;
    }
  }

  private clearSavedContent(): void {
    try {
      localStorage.removeItem(this.contentStorageKey);
    } catch {
      return;
    }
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
