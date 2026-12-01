import { ChangeDetectorRef, Component, OnDestroy, OnInit, ChangeDetectionStrategy, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDividerModule } from '@angular/material/divider';
import { MatGridListModule } from '@angular/material/grid-list';
import { MatInputModule } from '@angular/material/input';
import { Subscription } from 'rxjs';

import { EditorService } from '../../services/editor.service';

@Component({
  imports: [MatGridListModule, MatInputModule, MatDividerModule, MatButtonModule],
  selector: 'app-chord-selector',
  styleUrl: './chord-selector.component.scss',
  templateUrl: './chord-selector.component.html',
})
export class ChordSelectorComponent implements OnInit, OnDestroy {
  private readonly cdr: ChangeDetectorRef = inject(ChangeDetectorRef);
  private readonly editorService: EditorService = inject(EditorService);

  protected chords: string[] = [];
  private chordsSubscription: Subscription | undefined;

  ngOnDestroy(): void {
    this.chordsSubscription?.unsubscribe();
  }

  ngOnInit(): void {
    this.chordsSubscription = this.editorService.chords$.subscribe((chords) => {
      this.chords = chords;
      this.cdr.detectChanges();
    });
  }

  insertChord(chord: string): void {
    this.editorService.insertChord(chord);
  }
}
