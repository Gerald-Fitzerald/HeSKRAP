// All possible field intents that can be detected in forms
export type FieldIntent = 
  | 'EMAIL'
  | 'FIRST_NAME'
  | 'LAST_NAME'
  | 'FULL_NAME'
  | 'PHONE'
  | 'COMPANY'
  | 'WEBSITE'
  | 'MESSAGE'
  | 'SUBJECT'
  | 'ADDRESS'
  | 'CITY'
  | 'POSTAL_CODE'
  | 'COUNTRY'
  | 'JOB_TITLE'
  | 'OTHER';

export interface ContactProfile {
  id: string;
  name: string; // Profile name (e.g., "Commercial", "Support")
  
  // Identity
  firstName: string;
  lastName: string;
  fullName: string;
  email: string;
  phone: string;
  
  // Professional
  company: string;
  website: string;
  jobTitle: string;
  
  // Location
  address: string;
  city: string;
  postalCode: string;
  country: string;
  
  // Message templates
  subject: string;
  message: string;
  
  createdAt: string;
  updatedAt: string;
}

export interface FieldMapping {
  intent: FieldIntent;
  profileField: keyof Omit<ContactProfile, 'id' | 'name' | 'createdAt' | 'updatedAt'>;
  label: string;
  placeholder: string;
}

// Mapping of intents to profile fields
export const INTENT_TO_PROFILE_FIELD: FieldMapping[] = [
  { intent: 'EMAIL', profileField: 'email', label: 'Email', placeholder: 'contact@example.com' },
  { intent: 'FIRST_NAME', profileField: 'firstName', label: 'Prénom', placeholder: 'Jean' },
  { intent: 'LAST_NAME', profileField: 'lastName', label: 'Nom', placeholder: 'Dupont' },
  { intent: 'FULL_NAME', profileField: 'fullName', label: 'Nom complet', placeholder: 'Jean Dupont' },
  { intent: 'PHONE', profileField: 'phone', label: 'Téléphone', placeholder: '+33 6 12 34 56 78' },
  { intent: 'COMPANY', profileField: 'company', label: 'Entreprise', placeholder: 'Ma Société' },
  { intent: 'WEBSITE', profileField: 'website', label: 'Site web', placeholder: 'https://example.com' },
  { intent: 'JOB_TITLE', profileField: 'jobTitle', label: 'Poste', placeholder: 'Directeur Commercial' },
  { intent: 'ADDRESS', profileField: 'address', label: 'Adresse', placeholder: '123 rue Example' },
  { intent: 'CITY', profileField: 'city', label: 'Ville', placeholder: 'Paris' },
  { intent: 'POSTAL_CODE', profileField: 'postalCode', label: 'Code postal', placeholder: '75001' },
  { intent: 'COUNTRY', profileField: 'country', label: 'Pays', placeholder: 'France' },
  { intent: 'SUBJECT', profileField: 'subject', label: 'Sujet', placeholder: 'Demande de contact' },
  { intent: 'MESSAGE', profileField: 'message', label: 'Message', placeholder: 'Bonjour, je souhaite...' },
];

export function createEmptyProfile(): ContactProfile {
  return {
    id: crypto.randomUUID(),
    name: 'Nouveau profil',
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
  };
}

export function getProfileFieldByIntent(intent: string): keyof ContactProfile | null {
  const mapping = INTENT_TO_PROFILE_FIELD.find(m => m.intent === intent);
  return mapping?.profileField || null;
}
