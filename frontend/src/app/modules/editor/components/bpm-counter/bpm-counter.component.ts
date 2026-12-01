import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';

import { BpmService } from '../../services/bpm.service';
import { EditorService } from '../../services/editor.service';

@Component({
  imports: [CommonModule, MatButtonModule, MatIconModule, MatTooltipModule],
  selector: 'app-bpm-counter',
  styleUrl: './bpm-counter.component.scss',
  templateUrl: './bpm-counter.component.html',
})
export class BpmCounterComponent {
  constructor(
    protected readonly bpmService: BpmService,
    private readonly editorService: EditorService,
  ) {}

  protected async onApplyBpm(): Promise<void> {
    await this.editorService.applyBpm();
  }

  protected onReset(): void {
    this.bpmService.reset();
  }

  protected onTab(): void {
    this.bpmService.tap();
  }
}
