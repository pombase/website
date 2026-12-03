import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';

import { PombaseAPIService, ReferenceShort } from '../pombase-api.service';


@Component({
    selector: 'app-recent-community-pubs',
    templateUrl: './recent-community-pubs.component.html',
    styleUrls: ['./recent-community-pubs.component.css'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class RecentCommunityPubsComponent implements OnInit {
  recentCommunityCurationPubs: Array<ReferenceShort>;

  constructor(private pombaseApiService: PombaseAPIService) { }

  ngOnInit() {
    this.pombaseApiService.getRecentReferences()
      .then(recentReferences => {
        this.recentCommunityCurationPubs = recentReferences.community_curated.splice(0, 4);
      });
  }
}
