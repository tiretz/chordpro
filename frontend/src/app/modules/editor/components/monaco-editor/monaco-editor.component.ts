import type * as Monaco from 'monaco-editor';

import { Component, inject } from '@angular/core';
import { MonacoEditorModule } from 'ngx-monaco-editor-v2';

import { EditorService } from '../../services/editor.service';

@Component({
  imports: [MonacoEditorModule],
  selector: 'app-monaco-editor',
  styleUrl: './monaco-editor.component.scss',
  templateUrl: './monaco-editor.component.html',
})
export class MonacoEditorComponent {
  private readonly editorService: EditorService = inject(EditorService);

  options: Monaco.editor.IStandaloneEditorConstructionOptions = {};

  protected onDropAreaDragOver(event: DragEvent): void {
    event.stopImmediatePropagation();
    event.preventDefault();

    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = 'copy';
    }
  }

  protected async onDropAreaDrop(event: DragEvent): Promise<void> {
    event.stopImmediatePropagation();
    event.preventDefault();

    if (event.dataTransfer && event.dataTransfer.files.length > 0 && event.dataTransfer.files[0].name.toLowerCase().endsWith('.chopro')) {
      this.editorService.reset();

      const file = event.dataTransfer.files[0];
      this.editorService.monacoEditor.setValue(await file.text());
    }
  }

  protected onMonacoEditorInit(editor: Monaco.editor.IStandaloneCodeEditor): void {
    this.editorService.init(editor);
  }
}
