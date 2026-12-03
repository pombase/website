import { Component, Input, OnInit, OnChanges, ChangeDetectionStrategy } from '@angular/core';
import { InteractionAnnotation, GeneShort, GeneDetails, ReferenceShort } from '../pombase-api.service';
import { getAnnotationTableConfig, AnnotationTableConfig, AppConfig, getAppConfig, FilterConfig } from '../config';
import { Util } from '../shared/util';
import { MessageDialogComponent } from '../message-dialog/message-dialog.component';
import { FilterCombiner, InteractionFilter } from '../filtering';
import { BsModalService } from 'ngx-bootstrap/modal';
import { InteractionThroughputFilter } from '../filtering/interaction-throughput-filter';
import { InteractionTypeFilter } from '../filtering/interaction-type-filter';

interface DisplayAnnotation {
  gene: GeneShort;
  interactor: GeneShort;
  reference: ReferenceShort;
  evidence: string;
  displayLabel: string;
  interactionNote?: string;
}

@Component({
    selector: 'app-interaction-annotation-table',
    templateUrl: './interaction-annotation-table.component.html',
    styleUrls: ['./interaction-annotation-table.component.css'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class InteractionAnnotationTableComponent implements OnInit, OnChanges {
  @Input() annotationTypeName: string;
  @Input() currentGene: GeneDetails;
  @Input() hideColumns: Array<string> = [];
  @Input() annotationTable: Array<InteractionAnnotation>;

  config: AnnotationTableConfig = getAnnotationTableConfig();
  appConfig: AppConfig = getAppConfig();
  siteName = this.appConfig.site_name;

  filteredTable: Array<InteractionAnnotation>;

  annotationTypeDisplayName: string;
  hideColumn: { [key: string]: boolean } = {};

  displayTable: Array<DisplayAnnotation> = [];
  helpIconTitle = 'View documentation';

  queryLinkUrl: string;
  biogridUrl: string;
  annotationCount: any;
  filteredAnnotationCount: any;
  tableIsFiltered: boolean;
  filters?: Array<FilterConfig>;
  interactionNoteRef: any;

  currentFilter?: InteractionFilter;

  interactionSources = this.appConfig.data_sources.interactions;

  constructor(private modalService: BsModalService) { }

  ngOnInit() {
    let typeConfig = this.config.annotationTypes[this.annotationTypeName];
    this.filters = typeConfig.filters;

    if (typeConfig && typeConfig.display_name) {
      this.annotationTypeDisplayName =
        this.config.annotationTypes[this.annotationTypeName].display_name;
      this.helpIconTitle = 'Click to view documentation for ' + typeConfig.display_name;
    } else {
      this.annotationTypeDisplayName = this.annotationTypeName;
      this.helpIconTitle = 'Click to view documentation';
    }
  }

  showInteractionNote(annotation: DisplayAnnotation) {
    const config = {
      animated: false,
    };
    this.interactionNoteRef = this.modalService.show(MessageDialogComponent, config);
    this.interactionNoteRef.content.title = 'Interaction note';
    this.interactionNoteRef.content.message = annotation.interactionNote;
  }

  makeQueryUrl(): string {
    let interactionType;

    if (this.annotationTypeName === 'physical_interactions') {
      interactionType = 'physical';
    } else {
      interactionType = 'genetic';
    }

    let throughput = undefined;
    let evidenceType = undefined;

    if (this.currentFilter && this.currentFilter instanceof FilterCombiner) {
      for (const filter of this.currentFilter.getFilters()) {
        if (filter instanceof InteractionThroughputFilter) {
          throughput = filter.getThroughput();
          continue;
        }
        if (filter instanceof InteractionTypeFilter) {
          evidenceType = filter.getInteractionType();
          continue;
        }
      }
    }

    const query = {
      "constraints": {
        "interactors": {
          "gene_uniquename": this.currentGene.uniquename,
          "interaction_type": interactionType,
          "throughput": throughput,
          "evidence_type": evidenceType,
        }
      },
      "output_options": {
        "field_names":["gene_uniquename"],
        "sequence":"none"
      }};

    return `/results/from/json/${JSON.stringify(query)}`;
  }

  updateDisplayTable(): void {
    this.hideColumns.map(col => {
      this.hideColumn[col] = true;
    });

    this.hideColumn['interactionNote'] = true;

    if (this.filteredTable === null) {
      this.filteredTable = this.annotationTable;
    }


    if (this.currentGene) {
      this.queryLinkUrl = this.makeQueryUrl();

      if (this.currentGene.biogrid_interactor_id) {
        const linkResult =
          this.appConfig.getExternalGeneLink('BioGRID', this.currentGene.taxonid,
                                             this.currentGene);
        if (linkResult) {
          [, this.biogridUrl] = linkResult;
        }
      }
    }

    this.displayTable =
      this.filteredTable.map(
        (annotation) => {
          let displayAnnotation: DisplayAnnotation = {
            gene: annotation.gene,
            interactor: annotation.interactor,
            reference: annotation.reference,
            evidence: annotation.evidence,
            displayLabel: '',
            interactionNote: annotation.interaction_note,
          };

          if (annotation.interaction_note) {
            this.hideColumn['interactionNote'] = false;
          }

          let labelConfig = this.config.interactionConfig[annotation.evidence];

          if (!labelConfig) {
            return displayAnnotation;
          }

          displayAnnotation.displayLabel = labelConfig.baitLabel;

          if (this.currentGene) {
            if (this.currentGene.uniquename !== annotation.gene.uniquename) {
              // current gene is the prey
              displayAnnotation.displayLabel = labelConfig.preyLabel;
              [displayAnnotation.gene, displayAnnotation.interactor] =
                [displayAnnotation.interactor, displayAnnotation.gene];
            }
          }

          return displayAnnotation;
        });

    this.displayTable.sort((a: DisplayAnnotation, b: DisplayAnnotation) => {
      if (this.currentGene) {
        const geneComp = Util.geneCompare(a.interactor, b.interactor);
        if (geneComp === 0) {
          return a.evidence.localeCompare(b.evidence);
        }
        return geneComp;
      } else {
        let geneComp = Util.geneCompare(a.gene, b.gene);
        if (geneComp === 0) {
          geneComp = Util.geneCompare(a.interactor, b.interactor);
          if (geneComp === 0) {
            return a.evidence.localeCompare(b.evidence);
          }
        }

        return geneComp;
      }
    });
  }

  ngOnChanges() {
    this.updateCurrentFilter(undefined);
  }

  updateCurrentFilter(filter?: InteractionFilter) {
    this.currentFilter = filter;

    if (filter) {
      [this.filteredTable, this.annotationCount, this.filteredAnnotationCount] =
        filter.filter(this.annotationTable);
    } else {
      this.filteredTable = this.annotationTable;
    }

    this.tableIsFiltered = !!filter;

    this.updateDisplayTable();
  }
}
