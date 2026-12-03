import {
  Component, OnInit, Input, Output, OnChanges,
  EventEmitter, ChangeDetectorRef
} from '@angular/core';

import { TermAnnotation, AnnotationTable } from '../pombase-api.service';
import { FilterConfig } from '../config';
import { AnnotationFilter, FilterCombiner } from '../filtering';
import { TableViewState } from '../pombase-types';

@Component({
    selector: 'app-annotation-table-filters',
    templateUrl: './annotation-table-filters.component.html',
    styleUrls: ['./annotation-table-filters.component.css'],
    standalone: false
})
export class AnnotationTableFiltersComponent implements OnInit, OnChanges {
  @Input() annotationTable: Array<TermAnnotation>;
  @Input() filterConfig: Array<FilterConfig>;
  @Input() currentViewState: TableViewState;
  @Input() scope: string; // "gene", "term", "reference" ...
  @Output() filterChange = new EventEmitter<FilterCombiner<AnnotationTable>>();

  currentFilters: { [key: string]: AnnotationFilter } = {};
  scopeFilterConfig: Array<FilterConfig> = [];

  filterChanged(filterType: string, event: AnnotationFilter) {
    this.changeDetector.markForCheck();
    if (event) {
      this.currentFilters[filterType] = event;
    } else {
      delete this.currentFilters[filterType];
    }

    let eventsToEmit = [];

    for (let filterType of Object.keys(this.currentFilters)) {
      eventsToEmit.push(this.currentFilters[filterType]);
    }

    if (eventsToEmit.length === 0) {
      this.filterChange.emit(undefined);
    } else {
      this.filterChange.emit(new FilterCombiner<AnnotationTable>(eventsToEmit));
    }
  }

  constructor(private changeDetector: ChangeDetectorRef) { }

  ngOnInit() {
    this.changeDetector.markForCheck();
  }

  ngOnChanges() {
    this.changeDetector.markForCheck();
    this.scopeFilterConfig =
      this.filterConfig.filter(conf => {
        return conf.scope.indexOf(this.scope) !== -1 &&
          (this.currentViewState === TableViewState.Details ||
           !conf.detailed_view_only);
      });
  }
}
