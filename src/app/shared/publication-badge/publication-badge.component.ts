import { Component, Input, ChangeDetectionStrategy } from '@angular/core';

@Component({
    selector: 'app-publication-badge',
    templateUrl: './publication-badge.component.html',
    styleUrls: ['./publication-badge.component.css'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class PublicationBadgeComponent {
  @Input() doi: string;
}
