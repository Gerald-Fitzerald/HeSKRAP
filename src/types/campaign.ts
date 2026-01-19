import { ContactProfile } from './contact-profile';
import { SiteAuditResult, AuditFormField } from './site-audit';

// Campaign status
export type CampaignStatus = 'draft' | 'importing' | 'auditing' | 'ready' | 'filling' | 'completed';

// Unmapped field that couldn't be matched to a profile field
export interface UnmappedField {
  selector: string;
  fieldName: string | null;
  fieldId: string | null;
  label: string | null;
  placeholder: string | null;
  type: string;
  intent: string;
  required: boolean;
}

// Target keywords for filtering
export interface TargetCriteria {
  keywords: string[]; // Keywords to find in URL or metadata
  excludeKeywords: string[]; // Keywords to exclude
  mustHaveForm: boolean; // Only keep sites with contact forms
  mustHaveEmail: boolean; // Only keep sites with email if no form
}


// Audited site result within a campaign
export interface CampaignSite {
  id: string;
  url: string;
  status: 'pending' | 'auditing' | 'success' | 'error' | 'filtered' | 'filled';
  
  // Audit results
  auditResult?: SiteAuditResult;
  
  // Filtering
  matchedKeywords: string[];
  excluded: boolean;
  excludeReason?: string;
  
  // Form filling
  hasForm: boolean;
  formFields: AuditFormField[];
  formPageUrl?: string; // URL of the page where the form was found
  fillScript?: string;
  consoleScript?: string; // Easy-to-paste console script
  fillMappings?: { intent: string; value: string; selector: string }[];
  unmappedFields?: UnmappedField[]; // Fields that couldn't be mapped to profile
  customFieldValues?: Record<string, string>; // User-provided values for unmapped fields

  // Contact alternatives
  emails: string[];
  phones: string[];
  
  // Timestamps
  auditedAt?: string;
  filledAt?: string;
  error?: string;
}

// Full campaign
export interface Campaign {
  id: string;
  name: string;
  description: string;
  status: CampaignStatus;
  
  // Profile for auto-fill
  profile: ContactProfile;
  
  // Target criteria
  criteria: TargetCriteria;
  
  // Sites
  sites: CampaignSite[];
  
  // Stats
  stats: {
    totalUrls: number;
    audited: number;
    withForms: number;
    withEmails: number;
    filtered: number;
    errors: number;
    filled: number;
  };
  
  // Timestamps
  createdAt: string;
  updatedAt: string;
}

// Create empty campaign
export function createEmptyCampaign(): Campaign {
  return {
    id: crypto.randomUUID(),
    name: 'Nouvelle campagne',
    description: '',
    status: 'draft',
    profile: {
      id: crypto.randomUUID(),
      name: 'Profil campagne',
      firstName: '',
      lastName: '',
      fullName: '',
      email: '',
      phone: '',
      company: '',
      website: '',
      jobTitle: '',
      address: '',
      city: '',
      postalCode: '',
      country: '',
      subject: '',
      message: '',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    criteria: {
      keywords: [],
      excludeKeywords: [],
      mustHaveForm: false,
      mustHaveEmail: false,
    },
    sites: [],
    stats: {
      totalUrls: 0,
      audited: 0,
      withForms: 0,
      withEmails: 0,
      filtered: 0,
      errors: 0,
      filled: 0,
    },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

// Check if site matches criteria
export function siteMatchesCriteria(
  site: CampaignSite,
  criteria: TargetCriteria
): { matches: boolean; reason?: string } {
  const searchText = [
    site.url,
    site.auditResult?.metadata?.title || '',
    site.auditResult?.metadata?.description || '',
    site.auditResult?.metadata?.keywords || '',
  ].join(' ').toLowerCase();

  // Check exclude keywords first
  for (const kw of criteria.excludeKeywords) {
    if (kw && searchText.includes(kw.toLowerCase())) {
      return { matches: false, reason: `Exclu par mot-clé: ${kw}` };
    }
  }

  // Check must have form
  if (criteria.mustHaveForm && !site.hasForm) {
    if (criteria.mustHaveEmail && site.emails.length === 0) {
      return { matches: false, reason: 'Pas de formulaire ni email' };
    }
    if (!criteria.mustHaveEmail) {
      return { matches: false, reason: 'Pas de formulaire de contact' };
    }
  }

  // Check keywords (if any specified, at least one must match)
  if (criteria.keywords.length > 0) {
    const matchedKeywords = criteria.keywords.filter(kw => 
      kw && searchText.includes(kw.toLowerCase())
    );
    if (matchedKeywords.length === 0) {
      return { matches: false, reason: 'Aucun mot-clé trouvé' };
    }
    site.matchedKeywords = matchedKeywords;
  }

  return { matches: true };
}
