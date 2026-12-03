import { Component, OnInit, ChangeDetectorRef } from '@angular/core';

import { PombaseAPIService, ReferenceShort } from '../pombase-api.service';


@Component({
    selector: 'app-recent-community-pubs',
    templateUrl: './recent-community-pubs.component.html',
    styleUrls: ['./recent-community-pubs.component.css'],
    standalone: false
})
export class RecentCommunityPubsComponent implements OnInit {
  recentCommunityCurationPubs: Array<ReferenceShort>;

  constructor(private pombaseApiService: PombaseAPIService,
              private changeDetector: ChangeDetectorRef) { }

  ngOnInit() {
    this.pombaseApiService.getRecentReferences()
      .then(recentReferences => {
        this.changeDetector.markForCheck();
        this.recentCommunityCurationPubs = recentReferences.community_curated.splice(0, 4);
      });
  }
}
