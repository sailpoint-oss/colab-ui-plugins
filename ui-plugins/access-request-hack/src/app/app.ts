import { Component, ChangeDetectionStrategy } from '@angular/core';
import { StageComponent } from './request-center/stage.component';

@Component({
  selector: 'app-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [StageComponent],
  template: `<arc-stage />`,
})
export class App {}
