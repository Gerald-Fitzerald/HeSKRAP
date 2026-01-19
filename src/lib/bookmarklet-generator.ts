import { ContactProfile, getProfileFieldByIntent, FieldIntent } from '@/types/contact-profile';
import { AuditFormField } from '@/types/site-audit';
import { UnmappedField } from '@/types/campaign';

export interface FormFillMapping {
  selector: string;
  value: string;
  intent: string;
}

/**
 * Generate CSS selector for a form field
 */
function getFieldSelector(field: AuditFormField): string | null {
  if (field.id) {
    return `#${CSS.escape(field.id)}`;
  }
  if (field.name) {
    return `[name="${CSS.escape(field.name)}"]`;
  }
  return null;
}

/**
 * Check if a field should be excluded from unmapped list (hidden, submit, etc.)
 */
function shouldExcludeField(field: AuditFormField): boolean {
  const excludedTypes = ['hidden', 'submit', 'button', 'reset', 'image', 'file'];
  return excludedTypes.includes(field.type.toLowerCase());
}

/**
 * Generate field mappings from detected form fields to profile values
 * Also returns fields that couldn't be mapped
 */
export function generateFieldMappings(
  fields: AuditFormField[],
  profile: ContactProfile,
  customValues?: Record<string, string>
): { mappings: FormFillMapping[]; unmappedFields: UnmappedField[] } {
  const mappings: FormFillMapping[] = [];
  const unmappedFields: UnmappedField[] = [];

  for (const field of fields) {
    // Skip fields that shouldn't be filled
    if (shouldExcludeField(field)) continue;

    const selector = getFieldSelector(field);
    if (!selector) continue;

    // Check for custom value first
    if (customValues && customValues[selector]) {
      mappings.push({
        selector,
        value: customValues[selector],
        intent: field.intent,
      });
      continue;
    }

    const profileField = getProfileFieldByIntent(field.intent as FieldIntent);
    
    if (!profileField) {
      // Field intent not recognized - add to unmapped
      unmappedFields.push({
        selector,
        fieldName: field.name,
        fieldId: field.id,
        label: field.label,
        placeholder: field.placeholder,
        type: field.type,
        intent: field.intent,
        required: field.required,
      });
      continue;
    }

    const value = profile[profileField] as string;
    
    if (!value) {
      // Profile field is empty - add to unmapped so user can fill it
      unmappedFields.push({
        selector,
        fieldName: field.name,
        fieldId: field.id,
        label: field.label,
        placeholder: field.placeholder,
        type: field.type,
        intent: field.intent,
        required: field.required,
      });
      continue;
    }

    mappings.push({
      selector,
      value,
      intent: field.intent,
    });
  }

  return { mappings, unmappedFields };
}


/**
 * Generate bookmarklet JavaScript code for auto-filling a form
 */
export function generateBookmarkletCode(mappings: FormFillMapping[]): string {
  const fillScript = mappings.map(m => {
    const escapedValue = m.value.replace(/'/g, "\\'").replace(/\n/g, '\\n');
    return `
      (function(){
        var el = document.querySelector('${m.selector}');
        if(el){
          el.value = '${escapedValue}';
          el.dispatchEvent(new Event('input', {bubbles:true}));
          el.dispatchEvent(new Event('change', {bubbles:true}));
        }
      })();`;
  }).join('');

  return `javascript:(function(){${fillScript}alert('Formulaire rempli!')})();`;
}

/**
 * Generate a simple, readable console script that's easy to paste
 * This version is more reliable than the bookmarklet format
 */
export function generateConsoleScript(mappings: FormFillMapping[]): string {
  const lines = mappings.map(m => {
    const escapedValue = m.value.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n');
    return `// ${m.intent}
var el = document.querySelector('${m.selector}');
if(el) { el.value = '${escapedValue}'; el.dispatchEvent(new Event('input', {bubbles:true})); el.dispatchEvent(new Event('change', {bubbles:true})); }`;
  });

  return `// === AUTO-FILL SCRIPT ===
${lines.join('\n\n')}

console.log('✅ Formulaire rempli!');`;
}

/**
 * Generate a user-friendly display script for the bookmarklet
 */
export function generateBookmarkletDisplay(mappings: FormFillMapping[]): string {
  return mappings.map(m => `${m.intent}: "${m.value}" → ${m.selector}`).join('\n');
}

/**
 * Generate complete auto-fill script with UI
 */
export function generateAutoFillScript(
  url: string,
  fields: AuditFormField[],
  profile: ContactProfile,
  customValues?: Record<string, string>
): { bookmarklet: string; consoleScript: string; mappings: FormFillMapping[]; unmappedFields: UnmappedField[]; display: string } {
  const { mappings, unmappedFields } = generateFieldMappings(fields, profile, customValues);
  const bookmarklet = generateBookmarkletCode(mappings);
  const consoleScript = generateConsoleScript(mappings);
  const display = generateBookmarkletDisplay(mappings);

  return { bookmarklet, consoleScript, mappings, unmappedFields, display };
}


/**
 * Open URL and inject auto-fill script (copies to clipboard for user to paste)
 */
export function prepareAutoFill(url: string, bookmarklet: string): void {
  // Copy the bookmarklet to clipboard
  navigator.clipboard.writeText(bookmarklet).then(() => {
    // Open the target URL
    window.open(url, '_blank');
  });
}

/**
 * Generate batch auto-fill data for multiple sites
 */
export interface BatchFillResult {
  url: string;
  siteName: string | null;
  fieldsFound: number;
  fieldsMapped: number;
  bookmarklet: string;
  mappings: FormFillMapping[];
  hasCaptcha: boolean;
  error?: string;
}
