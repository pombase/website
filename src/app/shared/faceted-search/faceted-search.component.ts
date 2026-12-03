import { Component, OnInit, Input, ViewChild, ElementRef, ChangeDetectorRef } from '@angular/core';

import { SolrSearchService, SolrSearchResults } from '../../solr-search.service';
import { PombaseAPIService, GeneSummaryMap } from '../../pombase-api.service';
import { getAppConfig } from '../../config';
import { Subscription, Subject } from 'rxjs';
import { debounceTime, map, distinctUntilChanged, switchMap } from 'rxjs/operators';
import { SettingsService } from '../../settings.service';

enum SearchState {
  ShowHelp = 0,
  TooShort = 1,
  Searching = 2,
  NoResults = 3,
  SomeResults = 5,
}

@Component({
    selector: 'app-faceted-search',
    templateUrl: './faceted-search.component.html',
    styleUrls: ['./faceted-search.component.css'],
    standalone: false
})
export class FacetedSearchComponent implements OnInit {
  @Input() scope: string;
  @Input() focusSearchBox: boolean;

  @ViewChild('searchBox') searchBoxElement: ElementRef;

  geneSummaries?: GeneSummaryMap;
  query = '';
  SearchState = SearchState;
  searchState: SearchState = SearchState.ShowHelp;
  results?: SolrSearchResults;
  appConfig = getAppConfig();

  displayScopeMap: { [scope: string]: string } = {
    term: 'ontology terms',
    doc: 'documentation and FAQ',
    ref: 'references',
  };

  private solrSub?: Subscription;
  private queryChanged: Subject<string> = new Subject<string>();

  constructor(pombaseApiService: PombaseAPIService,
              private settingsService: SettingsService,
              private changeDetector: ChangeDetectorRef,
              private solrSearch: SolrSearchService) {

    pombaseApiService.getGeneSummaryMapPromise()
      .then(geneSummaries => {
        this.changeDetector.markForCheck();
        this.geneSummaries = geneSummaries;
      });

    this.solrSub = this.queryChanged.pipe(
      map(query => {
        let trimmed = query.trim();
        if (trimmed.length === 0) {
          this.searchState = SearchState.ShowHelp;
        } else {
          if (trimmed.length <= 2) {
            this.searchState = SearchState.TooShort;
          }
        }
        settingsService.currentSearchText = trimmed;
        return trimmed;
      }),
      debounceTime(250),
      distinctUntilChanged(),
      switchMap(query => this.solrSearch.search(this.scope, query)))
      .subscribe((results: SolrSearchResults) => {
        this.changeDetector.markForCheck();
        if (results.status === 'Ok') {
          this.results = results;
          this.processResults(this.results);
          if (results.term_matches.length > 0 || results.ref_matches.length > 0 ||
            results.doc_matches.length > 0) {
            this.searchState = SearchState.SomeResults;
          } else {
            this.searchState = SearchState.NoResults;
          }
        } else {
          this.results = undefined;
          this.searchState = SearchState.NoResults;
        }
      },
        err => {
          this.searchState = SearchState.ShowHelp;
          console.error(err);
        });
  }

  processResults(results: SolrSearchResults): void {
    results.ref_matches.map(refMatch => {
      if (refMatch.hl.title) {
        refMatch.title = refMatch.hl.title[0];
      }
      if (refMatch.hl.citation) {
        refMatch.citation = refMatch.hl.citation[0];
      }
      if (refMatch.hl.title) {
        refMatch.title = refMatch.hl.title[0];
      }
    });
    results.term_matches.map(termMatch => {
      if (termMatch.hl.name) {
        termMatch.name = termMatch.hl.name[0];
      }
    });
  }

  queryChange(query: string): void {
    this.changeDetector.markForCheck();
    this.queryChanged.next(query);
  }

  resetSearch(): void {
    this.changeDetector.markForCheck();
    this.query = '';
    this.queryChange('');
  }

  ngOnInit() {
    this.changeDetector.markForCheck();
    this.query = this.settingsService.currentSearchText;
    this.queryChange(this.query);

    if (this.focusSearchBox) {
      setTimeout(() => { // this will make the execution after the above boolean has changed
        this.searchBoxElement.nativeElement.focus();
      }, 400);
    }
  }

  ngOnDestroy(): void {
    if (this.solrSub) {
      this.solrSub.unsubscribe();
    }
  }

}
