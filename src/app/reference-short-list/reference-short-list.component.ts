import { Component, OnInit, Input, ChangeDetectionStrategy } from '@angular/core';

import { ReferenceShort } from '../pombase-api.service';

@Component({
    selector: 'app-reference-short-list',
    templateUrl: './reference-short-list.component.html',
    styleUrls: ['./reference-short-list.component.css'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class ReferenceShortListComponent implements OnInit {
  @Input() references: Array<ReferenceShort> = [];

  constructor() { }

  ngOnInit() {
  }
}
