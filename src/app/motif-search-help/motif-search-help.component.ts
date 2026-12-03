import { Component, OnInit, Input, ChangeDetectionStrategy } from '@angular/core';

@Component({
    selector: 'app-motif-search-help',
    templateUrl: './motif-search-help.component.html',
    styleUrls: ['./motif-search-help.component.css'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class MotifSearchHelpComponent implements OnInit {
  @Input() full = true;

  constructor() { }

  ngOnInit() {
  }
}
