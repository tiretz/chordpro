import { AfterViewInit, Component, ElementRef, inject, OnDestroy, ViewChild } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatDividerModule } from '@angular/material/divider';
import { MatIconModule } from '@angular/material/icon';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatTooltipModule } from '@angular/material/tooltip';

import { ChordProFormatService } from '../../core/services/chordpro-format.service';
import { ChordSelectorComponent } from './components/chord-selector/chord-selector.component';
import { InlineSelectorComponent } from './components/inline-selector/inline-selector.component';
import { MonacoEditorComponent } from './components/monaco-editor/monaco-editor.component';
import { PreviewDialogComponent } from './components/preview-dialog/preview-dialog.component';
import { SectionSelectorComponent } from './components/section-selector/section-selector.component';
import { EditorService } from './services/editor.service';

@Component({
  imports: [MatSidenavModule, MatDividerModule, MatButtonModule, MatIconModule, MatTooltipModule, MonacoEditorComponent, ChordSelectorComponent, InlineSelectorComponent, SectionSelectorComponent],
  selector: 'app-editor',
  styleUrl: './editor.component.scss',
  templateUrl: './editor.component.html',
})
export class EditorComponent implements AfterViewInit, OnDestroy {
  private readonly dialog = inject(MatDialog);
  private readonly editorService = inject(EditorService);
  private readonly formatSettingsService = inject(ChordProFormatService);
  protected readonly hasSection = this.editorService.hasSection;

  @ViewChild('editorContainer', { read: ElementRef })
  private editorContainer!: ElementRef<HTMLElement>;
  private resizeObserver?: ResizeObserver;

  ngAfterViewInit(): void {
    this.resizeObserver = new ResizeObserver(() => this.layoutMonacoEditor());
    this.resizeObserver.observe(this.editorContainer.nativeElement);
  }

  ngOnDestroy(): void {
    this.resizeObserver?.disconnect();
  }

  protected onEditorContainerResize(): void {
    this.layoutMonacoEditor();
  }

  private layoutMonacoEditor(): void {
    this.editorService.monacoEditor?.layout();
  }

  protected showPreview(): void {
    this.dialog.open(PreviewDialogComponent, {
      data: {
        format: this.formatSettingsService.format,
        htmlPreview: this.editorService.monacoEditor.getValue(),
      },
    });
  }
}
