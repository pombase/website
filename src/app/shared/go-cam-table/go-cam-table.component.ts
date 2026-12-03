import { ChangeDetectorRef, Component } from '@angular/core';
import { GoCamSummary, PombaseAPIService } from '../../pombase-api.service';

@Component({
    selector: 'app-go-cam-table',
    templateUrl: './go-cam-table.component.html',
    styleUrls: ['./go-cam-table.component.css'],
    standalone: false
})
export class GoCamTableComponent {
  gocams: Array<GoCamSummary> = [];

  constructor(private pombaseApiService: PombaseAPIService,
              private changeDetector: ChangeDetectorRef) {
    this.pombaseApiService.getAllGoCamSummaries()
      .then(results => {
        this.changeDetector.markForCheck();
        this.gocams = results;
      });
  }
}
