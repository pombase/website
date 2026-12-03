import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { PombaseAPIService, Metadata } from '../pombase-api.service';

@Component({
    selector: 'app-all-cv-versions',
    templateUrl: './all-cv-versions.component.html',
    styleUrls: ['./all-cv-versions.component.css'],
    standalone: false
})
export class AllCvVersionsComponent implements OnInit {
  metadata: Metadata;

  constructor(private pombaseApiService: PombaseAPIService,
              private changeDetector: ChangeDetectorRef) { }

  ngOnInit(): void {

    this.pombaseApiService.getMetadata()
      .then(metadata => {
        this.changeDetector.markForCheck();
        this.metadata = metadata;
      });
  }

}
