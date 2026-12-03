import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';

@Component({
    selector: 'app-recent-news',
    templateUrl: './recent-news.component.html',
    styleUrls: ['./recent-news.component.css'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class RecentNewsComponent implements OnInit {

  constructor() { }

  ngOnInit() {
  }

}
