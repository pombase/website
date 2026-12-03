import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { ActivatedRoute, Params } from '@angular/router';

@Component({
    selector: 'app-reference-detail-list-page',
    templateUrl: './reference-detail-list-page.component.html',
    styleUrls: ['./reference-detail-list-page.component.css'],
    standalone: false
})
export class ReferenceDetailListPageComponent implements OnInit {
  constraint: string|undefined;

  constructor(private route: ActivatedRoute,
              private changeDetector: ChangeDetectorRef) { }

  ngOnInit() {

    this.route.params.forEach((params: Params) => {
      this.changeDetector.markForCheck();
      this.constraint = params['constraint'];
    });
  }
}
