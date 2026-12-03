import { Component, OnChanges, Input, ChangeDetectionStrategy } from '@angular/core';

import { GeneDetails } from '../pombase-api.service';

@Component({
    selector: 'app-gene-external-references',
    templateUrl: './gene-external-references.component.html',
    styleUrls: ['./gene-external-references.component.css'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class GeneExternalReferencesComponent implements OnChanges {
  @Input() geneDetails: GeneDetails;

  constructor() { }

  ngOnChanges() {

  }
}
