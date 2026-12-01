import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDividerModule } from '@angular/material/divider';
import { MatGridListModule } from '@angular/material/grid-list';

import { EditorService } from '../../services/editor.service';

export enum InlineType {
  SquareBrackets = '[]',
  CurlyBrackets = '{}',
}

@Component({
  imports: [MatGridListModule, MatDividerModule, MatButtonModule],
  selector: 'app-inline-selector',
  styleUrl: './inline-selector.component.scss',
  templateUrl: './inline-selector.component.html',
})
export class InlineSelectorComponent {
  private readonly editorService: EditorService = inject(EditorService);

  protected inlines: InlineType[] = [InlineType.SquareBrackets, InlineType.CurlyBrackets];

  insertInline(inline: string): void {
    const selectedText = this.editorService.monacoEditor.getModel().getValueInRange(this.editorService.monacoEditor.getSelection());

    let textToInsert = '';

    switch (inline) {
      case InlineType.SquareBrackets:
        textToInsert = `[${selectedText}]`;
        break;

      case InlineType.CurlyBrackets:
        textToInsert = `{${selectedText}}`;
        break;

      default:
        break;
    }

    this.editorService.monacoEditor.executeEdits('insert-preselected-text-with-inline', [
      {
        forceMoveMarkers: true,
        range: this.editorService.monacoEditor.getSelection(),
        text: textToInsert,
      },
    ]);

    this.editorService.monacoEditor.focus();
  }
}
