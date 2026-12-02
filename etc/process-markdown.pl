#!/usr/bin/env perl

# generate component HTML from Markdown file and config

# run as:
#  etc/process-markdown.pl \
#     --web-config config.json \
#     --spotlight-config spotlights.json \
#     --explore-config explore.json \
#     --data-files-dir data_files/ \
#     --doc-config src/app/config/doc-config.json \
#     --json-docs src/app/config/docs.json \
#     --markdown-docs src/docs/ \
#     --recent-news-component src/app/recent-news/recent-news.component.html \
#     --docs-component src/app/docs/docs.component.html \
#     --pb-ref-file pombe-embl/supporting_files/PB_references.txt \
#     --rss-file-name src/assets/rss.xml

use strict;
use warnings;
use Carp;
use Getopt::Long qw(GetOptions);
use File::Temp qw(tempfile);
use Text::CSV;
use XML::RSS;

use open ':encoding(utf8)';
binmode(STDERR, ':utf8');

my $web_config_file_name = '';
my $data_file_dirs = '';
my $doc_config_file_name = '';
my $json_docs_file_name = '';
my $markdown_docs = '';
my $recent_news_component = '';
my $docs_component = '';
my $pb_ref_file_name = '';
my $rss_file_name = '';
my $zenodo_conf_file_name = '';

GetOptions(
  'web-config=s' => \$web_config_file_name,
  'data-files-dir=s' => \$data_file_dirs,
  'doc-config=s' => \$doc_config_file_name,
  'json-docs=s' => \$json_docs_file_name,
  'markdown-docs=s' => \$markdown_docs,
  'recent-news-component=s' => \$recent_news_component,
  'docs-component=s' => \$docs_component,
  'pb-ref-file=s' => \$pb_ref_file_name,
  'rss-file=s' => \$rss_file_name,
  'zenodo-conf:s' => \$zenodo_conf_file_name);

if (!$web_config_file_name || !$data_file_dirs || !$doc_config_file_name ||
    !$markdown_docs || !$recent_news_component ||
    !$docs_component || !$pb_ref_file_name) {
  die "missing arg";
}

use JSON -support_by_pp;

open my $config_fh, '<', $web_config_file_name
  or die "can't open $web_config_file_name";
my $config_contents;
{
  binmode($config_fh, 'encoding(UTF-8)');
  local $/ = undef;
  $config_contents = <$config_fh>;
}
close $config_fh;

my $config = from_json $config_contents;

my $zenodo_doi_map = {};

if ($zenodo_conf_file_name) {
  open my $zenodo_conf_fh, '<', $zenodo_conf_file_name
    or die "can't open $zenodo_conf_file_name";
  my $zenodo_conf_contents;
  {
    binmode($zenodo_conf_fh, 'encoding(UTF-8)');
    local $/ = undef;
    $zenodo_conf_contents = <$zenodo_conf_fh>;
  }

  my $zenodo_conf = from_json $zenodo_conf_contents;
  $zenodo_doi_map = $zenodo_conf->{zenodo_doi_map};
}

my $site_name = $config->{site_name};
my $database_name = $config->{database_name};
my $base_url = $config->{base_url};
my $logo_file_name = $config->{logo_file_name};

my $rss = new XML::RSS (version => '1.0');

 $rss->channel(title => "$site_name News",
               link  => $base_url,
   dc => {
     subject    => "$site_name",
   },
   syn => {
     updatePeriod     => "daily",
     updateFrequency  => "1",
     updateBase       => "1901-01-01T00:00+00:00",
   },
 );

$rss->image(title => "$site_name",
            url   => "$base_url/assets/$logo_file_name",
            link  => "$base_url",
           );

my $load_organism_taxonid = $config->{load_organism_taxonid};
my $load_organism = undef;

for my $organism_config (@{$config->{organisms}}) {
  if ($organism_config->{taxonid} == $load_organism_taxonid) {
    $load_organism = $organism_config;
    last;
  }
}

if (!defined $load_organism) {
  die "can't find organism configuration for taxon ID $load_organism_taxonid " .
    "in $$web_config_file_name";
}

my @pb_refs = ();

open my $pb_ref_fh, '<', $pb_ref_file_name
  or die "can't open $pb_ref_file_name: $!\n";

my %current_pb_ref = ();

while (defined (my $line = <$pb_ref_fh>)) {
  next if $line =~ /^!/;

  if ($line =~ /(\w+)\s*:\s*(.*)/) {
    my $key = $1;
    my $value = $2;

    $current_pb_ref{$key} = $value;
  } else {
    if (keys %current_pb_ref > 0) {
      push @pb_refs, {%current_pb_ref};
      %current_pb_ref = ();
    }
  }
}

push @pb_refs, {%current_pb_ref};

close $pb_ref_fh;

my %var_substitutions = (
  database_name => $database_name,
  site_name => $site_name,
  lc_database_name => lc $database_name,
  genus => $load_organism->{genus},
  species => $load_organism->{species},
  genus_and_species => $load_organism->{genus} . ' ' . $load_organism->{species},
  species_abbrev => $load_organism->{common_name},
  ncbi_taxon_id => $load_organism->{taxonid},
  base_url => $config->{base_url},
  helpdesk_address => $config->{helpdesk_address},
);


our $date_re = qr|\d+-\d+-\d+|;


open my $recent_news_fh, '>', "$recent_news_component.tmp"
  or die "can't open $recent_news_component.tmp for writing\n";

binmode($recent_news_fh, ":utf8");

open my $docs_component_fh, '>', "$docs_component.tmp"
  or die "can't open $docs_component.tmp for writing\n";

binmode($docs_component_fh, ":utf8");

warn "writing to docs component: $docs_component\n";

my %section_titles = ();
my %sections = ();

my @all_news_items = all_news_items();

for my $news_item (@all_news_items) {
  $rss->add_item(
    title => $news_item->{title},
    link => "$base_url/news#" . $news_item->{id},
    dc => {
      date => $news_item->{date},
    },
  );
}

$rss->save("$rss_file_name.tmp");

opendir my $dir, $markdown_docs
  or die "can't open directory $markdown_docs\n";

for my $path (readdir $dir) {
  if ($path =~ /\w+/ && -d "$markdown_docs/$path") {
    # remove ".PomBase" from "news.PomBase/" etc.
    my $no_db_path = $path;
    if ($path =~ /\.(\w+)/) {
      if ($1 eq $site_name) {
        $no_db_path = $path =~ s/\.\w+//r;
      } else {
        # skip if this item is for a different DB
        next;
      }
    }

    opendir my $path_dir, "$markdown_docs/$path";
    for my $file_name (readdir $path_dir) {
      if ($file_name =~ m|^(.*?)(?:\.(\w+))?\.md$|) {
        my $name = $1;
        # remove ".PomBase" from MD file name
        my $no_db_name = $name;
        if (defined $2) {
          if ($2 ne $site_name) {
            # skip if this item is for a different DB
            next;
          }
        }

        $sections{$no_db_path}->{$no_db_name} = "$path/$file_name";
      }
    }
    close $path_dir;
  }
}

closedir $dir;

for my $path (keys %sections) {
  my $data = $sections{$path};

  next if $path eq 'news' or $path eq 'faq';  # menu and index are generated

  if (!$data->{index}) {
    die "no index for section: $path\n";
  } else {
    if (!$data->{menu}) {
      die "no menu for section: $path\n";
    }
  }
}

my %faq_questions = ();
my %faq_category_names = ();

my $data = $sections{faq};

my %faq_data = ();

sub make_id_from_heading {
  my $heading = shift;

  if (!$heading) {
    croak "no heading";
  }

  $heading =~ s/^#+\s*//;

  (my $id = lc $heading) =~ s/[^A-Za-z\._\d]+/-/g;

  $id =~ s/-(with|the|at|from|to|the|of|that|is|for|an|a|in)-/-/g for 1..5;
  $id =~ s/^(are|is)-//;

  $id =~ s/-+$//;
  $id =~ s/^-+//;

  if ($id =~ /^\d/) {
    # IDs can't start with a digit
    $id = "id-$id";
  }

  return $id;
}

my @json_solr_contents = ();

sub add_to_json {
  my ($path, $heading, $content) = @_;

  if ($path =~ m|^faq/|) {
    $heading = "FAQ: $heading";
  } else {
    if ($path =~ m|^news/|) {
      $heading = "News: $heading";
    } else {
      $heading = "Documentation: $heading";
    }
  }

  $content =~ s/<!--.*?-->//;

  push @json_solr_contents, {
    id => $path,
    heading => $heading,
    content => $content,
  };
}


sub table_to_html
{
  my $column_names_ref = shift;
  my @column_names = @$column_names_ref;
  my $rows_ref = shift;
  my @rows = @$rows_ref;

  my @res = ();

  my $gene_column = undef;
  my $ref_column = undef;

  for (my $i = 0; $i < @column_names; $i++) {
    my $lc_col_name = lc $column_names[$i];
    if ($lc_col_name eq 'gene' || $lc_col_name =~ /^systematic.id$/) {
      $gene_column = $i;
    } else {
      if ($lc_col_name eq 'reference') {
        $ref_column = $i;
      }
    }
  }

  my $make_column_label = sub {
    my $label = ucfirst $_;

    $label =~ s/_/ /g;

    $label =~ s/\bid\b/ID/g;

    $label;
  };

  push @res, '<table class="docs-table"><thead><tr>';

  push @res, (join '', map { '<th>' . $make_column_label->($_) . '</th>' } @column_names);
  push @res, '</thead>';

  for my $row (@rows) {
    my $line = '<tr>';

    for (my $i = 0; $i < @column_names; $i++) {
      my $col_entry = $row->[$i];

      if (defined $col_entry) {
        $line .= '<td>';
        if (defined $gene_column && $i == $gene_column) {
          $line .= "<a routerLink='/gene/$col_entry'>$col_entry</a>";
        } else {
          if (defined $ref_column && $i == $ref_column) {
            $col_entry =~ s/,/,<wbr>/g;
            $col_entry =~ s|PMID:(\d+)|<a href='http://www.ncbi.nlm.nih.gov/pubmed?term=$1'>PMID:$1</a>|g;
            $line .= $col_entry;
          } else {
            if ($col_entry =~ /^\s*(\d\d\d\d-\d\d-\d\d)\s*$/) {
              $line .= qq|<span class="docs-content-date">$1</span>|;
            } else {
              if (length $col_entry > 20) {
                $col_entry =~ s/(,|\.\.)/$1<wbr>/g;
              }

              if ($col_entry =~ m|^gomodel:(\S+)\s+(\S.*)|) {
                $col_entry = qq|<a routerLink="/gocam/pombase-view/docs/$1" title="Click to view model $1">$2</a>|;
              } else {
                $col_entry =~ s|\b(GO:\d\d\d\d+)\b|<a routerLink='/term/$1' title='Click to view term'>$1</a>|g;
              }

              $line .= $col_entry;
            }
          }
        }
        $line .= '</td>';
      }
    }

    $line .= '</tr>';

    push @res, $line;
  }

  push @res, '</table>';

  return @res;
}

sub pb_refs_as_html
{
  my @pb_refs = @_;

  my @res = ();

  for my $pb_ref (@pb_refs) {
    push @res, "<h4>" . $pb_ref->{pb_ref_id} . "</h4>";
    push @res, "<h5><i>" . $pb_ref->{title} . "</i></h5>";
    push @res, "<h6>" . $pb_ref->{authors} . ' (' . $pb_ref->{year} . ")</h6>";
    push @res, "<p>" . $pb_ref->{abstract} . "</p>";
  }

  return @res;
}

sub read_table
{
  my $file_name = shift;

  my @data_file_dirs = split /,/, $data_file_dirs;

  for my $data_files_dir (@data_file_dirs) {

    my $full_file_name = "$data_files_dir/$file_name";

    if (! -f $full_file_name) {
      next;
    }

  open my $fh, '<', $full_file_name or die "can't open $full_file_name";

  my $sep = undef;

  if ($file_name =~ /\.csv$/) {
    $sep = ',';
  } else {
    if ($file_name =~ /\.tsv$/) {
      $sep = "\t";
    } else {
      die "unknown file type for $file_name";
    }
  }

  my $csv = Text::CSV->new({ sep_char => $sep, allow_loose_quotes => 1, binary => 1 });

  $csv->header ($fh, { sep_set => [ $sep ], });

  my @rows = ();

  while (my $row = $csv->getline($fh)) {
    push @rows, $row;
  }

  if (!$csv->eof()) {
    my ($cde, $str) = $csv->error_diag ();

    die "failed to parse $file_name line $.: $str\n";
  }

  return ([$csv->column_names()], \@rows);

  }
}


sub lines_from_file
{
  my $file_name = shift;
  my $add_header_ids = shift // 0;

  my @lines = ();

  open my $fh, '<', $file_name or die "can't open $file_name";

  my $in_raw_html_block = 0;

  my $current_db_block = undef;
  my $current_db_block_start_line = undef;

  while (defined (my $line = <$fh>)) {
    $line =~ s/\$\{(\w+)\}/substitute_vars($1, \$line)/ge;

    if ($. == 1 && $line =~ /^#/) {
      chomp $line;
      (my $sect_id = $line) =~ s/^#+\s*(.*?)\??$/make_id_from_heading($1)/e;

      if ($add_header_ids) {
        $line .= " {#$sect_id}\n";
      }
    }

    if ($line =~ /^%%/) {
      chomp $line;
      $line =~ s/\s+$//;
      if ($line =~ /^\%\%\s*(if|end) db=\s*(.*?)$/) {
        if ($1 eq 'if') {
          $current_db_block = $2;
          $current_db_block_start_line = $.;
        } else {
          if (defined $current_db_block) {
            if ($current_db_block eq $2) {
              $current_db_block = undef;
              $current_db_block_start_line = undef;
            } else {
              die qq|"$line" at $file_name line $.\n| .
                qq|does not match directive "%%if db=$current_db_block" | .
                "at line $current_db_block_start_line\n";
            }
          } else {
            die qq|"$line" does not match a start directive at | .
              "$file_name line $.\n";
          }
        }
        next;
      } else {
        if (defined $current_db_block && $current_db_block ne $site_name) {
          next;
        }

        if ($line =~ /^\%\%table file=(\S+)/) {
          my ($column_names, $rows) = read_table($1);

          my @html_lines = table_to_html($column_names, $rows);

          for my $line (@html_lines) {
            push @lines, "$line\n";
          }

          next;
        } else {
          if ($line =~ /^\%\%pb_ref_table\s*$/) {
            my @html_lines = pb_refs_as_html(@pb_refs);

            for my $line (@html_lines) {
              push @lines, "$line\n";
            }

            next;
          } else {
            if ($line =~ /^\%\%zenodo_refs_table\s*$/) {
              push @lines, "<table class='docs-table'><thead><tr>\n";
              push @lines, "<th>Release</th><th>Zenodo archive / DOI</th>\n";
              push @lines, "</thead>\n";
              for my $release_id (sort keys %$zenodo_doi_map) {
                my $release_year = $release_id =~ s/pombase-(\d\d\d\d)-\d\d-\d\d/$1/r;
                my $release_url = "$base_url/monthly_releases/$release_year/$release_id";
                my $zenodo_url = $zenodo_doi_map->{$release_id};
                my $doi = $zenodo_url =~ s|https://doi.org/(.*)|$1|r;
                push @lines, "<tr><td><a href='$release_url'>$release_id</a></td><td><a href='$zenodo_url'>$doi</a></td></tr>\n";
              }
              push @lines, "</table>\n";
              next;
            } else {
              die "mangled directive: $line\n";
            }
          }
        }
      }
    }

    if (defined $current_db_block && $current_db_block ne $site_name) {
      next;
    }

    if ($line eq "\`\`\`{=html}\n") {
      $in_raw_html_block = 1;
    } else {
      if ($in_raw_html_block && $line eq "```\n") {
        $in_raw_html_block = 0;
      }
    }
    process_line(\$line, $in_raw_html_block);

    push @lines, $line;
  }

  close $fh;

  return @lines;
}

while (my ($id, $file_name) = each %{$sections{faq}}) {
  if ($id eq 'index') {
    next;
  }

  my $heading = undef;
  my $id = undef;

  my @categories = ();
  my $contents = "";

  my @lines = lines_from_file("$markdown_docs/$file_name", 1);

  map {
    my $line = $_;
    $contents .= $line;
    if (!$heading && $line =~ /^#\s*(.*?)\s*\{#(.*)\}\s*$/) {
      $heading = $1;
      $id = $2;
    } else {
      if ($line =~ /<!-- pombase_categories:\s*(.*?)\s*-->/) {
        push @categories, map {
          s/^\s+//;
          s/\s+$//;
          $_;
        } split /,/, $1;
      }
    }
  } @lines;

  if (!$heading) {
    croak "no heading in $file_name";
  }

  for my $category_name (@categories) {
    my $category_id = make_id_from_heading($category_name);
    $faq_category_names{$category_id} = $category_name;
    push @{$faq_data{$category_id}}, { id => $id, heading => $heading };
  }

  $contents =~ s/^#/###/gm;

  $faq_questions{$id} = { heading => $heading,
                          contents => $contents,
                          categories => \@categories };

  my $path = "faq/$id";

  add_to_json($path, $heading, $contents);
}

while (my ($category_name, $questions) = each %faq_data) {
  @{$faq_data{$category_name}} =
    sort {
      $a->{heading} cmp $b->{heading};
    } @{$faq_data{$category_name}};
}

$faq_data{index} = 'faq/index.md';

$sections{faq} = \%faq_data;

print $docs_component_fh qq|<div class="docs">\n<app-social-contact></app-social-contact>\n|;

print $docs_component_fh qq|
<div class="docs-404" *ngIf="pageName == '404'">
  <div>
    <app-not-found [path]="router.url"></app-not-found>
  </div>
</div>
|;

for my $path (sort keys %sections) {
  process_path($path);
}

print $docs_component_fh "</div>\n";

close $recent_news_fh;
close $docs_component_fh;

open my $doc_config_fh, '>', "$doc_config_file_name.tmp"
  or die "can't open $doc_config_file_name.tmp: $!\n";

binmode($doc_config_fh, ":utf8");

warn "writing to config JSON file: $doc_config_file_name\n";
print $doc_config_fh to_json({ pages => \%section_titles }, { canonical => 1, pretty => 1 } );

close $doc_config_fh;

sub get_all_faq_parts {
  my $faq_questions = shift;

  my $ret = "";

  my @ids = sort keys %$faq_questions;

  for my $id (@ids) {
    my $details = $faq_questions->{$id};
    my $heading = $details->{heading};
    my $contents = $details->{contents};
    my @categories = @{$details->{categories}};

    map {
      $section_titles{'faq/' . make_id_from_heading($_)} ="Category: $_";
    } @categories;

    my $path = "faq/$id";

    $section_titles{$path} = $heading;

    my $categories_condition =
      join " || ", map {
        "pageName == '" . make_id_from_heading($_) . "'";
      } (@categories, $id);

    $categories_condition .= q( || pageName == 'all-faqs' || section == 'faq' && pageName == 'index');

    (my $fixed_heading = $heading) =~ s/[\'\*]//g;
    $fixed_heading =~ s/"/&quot;/g;

    $ret .= qq|<div (click)="faq_navigate(\$event, '/faq/$id', '$fixed_heading')" *ngIf="$categories_condition">\n|;
    $ret .= markdown($contents, $path, 'html') . "\n";
    $ret .= "</div>\n";
  }

  return $ret;
}

sub make_news_thumbnail
{
  my $item = shift;

  return qq|<img loading="lazy" class="newsfeed-thumbnail" src="/assets/newsfeed/$item->{thumbnail}"/>|;
}

sub process_path {
  my $path = shift;

  my $data = $sections{$path};

  print $docs_component_fh qq|<div *ngIf="section == '$path'">\n|;

  my $menu_title = (ucfirst $path) =~ s/-/ /gr;
  $menu_title = 'FAQ' if $menu_title =~ /faq/i;
  my $title_route = '';
  if ($menu_title !~ /download/i) {
     $title_route = qq|titleRoute="/$path"|;
  }
  print $docs_component_fh qq|<app-page-contents-menu title="$menu_title" $title_route>\n|;

  my $menu_content = contents_for_template("$path/menu", $data->{menu});

  print $docs_component_fh "\n$menu_content\n";
  print $docs_component_fh "</app-page-contents-menu>\n";

  print $docs_component_fh qq|  <div class="docs-content">\n|;

  for my $page_name (sort keys %$data) {
    next if $page_name eq "menu";
    (my $no_date_page_name = $page_name) =~ s/^$date_re-(.*)/$1/;
    print $docs_component_fh qq|  <div *ngIf="pageName == '$no_date_page_name'">\n|;
    if (ref $data->{$page_name}) {
      my $category_id = $page_name;
      # faq:
      my $category_name = $faq_category_names{$category_id};
      print $docs_component_fh markdown("## $category_name", "$path/$page_name", 'html'), "\n";
    } else {
      my $contents = contents_for_template("$path/$page_name", $data->{$page_name});

      if ($contents =~ /^#+\s*(.*?)\s*(:?\{#(.*)\}\s*)?$/m) {
        my $page_title = $1;
        $page_title =~ s/\*//g;
        $section_titles{"$path/$page_name"} = $page_title;
        if ($page_name eq 'index') {
          $section_titles{$path} = $page_title;
        }

        add_to_json("$path/$page_name", $page_title, $contents);
      } else {
        die "can't find header in: $path/$page_name\n";;
      }

      print $docs_component_fh markdown($contents, "$path/$page_name", 'html' ), "\n";
    }
    print $docs_component_fh qq|  </div>\n|;
  }

  if ($path eq 'faq') {
    print $docs_component_fh get_all_faq_parts(\%faq_questions);
  }

  print $docs_component_fh qq|  </div>\n|;
  print $docs_component_fh qq|</div>\n|;

  if ($path eq 'news') {
    my @news_summary = ();
    if (@all_news_items > 0) {
      @news_summary = grep {
        $_->{flags} && $_->{flags}->{frontpage};
      } @all_news_items;
    } else {
      warn "warning: no news";
      @news_summary = ();
    }

    print $recent_news_fh qq|<div class="recent-news">\n|;
    for my $item (@news_summary) {
      print $recent_news_fh qq|<div class="news-item">\n|;
      if ($item->{thumbnail}) {
        print $recent_news_fh make_news_thumbnail($item) . "\n";
      }
      my $md = '';
      $md .= '#### **' . $item->{title} . "**\n\n";
      $md .= '*' . $item->{date} . "*\n";
      my $contents = $item->{contents};
      my @bits = split /<!--\s*end-of-summary\s*-->/i, $contents;
      if (@bits > 1) {
        $contents = $bits[0] . "\n<a routerLink='/news' fragment='" . $item->{id}. "'>View full post ...</a>";
      }
      $md .= "$contents\n";
      print $recent_news_fh markdown($md, "news:" . $item->{title}, 'html'), "\n";
      print $recent_news_fh qq|</div>\n|;
    }
    print $recent_news_fh qq|
<div id="archive-link"><a routerLink="/news/">News archive ...</a></div>\n</div>\n
|;
  }
}

sub markdown {
  my $md = shift;
  my $id_for_debugging = shift;
  my $output_type = shift // 'html';

  local $/ = undef;

  my ($temp_fh, $temp_filename) = tempfile('/tmp/process-markdown-XXXXXXXXXX');

  binmode($temp_fh, 'encoding(UTF-8)');

  print $temp_fh $md;

  close $temp_fh;

  my $pandoc_command =
    "pandoc --columns 1000 -f markdown-markdown_in_html_blocks-implicit_figures+link_attributes+auto_identifiers+implicit_header_references+header_attributes " .
    "-t $output_type $temp_filename";

  open my $pandoc_pipe, "$pandoc_command 2> $temp_filename.err|"
    or die "Couldn't open a pipe from pandoc: $!";

  my $html = <$pandoc_pipe>;

  close $pandoc_pipe;

  open my $err_fh, '<', "$temp_filename.err" or
    die "can't open error output from pandoc: $!\n";

  my $errors = <$err_fh>;

  warn "warning when processing ", ($id_for_debugging ? "$id_for_debugging " : ''),
    "with pandoc:\n", $errors if $errors;

  close $err_fh;

  unlink "$temp_filename";
  unlink "$temp_filename.err";

  return $html;
}


sub angular_link {
  my $title = shift;
  my $path = shift;

  # hack to undo escaping of "@" in HTML
  $path =~ s/\{\{&quot;\@&quot;\}\}/@/g;

  $path =~ s/\.md$//;

  if ($path =~ /\.(?:png|jpg|gif|pdf|svg)($|\s)/ ||
    $path =~ /^mailto:/) {
    return "[$title]($path)";
  }

  if ($path =~ /^(https?|ftp):/) {
    return qq|<a href="$path">$title</a>|;
  } else {
    $path =~ s|^/+||;
    return qq|<a routerLink="/$path">$title</a>|;
  }
}

sub substitute_vars {
  my $var_name = shift;
  my $line_ref = shift;

  if (exists $var_substitutions{$var_name}) {
    return $var_substitutions{$var_name};
  } else {
    die qq|unknown variable "$var_name" in line: |, $$line_ref, "\n";
  }
}

sub process_line {
  my $line_ref = shift;
  my $quote_angular_elements = !shift;

  $$line_ref =~ s/\@/{{&quot;\@&quot;}}/g;

  $$line_ref =~ s/\$\{(\w+)\}/substitute_vars($1, $line_ref)/ge;

  $$line_ref =~ s/\[([^\]]+)\]\(([^\)]+)\)/angular_link($1, $2)/ge;

  if ($$line_ref !~ /<!--.*-->/) {
    if ($quote_angular_elements) {
      $$line_ref =~ s|(<app-[^>]+>)|`$1`{=html}|g;
    }
  }
}

sub all_news_items {
  my @items = ();
  my $news_dir_name = "$markdown_docs/news.$site_name";
  opendir my $dh, $news_dir_name
    or die "can't open directory $news_dir_name for reading: $!";
 ITEM:
  while (my $dir_file_name = readdir($dh)) {
    if ($dir_file_name =~ /^(($date_re)-.*)\.md$/) {
      my $news_date = $2;
      my $page_name = $1;
      my $title = undef;
      my $id = undef;
      my $contents = '';
      my %flags = ();
      my $thumbnail = undef;

      my @lines_from_file = lines_from_file("$news_dir_name/$dir_file_name", 0);

      for my $line (@lines_from_file) {
        if (!defined $title && $line =~ /^#+\s*(.*?)\s*$/) {
          $title = $1;
          $id = make_id_from_heading($title);
        } else {
          if ($line =~ /^\s*<!-- pombase_flags:\s*(.*?)\s*-->\s*$/) {
            next ITEM if $1 eq 'draft';
            $flags{$1} = 1;
          } else {
            if ($line =~ /^\s*<!-- newsfeed_thumbnail:\s*(.*?)\s*-->\s*$/) {
              $thumbnail = $1;
            } else {
              $contents .= $line;
            }
          }
        }
      }

      push @items, {
        title => $title,
        id => $id,
        page_name => $page_name,
        contents => $contents,
        date => $news_date,
        flags => \%flags,
        thumbnail => $thumbnail,
      };
    }
  }

  return sort {
    $b->{date} cmp $a->{date};  # reverse sort
  } @items;
}

sub contents_for_template {
  my $path = shift;
  my $details = shift;  # could be a file name

  my $ret = "";

  if ($path =~ m[^news/(index|menu)$]) {
    if ($path eq 'news/menu') {
      for my $item (@all_news_items) {
        my $item_id = $item->{id};
        my $item_title = $item->{title};
        $ret .= qq|<div class="left-menu-part left-menu-item"><a pageScroll [pageScrollTarget]="'#$item_id'" [pageScrollAdjustHash]="true" href="/news#$item_id">$item_title</a></div>\n|;
      }
    } else {
      $ret .= "## News archive";
      $ret .= qq|\n<div class="news-archive">\n|;
      my @rev_items = @all_news_items;
      for my $item (@rev_items) {
        $ret.= qq|\n<div id="$item->{page_name}" class="news-item">\n|;
        if ($item->{thumbnail}) {
          $ret .= make_news_thumbnail($item) . "\n\n";
        }
        $ret .= '### ' . $item->{title} . ' {#' . $item->{id} . "}\n\n";
        $ret .= '*' . $item->{date} . "*\n";
        $ret .= $item->{contents} . "\n";;
        $ret .= qq|\n</div>\n|;
      }
      $ret .= qq|\n</div>\n|;
    }
  } else {
    if ($path =~ m[^faq/menu]) {
      my @categories = sort keys %{$sections{faq}};

      for my $category_id (@categories) {
        next if $category_id eq 'index';
        my $category_name = $faq_category_names{$category_id};
        $ret .= qq|<div class="left-menu-part left-menu-item"><a routerLink="/faq/$category_id">$category_name</a></div>\n|
      }
    } else {
      if (ref $details) {
        # add faq menu here
      } else {
        my $details_file_name = "$markdown_docs/$details";

        my @lines = lines_from_file($details_file_name, 1);

        $ret .= join '', @lines;
      }
    }
  }

  return $ret;
}

open my $json_docs_fh, '>', "$json_docs_file_name.tmp"
  or die "can't open $json_docs_file_name.tmp for writing\n";

my @sorted_json_solr_contents =
  sort {
    $a->{id} cmp $b->{id};
  } @json_solr_contents;

sub markdown_to_plain
{
  my $content = shift;
  my $title_for_debugging = shift;

  # remove Angular elements
  $content =~ s!<(app-[\w\-]+).*?>(.*?)</\1>!$2!gs;

  my $plain_text;

  if (length $content < 200 && $content =~ /^[a-z\s\?\"\-,\.\d:\%]+$/i) {
    # shortcut for headings with no Markdown
    $plain_text = $content;
  } else {
    $plain_text = markdown($content, $title_for_debugging, 'plain');
  }

  # remove some noise
  $plain_text =~ s!\{.*?\}!!g;
  $plain_text =~ s!([\-=])+!$1!g;
  $plain_text =~ s!(\s\s)\s+!$1!g;
  $plain_text =~ s!_([\.,\s]|$)!$1!g;
  $plain_text =~ s!(^|[\.,\s])_!$1!g;

  $plain_text =~ s/^\n+//;
  $plain_text =~ s/\n+$//;

  return $plain_text
}

map {
  my $plain_heading = markdown_to_plain($_->{heading}, $_->{heading});
  $_->{heading} = $plain_heading;
  $_->{content} = markdown_to_plain($_->{content}, $_->{heading});
  # remove heading
  $_->{content} =~ s/\Q$plain_heading\E\n*//g;
} @sorted_json_solr_contents;

# remove empty contents
@sorted_json_solr_contents =
  grep {
    $_->{content} =~ /\w/;
  } @sorted_json_solr_contents;

print $json_docs_fh to_json(\@sorted_json_solr_contents, { canonical => 1, pretty => 1 } );

close $json_docs_fh or die;


my @out_files =
  ($recent_news_component, $docs_component, $doc_config_file_name,
   $json_docs_file_name, $rss_file_name);

for my $out_file (@out_files) {
  rename "$out_file.tmp", $out_file;
}
