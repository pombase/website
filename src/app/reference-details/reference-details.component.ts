import { Component, OnInit, Input, Inject, ChangeDetectorRef, DOCUMENT } from '@angular/core';
import { ActivatedRoute, Params } from '@angular/router';
import { Meta, Title } from '@angular/platform-browser';

import { getAnnotationTableConfig, AnnotationTableConfig,
         getAppConfig, AppConfig, getJBrowseTracksByPMID, getXrfWithPrefix, DetailsPageLinkConfig,
         PanelConfig} from '../config';
import { Util } from '../shared/util';

import { ReferenceDetails, PombaseAPIService, APIError, AnnotationCurator } from '../pombase-api.service';
import { DeployConfigService } from '../deploy-config.service';
import { PageScrollService } from 'ngx-page-scroll-core';

import { MenuItem } from '../types';
@Component({
    selector: 'app-reference-details',
    templateUrl: './reference-details.component.html',
    styleUrls: ['./reference-details.component.css'],
    standalone: false
})
export class ReferenceDetailsComponent implements OnInit {
  @Input() refDetails: ReferenceDetails;

  annotationTypeNames: Array<string>;
  appConfig: AppConfig = getAppConfig();
  siteName = this.appConfig.site_name;

  menuItems: Array<MenuItem> = [];
  config: AnnotationTableConfig = getAnnotationTableConfig();
  isPubMedRef = false;
  pubMedId?: string;
  apiError?: APIError;
  cantoCuratorName?: string;
  cantoTriageStatus = 'UNKNOWN';

  multiOrgMode = getAppConfig().isMultiOrganismMode();
  graphicalAbstractImagePath?: string;
  showBigGraphicalAbstract = false;
  bigGraphicalAbstractImagePath?: string;
  videoPath?: string;
  doiUrl?: string;

  communityCuratorNames?: string;
  communityFileCuratorNames?: string;

  adminCuratorList: Array<AnnotationCurator> = [];
  communityCuratorList: Array<AnnotationCurator> = [];
  adminFileCuratorList: Array<AnnotationCurator> = [];
  communityFileCuratorList: Array<AnnotationCurator> = [];

  externalLinks?: Array<DetailsPageLinkConfig>;

  spotlightsPromise: Promise<Array<PanelConfig>>;
  spotlightPanels?: Array<PanelConfig>;

  constructor(private pombaseApiService: PombaseAPIService,
              private route: ActivatedRoute,
              private titleService: Title,
              public deployConfigService: DeployConfigService,
              private readonly meta: Meta,
              private changeDetector: ChangeDetectorRef,
              private pageScrollService: PageScrollService,
              @Inject(DOCUMENT) private document: any
             ) {
    this.spotlightsPromise = pombaseApiService.getPanelConfig('spotlight', 'full');
  }

  setPageTitle(): void {
    let title = this.appConfig.site_name + ' - Reference - ';
    if (this.refDetails) {
      title += this.refDetails.uniquename;
      if (this.refDetails.title) {
        title += ' - ' + this.refDetails.title;
      }
    } else {
      title = 'UNKNOWN';
    }
    this.titleService.setTitle(title);
    this.meta.updateTag({property: 'og:title', content: title});
    this.meta.updateTag({property: 'description', content: title});
  }

  hasCommunityCurator(): boolean {
    return this.communityCuratorList.length > 0;
  }

  hasAdminCurator(): boolean {
    return this.adminCuratorList.length > 0;
  }

  hasFileCommunityCurator(): boolean {
    return this.communityFileCuratorList.length > 0;
  }

  hasFileAdminCurator(): boolean {
    return this.adminFileCuratorList.length > 0;
  }

  setCantoFields(): void {
    this.cantoCuratorName = undefined;

    this.cantoTriageStatus = this.refDetails.canto_triage_status;

    this.communityCuratorNames = undefined;
    this.adminCuratorList = [];

    this.communityCuratorList = [];

    for (const curator of this.refDetails.annotation_curators) {
      if (curator.community_curator) {
        this.communityCuratorList.push(curator);
      } else {
        if (this.appConfig.show_names_of_staff_curators) {
          this.adminCuratorList.push(curator);
        }
      }
    }

    if (this.communityCuratorList.length == 1) {
      this.communityCuratorNames = this.communityCuratorList[0].name;
    } else {
      if (this.communityCuratorList && this.communityCuratorList.length > 1) {
        const lastName = this.communityCuratorList.pop()!.name;
        this.communityCuratorNames = this.communityCuratorList
          .map(curator => curator.name)
          .join(', ') + ' and ' + lastName;
      }
    }

    this.communityFileCuratorNames = undefined;
    this.adminFileCuratorList = [];

    this.communityFileCuratorList = [];

    for (const curator of this.refDetails.annotation_file_curators) {
      if (curator.community_curator) {
        if (this.communityFileCuratorList.filter(existingCurator => {
            return existingCurator.name === curator.name;
          }).length == 0) {
           this.communityFileCuratorList.push(curator);
          }
      } else {
        if (this.appConfig.show_names_of_staff_file_curators) {
          this.adminFileCuratorList.push(curator);
        }
      }
    }

    if (this.communityFileCuratorList.length == 1) {
      this.communityFileCuratorNames = this.communityFileCuratorList[0].name;
    } else {
      if (this.communityFileCuratorList.length > 1) {
        const lastName = this.communityFileCuratorList.pop()?.name;
        this.communityFileCuratorNames = this.communityFileCuratorList
          .map(curator => curator.name)
          .join(', ') + ' and ' + lastName;
      }
    }
  }

  hasGenes(): boolean {
    return this.refDetails.gene_count > 0;
  }

  geneCount(): number {
    return this.refDetails.gene_count;
  }

  hasApprovedSession(): boolean {
    return !!this.refDetails.canto_approved_date;
  }

  setVisibleSections(): void {
    let visibleSectionNames = [];

    this.menuItems = [];

    for (let annotationTypeName of this.annotationTypeNames) {
      if (this.refDetails.cv_annotations[annotationTypeName] &&
          this.refDetails.cv_annotations[annotationTypeName].length > 0) {
        visibleSectionNames.push(annotationTypeName);
      }


      if (annotationTypeName === 'physical_interactions') {
        if (this.refDetails.physical_interactions &&
            this.refDetails.physical_interactions.length > 0) {
          visibleSectionNames.push(annotationTypeName);
        }
      }

      if (annotationTypeName === 'genetic_interactions') {
        if (this.refDetails.genetic_interactions &&
            this.refDetails.genetic_interactions.length > 0) {
          visibleSectionNames.push(annotationTypeName);
        }
      }

      if (annotationTypeName === 'orthologs') {
        if (this.refDetails.ortholog_annotations &&
            this.refDetails.ortholog_annotations.length > 0) {
          visibleSectionNames.push(annotationTypeName);
        }
      }

      if (annotationTypeName === 'paralogs') {
        if (this.refDetails.paralog_annotations &&
            this.refDetails.paralog_annotations.length > 0) {
          visibleSectionNames.push(annotationTypeName);
        }
      }
    }

    visibleSectionNames.map(typeName => {
        let typeConfig = this.config.getAnnotationType(typeName);

        this.menuItems.push({
          id: typeName,
          displayName: typeConfig.display_name || Util.capitalize(typeName),
        });
      });

    if (getJBrowseTracksByPMID(this.refDetails.uniquename).length > 0) {
      this.menuItems.push( {
              id: 'jbrowse_tracks',
              displayName: 'JBrowse tracks',
            });
    }
  }

  isPublication(): boolean {
    return this.refDetails.uniquename.startsWith('PMID:') ||
      this.refDetails.uniquename.toLocaleLowerCase().startsWith('doi:');
  }

  isCuratable(): boolean {
    return !!this.cantoTriageStatus && (this.cantoTriageStatus === 'Curatable' ||
      this.hasPossibleBrowserTracks());
  }

  hasPossibleBrowserTracks(): boolean {
    return this.appConfig.canto_data_config.browser_track_triage_types.includes(this.cantoTriageStatus);
  }

  hasBrowserTracks(): boolean {
    return getJBrowseTracksByPMID(this.refDetails.uniquename).length > 0;
  }

  hasAnnotations(): boolean {
    if (Object.keys(this.refDetails.cv_annotations).length > 0 ||
        this.refDetails.genetic_interactions.length > 0 ||
        this.refDetails.physical_interactions.length > 0 ||
        this.refDetails.paralog_annotations.length > 0 ||
        this.refDetails.ortholog_annotations.length > 0) {
      return true;
    } else {
      return false;
    }
  }

  hasCantoSession(): boolean {
    return !!this.refDetails.canto_session_key;
  }

  isAdminSession(): boolean {
    return this.hasCantoSession() && this.refDetails.canto_curator_role.toLowerCase() !== 'community' &&
      !this.hasFileCommunityCurator();
  }

  displayBigGraphicalAbstract(): void {
    this.showBigGraphicalAbstract = true;
    this.pageScrollService.scroll({
      document: this.document,
      scrollTarget: '.abstract',
    });
  }

  setGraphicalAbstract(spotlightPanels: Array<PanelConfig>): void {
    this.graphicalAbstractImagePath = undefined;
    this.showBigGraphicalAbstract = false;
    this.videoPath = undefined;
    let selectedPath = null;
    for (const panelConf of spotlightPanels) {
      if (panelConf.head_image &&
          panelConf.reference_id && panelConf.reference_id === this.refDetails.uniquename) {
        selectedPath = Util.randElement(panelConf.head_image);
        if (selectedPath.endsWith('.mp4')) {
          this.videoPath = selectedPath;
        } else {
          this.graphicalAbstractImagePath = 'assets/' + selectedPath;
        }
        break;
      }
    }

    this.bigGraphicalAbstractImagePath = undefined;

    const pmid = this.refDetails.uniquename;
    const fileMap = this.appConfig.graphicalAbstractFileNames;

    if (selectedPath) {
      // configured as a Spotlight
      if (fileMap[pmid]) {
        this.bigGraphicalAbstractImagePath = 'assets/graphical_abstract/' + fileMap[pmid];
      } else {
        const match = /^spotlight\/(.*)\.png$/.exec(selectedPath);
        if (match) {
          const imageBaseName = match[1];
          if (fileMap[imageBaseName + '.png']) {
            this.bigGraphicalAbstractImagePath = 'assets/graphical_abstract/' + imageBaseName + '.png';
          } else {
            if (fileMap[imageBaseName + '.jpg']) {
              this.bigGraphicalAbstractImagePath = 'assets/graphical_abstract/' + imageBaseName + '.jpg';
            }
          }
        }
      }
    } else {
      // no Spotlight, just a graphical abstract
      if (fileMap[pmid]) {
        this.graphicalAbstractImagePath = 'assets/graphical_abstract/' + fileMap[pmid];
        this.bigGraphicalAbstractImagePath = 'assets/graphical_abstract/' + fileMap[pmid];
      }
    }
  }

  ngOnInit() {

    this.route.params.forEach((params: Params) => {
      if (params['uniquename'] !== undefined) {
        this.changeDetector.markForCheck();
        let uniquename = params['uniquename'];
        this.pombaseApiService.getReference(uniquename)
          .then(refDetails => {
            this.changeDetector.markForCheck();
            this.apiError = undefined;
            this.refDetails = refDetails;
            this.externalLinks = this.appConfig.refPageExtraLinks[this.refDetails.uniquename];
            this.annotationTypeNames = [];
            for (const orderConf of this.config.annotationTypeOrder) {
              if (orderConf.sub_types) {
                orderConf.sub_types.map(subTypeName =>
                  this.annotationTypeNames.push(subTypeName));
              } else {
                this.annotationTypeNames.push(orderConf.name);
              }
            }

            let re = /(PMID):(\d+)/i;
            let matches = refDetails.uniquename.match(re);
            if (matches) {
              this.isPubMedRef = true;
              this.pubMedId = matches[2];
            } else {
              this.isPubMedRef = false;
              this.pubMedId = undefined;
            }
            this.setPageTitle();
            this.setCantoFields();
            this.setVisibleSections();

            this.spotlightsPromise.then(conf => {
              this.spotlightPanels = conf;
              this.setGraphicalAbstract(conf);
            })

            if (refDetails.doi) {
              this.doiUrl = getXrfWithPrefix('DOI', refDetails.doi)?.url;
            } else {
              this.doiUrl = undefined;
            }
          })
          .catch(error => {
            this.apiError = error;
          });
      };
    });
  }
}
