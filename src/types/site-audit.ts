export interface SiteMetadata {
  title: string | null;
  description: string | null;
  ogTitle: string | null;
  ogDescription: string | null;
  ogImage: string | null;
  ogType: string | null;
  ogSiteName: string | null;
  canonical: string | null;
  keywords: string | null;
  category: string | null;
}

export interface AuditFormField {
  tag: string;
  type: string;
  name: string | null;
  id: string | null;
  label: string | null;
  required: boolean;
  placeholder: string | null;
  intent: string;
}

export interface AuditFormData {
  index: number;
  action: string | null;
  method: string;
  hasCaptcha: boolean;
  fields: AuditFormField[];
  isContactForm: boolean;
  contactScore: number;
  pageUrl: string; // URL of the page where this form was found
}

export interface SiteAuditResult {
  url: string;
  finalUrl: string;
  formPageUrl: string | null; // URL of the page where the best form was found
  metadata: SiteMetadata;
  forms: AuditFormData[];
  contactForm: AuditFormData | null;
  emails: string[];
  phones: string[];
  scrapedAt: string;
}
