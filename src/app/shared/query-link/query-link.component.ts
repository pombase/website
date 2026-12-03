import { Component, OnInit, Input, ChangeDetectionStrategy } from '@angular/core';

import { QueryService } from '../../query.service';
import { QueryRouterService } from '../../query-router.service';

@Component({
    selector: 'app-query-link',
    templateUrl: './query-link.component.html',
    styleUrls: ['./query-link.component.css'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class QueryLinkComponent implements OnInit {
  @Input() goToResults: boolean;
  @Input() predefinedQueryId: string;
  @Input() linkText: string;

  titleText = '';

  constructor(private queryService: QueryService,
              private queryRouterService: QueryRouterService) { }

  ngOnInit() {
    if (!this.linkText || this.linkText.includes('<<count>>')) {
      this.queryService.postPredefinedQueryCount(this.predefinedQueryId)
        .then((results) => {
          this.titleText = '';

          if (this.linkText && this.linkText.includes('<<count>>')) {
            let count = results.getRowCount().toString();
            this.linkText = this.linkText.replace('<<count>>', count);
          } else {
            this.linkText = String(results.getRowCount());
          }

          if (results.getRowCount() != 0) {
            this.titleText = `Click to view ${results.getRowCount()} genes`;
          }
        });
    }
  }

  gotoResults(): void {
    this.queryRouterService.gotoPredefinedQueryResults(this.predefinedQueryId);
  }
}
