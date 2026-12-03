import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { Router } from '@angular/router';

@Component({
    selector: 'app-router-not-found-handler',
    templateUrl: './router-not-found-handler.component.html',
    styleUrls: ['./router-not-found-handler.component.css'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class RouterNotFoundHandlerComponent implements OnInit {
  path = '';

  constructor(private router: Router) { }

  ngOnInit() {
    this.path = this.router.url;
  }
}
