import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDividerModule } from '@angular/material/divider';
import { MatGridListModule } from '@angular/material/grid-list';
import { MatInputModule } from '@angular/material/input';

import { EditorService } from '../../services/editor.service';

@Component({
  imports: [MatGridListModule, MatInputModule, MatDividerModule, MatButtonModule],
  selector: 'app-chord-selector',
  styleUrl: './chord-selector.component.scss',
  templateUrl: './chord-selector.component.html',
})
export class ChordSelectorComponent {
  private readonly editorService: EditorService = inject(EditorService);
  protected readonly chords = this.editorService.chords;

  insertChord(chord: string): void {
    this.editorService.insertChord(chord);
  }
}
