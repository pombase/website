import { Component, ChangeDetectorRef } from '@angular/core';

import { GoCamTotalStats, PombaseAPIService } from '../pombase-api.service';

@Component({
  selector: 'app-gocam-total-stats',
  templateUrl: './gocam-total-stats.component.html',
  styleUrl: './gocam-total-stats.component.css',
  standalone: false,
})
export class GocamTotalStatsComponent {
  stats?: GoCamTotalStats;

  constructor(pombaseApi: PombaseAPIService,
              private changeDetector: ChangeDetectorRef) {
    pombaseApi.getGoCamTotalStats()
      .then((stats: GoCamTotalStats) => {
        this.changeDetector.markForCheck();
        this.stats = stats;
      });
  }
}
