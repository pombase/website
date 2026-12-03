import { Component, OnInit, Input, ChangeDetectionStrategy } from '@angular/core';
import { GeneShort } from '../pombase-api.service';

@Component({
    selector: 'app-gene-neighbourhood',
    templateUrl: './gene-neighbourhood.component.html',
    styleUrls: ['./gene-neighbourhood.component.css'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class GeneNeighbourhoodComponent implements OnInit {
  @Input() focusGeneUniquename: string;
  @Input() focusGeneName: string;
  @Input() neighbourhood: Array<GeneShort>;

  constructor() { }

  ngOnInit() {
  }
}
