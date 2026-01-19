export interface MetadataResult {
  input_url: string;
  normalized_url: string;
  final_url: string | null;
  status_code: number | null;
  fetch_time_ms: number | null;
  title: string | null;
  meta_description: string | null;
  meta_keywords: string | null;
  meta_robots: string | null;
  canonical: string | null;
  og_title: string | null;
  og_description: string | null;
  og_image: string | null;
  twitter_card: string | null;
  twitter_title: string | null;
  twitter_image: string | null;
  error: string | null;
  note: string | null;
}

export interface ScrapeOptions {
  timeoutMs: number;
  maxRedirects: number;
  addHttps: boolean;
}

export interface ParsedFileData {
  headers: string[];
  rows: string[][];
  fileName: string;
}

export interface EnrichmentState {
  status: 'idle' | 'processing' | 'completed' | 'error';
  results: MetadataResult[];
  processed: number;
  total: number;
  errors: number;
  startTime: number | null;
  avgTimeMs: number;
}

// Field selection for faster scraping
export type MetadataField = 
  | 'title'
  | 'meta_description'
  | 'meta_keywords'
  | 'meta_robots'
  | 'canonical'
  | 'og_title'
  | 'og_description'
  | 'og_image'
  | 'twitter_card'
  | 'twitter_title'
  | 'twitter_image';

export interface FieldGroup {
  id: string;
  label: string;
  fields: MetadataField[];
}

export const FIELD_GROUPS: FieldGroup[] = [
  {
    id: 'basic',
    label: 'SEO de base',
    fields: ['title', 'meta_description', 'meta_keywords'],
  },
  {
    id: 'seo',
    label: 'SEO avancé',
    fields: ['meta_robots', 'canonical'],
  },
  {
    id: 'og',
    label: 'OpenGraph',
    fields: ['og_title', 'og_description', 'og_image'],
  },
  {
    id: 'twitter',
    label: 'Twitter Cards',
    fields: ['twitter_card', 'twitter_title', 'twitter_image'],
  },
];

export const ALL_FIELDS: MetadataField[] = [
  'title',
  'meta_description',
  'meta_keywords',
  'meta_robots',
  'canonical',
  'og_title',
  'og_description',
  'og_image',
  'twitter_card',
  'twitter_title',
  'twitter_image',
];

export const FIELD_LABELS: Record<MetadataField, string> = {
  title: 'Title',
  meta_description: 'Description',
  meta_keywords: 'Keywords',
  meta_robots: 'Robots',
  canonical: 'Canonical',
  og_title: 'OG Title',
  og_description: 'OG Description',
  og_image: 'OG Image',
  twitter_card: 'Twitter Card',
  twitter_title: 'Twitter Title',
  twitter_image: 'Twitter Image',
};

export interface EnrichmentConfig {
  fields: MetadataField[];
  validOnly: boolean; // Mode: vérification liens uniquement
}

export const DEFAULT_CONFIG: EnrichmentConfig = {
  fields: ['title', 'meta_description', 'meta_keywords'], // Default: just basic SEO
  validOnly: false,
};
