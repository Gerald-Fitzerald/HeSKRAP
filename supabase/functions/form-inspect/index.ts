import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import * as cheerio from "https://esm.sh/cheerio@1.0.0-rc.12";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Rate limiting map (simple in-memory, resets on function restart)
const rateLimitMap = new Map<string, { count: number; resetTime: number }>();
const RATE_LIMIT = 30;
const RATE_WINDOW_MS = 60 * 60 * 1000; // 1 hour

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = rateLimitMap.get(ip);
  
  if (!entry || now > entry.resetTime) {
    rateLimitMap.set(ip, { count: 1, resetTime: now + RATE_WINDOW_MS });
    return true;
  }
  
  if (entry.count >= RATE_LIMIT) {
    return false;
  }
  
  entry.count++;
  return true;
}

// Intent classification tokens
const INTENT_TOKENS = {
  EMAIL: ['email', 'e-mail', 'mail', 'courriel', 'correo'],
  FULL_NAME: ['fullname', 'full_name', 'full-name', 'nom complet', 'nom_complet'],
  FIRST_NAME: ['firstname', 'first_name', 'first-name', 'prénom', 'prenom', 'given', 'givenname'],
  LAST_NAME: ['lastname', 'last_name', 'last-name', 'nom', 'family', 'familyname', 'surname'],
  PHONE: ['tel', 'phone', 'mobile', 'portable', 'téléphone', 'telephone', 'fax', 'cellphone'],
  MESSAGE: ['message', 'demande', 'enquiry', 'details', 'comment', 'commentaire', 'description', 'body', 'content', 'texte'],
  COMPANY: ['société', 'societe', 'entreprise', 'company', 'organization', 'organisation', 'org', 'business'],
  SUBJECT: ['sujet', 'subject', 'reason', 'motif', 'objet', 'topic', 'title', 'titre'],
};

function classifyIntent(field: { tag: string; type: string; name: string | null; id: string | null; label: string | null; placeholder: string | null; autocomplete: string | null }): { intent: string; intentScore: number } {
  let scores: Record<string, number> = {
    EMAIL: 0, FULL_NAME: 0, FIRST_NAME: 0, LAST_NAME: 0,
    PHONE: 0, MESSAGE: 0, COMPANY: 0, SUBJECT: 0, OTHER: 10
  };

  // Type-based scoring (strongest signal)
  if (field.type === 'email') scores.EMAIL += 100;
  if (field.type === 'tel') scores.PHONE += 100;
  if (field.tag === 'textarea') scores.MESSAGE += 80;

  // Autocomplete-based scoring (strong signal)
  const autocomplete = (field.autocomplete || '').toLowerCase();
  if (autocomplete.includes('email')) scores.EMAIL += 80;
  if (autocomplete.includes('tel')) scores.PHONE += 80;
  if (autocomplete.includes('name')) scores.FULL_NAME += 60;
  if (autocomplete.includes('given')) scores.FIRST_NAME += 70;
  if (autocomplete.includes('family')) scores.LAST_NAME += 70;
  if (autocomplete.includes('organization')) scores.COMPANY += 70;

  // Token-based scoring from name, id, label, placeholder
  const textToCheck = [
    field.name || '',
    field.id || '',
    field.label || '',
    field.placeholder || ''
  ].join(' ').toLowerCase();

  for (const [intent, tokens] of Object.entries(INTENT_TOKENS)) {
    for (const token of tokens) {
      if (textToCheck.includes(token)) {
        scores[intent] += 50;
      }
    }
  }

  // Find best intent
  let bestIntent = 'OTHER';
  let bestScore = scores.OTHER;
  
  for (const [intent, score] of Object.entries(scores)) {
    if (score > bestScore) {
      bestScore = score;
      bestIntent = intent;
    }
  }

  return { intent: bestIntent, intentScore: bestScore };
}

function extractLabel($: cheerio.CheerioAPI, $field: cheerio.Cheerio<cheerio.Element>): string | null {
  const id = $field.attr('id');
  const name = $field.attr('name');
  
  // Priority 1: <label for="id">
  if (id) {
    const labelFor = $(`label[for="${id}"]`).first();
    if (labelFor.length) {
      return labelFor.text().trim().replace(/\s+/g, ' ') || null;
    }
  }

  // Priority 2: Parent <label> wrapping the input
  const parentLabel = $field.closest('label');
  if (parentLabel.length) {
    const labelText = parentLabel.clone().children().remove().end().text().trim();
    if (labelText) return labelText.replace(/\s+/g, ' ');
  }

  // Priority 3: aria-label
  const ariaLabel = $field.attr('aria-label');
  if (ariaLabel) return ariaLabel.trim();

  // Priority 4: aria-labelledby
  const ariaLabelledBy = $field.attr('aria-labelledby');
  if (ariaLabelledBy) {
    const labelledByEl = $(`#${ariaLabelledBy}`);
    if (labelledByEl.length) {
      return labelledByEl.text().trim().replace(/\s+/g, ' ') || null;
    }
  }

  // Priority 5: Nearby label (sibling or parent's sibling)
  const prevLabel = $field.prev('label');
  if (prevLabel.length) {
    return prevLabel.text().trim().replace(/\s+/g, ' ') || null;
  }

  return null;
}

function isRequired($: cheerio.CheerioAPI, $field: cheerio.Cheerio<cheerio.Element>, label: string | null): boolean {
  if ($field.attr('required') !== undefined) return true;
  if ($field.attr('aria-required') === 'true') return true;
  if (label && (label.includes('*') || label.toLowerCase().includes('obligatoire') || label.toLowerCase().includes('required'))) return true;
  return false;
}

function isHiddenField($field: cheerio.Cheerio<cheerio.Element>): boolean {
  const style = $field.attr('style') || '';
  const classes = $field.attr('class') || '';
  const ariaHidden = $field.attr('aria-hidden');
  
  return (
    style.includes('display: none') || 
    style.includes('display:none') ||
    style.includes('visibility: hidden') ||
    style.includes('visibility:hidden') ||
    classes.includes('hidden') ||
    classes.includes('sr-only') ||
    classes.includes('visually-hidden') ||
    ariaHidden === 'true'
  );
}

function isHoneypotField($field: cheerio.Cheerio<cheerio.Element>): boolean {
  if (!isHiddenField($field)) return false;
  
  const name = ($field.attr('name') || '').toLowerCase();
  const honeypotNames = ['website', 'url', 'homepage', 'company_website', 'site', 'http'];
  
  return honeypotNames.some(hp => name.includes(hp));
}

function hasCaptcha($form: cheerio.Cheerio<cheerio.Element>, $: cheerio.CheerioAPI): boolean {
  const formHtml = $form.html() || '';
  const captchaIndicators = [
    'recaptcha', 'g-recaptcha', 'hcaptcha', 'h-captcha', 
    'data-sitekey', 'cf-turnstile', 'arkose', 'captcha'
  ];
  
  return captchaIndicators.some(indicator => 
    formHtml.toLowerCase().includes(indicator)
  );
}

function extractEmails(html: string): string[] {
  // Email regex pattern
  const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
  const matches = html.match(emailRegex) || [];
  
  // Filter out common non-email matches and dedupe
  const filtered = matches.filter(email => {
    const lower = email.toLowerCase();
    // Skip image files, scripts, etc.
    if (/\.(png|jpg|jpeg|gif|svg|webp|css|js)$/i.test(lower)) return false;
    // Skip example emails
    if (lower.includes('example.com') || lower.includes('domain.com')) return false;
    // Skip WordPress/plugin emails
    if (lower.includes('wordpress') || lower.includes('woocommerce')) return false;
    return true;
  });
  
  // Dedupe and limit to 10
  return [...new Set(filtered)].slice(0, 10);
}

function analyzeHtml(html: string, sourceUrl: string | null, mode: 'url' | 'html') {
  const $ = cheerio.load(html);
  const forms: any[] = [];

  $('form').each((index, formEl) => {
    const $form = $(formEl);
    const fields: any[] = [];
    const submitButtons: any[] = [];
    let hasHoneypotLikely = false;

    // Extract fields
    $form.find('input, textarea, select').each((_, fieldEl) => {
      const $field = $(fieldEl);
      const tag = fieldEl.tagName.toLowerCase();
      const type = ($field.attr('type') || (tag === 'textarea' ? 'textarea' : tag === 'select' ? 'select' : 'text')).toLowerCase();
      const name = $field.attr('name') || null;
      const id = $field.attr('id') || null;
      
      // Skip hidden, disabled, submit, reset, button, image
      if (type === 'hidden' || type === 'submit' || type === 'reset' || type === 'button' || type === 'image') return;
      if ($field.attr('disabled') !== undefined) return;

      // Check for honeypot
      if (isHoneypotField($field)) {
        hasHoneypotLikely = true;
        return; // Don't include honeypot fields in output
      }

      // Skip visually hidden fields (likely honeypots or accessibility)
      if (isHiddenField($field)) return;

      const label = extractLabel($, $field);
      const required = isRequired($, $field, label);
      const placeholder = $field.attr('placeholder') || null;
      const autocomplete = $field.attr('autocomplete') || null;
      const pattern = $field.attr('pattern') || null;
      const minlength = $field.attr('minlength') ? parseInt($field.attr('minlength')!) : null;
      const maxlength = $field.attr('maxlength') ? parseInt($field.attr('maxlength')!) : null;

      const { intent, intentScore } = classifyIntent({
        tag, type, name, id, label, placeholder, autocomplete
      });

      fields.push({
        tag,
        type,
        name,
        id,
        label,
        required,
        placeholder,
        autocomplete,
        constraints: { pattern, minlength, maxlength },
        intent,
        intentScore
      });
    });

    // Extract submit buttons
    $form.find('button[type="submit"], input[type="submit"]').each((_, btnEl) => {
      const $btn = $(btnEl);
      const tag = btnEl.tagName.toLowerCase();
      const type = $btn.attr('type') || 'submit';
      let text = '';
      
      if (tag === 'input') {
        text = $btn.attr('value') || 'Submit';
      } else {
        text = $btn.text().trim() || 'Submit';
      }

      submitButtons.push({ tag, type, text });
    });

    // Also check for buttons without explicit type (default is submit in forms)
    $form.find('button:not([type])').each((_, btnEl) => {
      const $btn = $(btnEl);
      const text = $btn.text().trim() || 'Submit';
      submitButtons.push({ tag: 'button', type: 'submit', text });
    });

    forms.push({
      index,
      action: $form.attr('action') || null,
      method: ($form.attr('method') || 'get').toLowerCase(),
      hasCaptcha: hasCaptcha($form, $),
      hasHoneypotLikely,
      fields,
      submitButtons
    });
  });

  // Extract emails from the page
  const emails = extractEmails(html);

  return {
    source: { url: sourceUrl, mode },
    forms,
    emails
  };
}

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Simple rate limiting by IP
    const clientIp = req.headers.get('x-forwarded-for') || 'unknown';
    if (!checkRateLimit(clientIp)) {
      return new Response(
        JSON.stringify({ error: 'Rate limit exceeded. Maximum 30 analyses per hour.' }),
        { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { url, html } = await req.json();

    if (!url && !html) {
      return new Response(
        JSON.stringify({ error: 'Either url or html must be provided' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    let htmlContent: string;
    let mode: 'url' | 'html';
    let sourceUrl: string | null = null;

    if (html) {
      // Use provided HTML
      htmlContent = html;
      mode = 'html';
      console.log('[form-inspect] Analyzing provided HTML');
    } else {
      // Fetch URL
      mode = 'url';
      sourceUrl = url;
      console.log(`[form-inspect] Fetching URL: ${url}`);

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10000);

      try {
        const response = await fetch(url, {
          signal: controller.signal,
          headers: {
            'User-Agent': 'Mozilla/5.0 (compatible; FormInspector/1.0; +https://lovable.dev)',
            'Accept': 'text/html,application/xhtml+xml',
          },
          redirect: 'follow',
        });

        clearTimeout(timeout);

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }

        // Check content length (max 5MB)
        const contentLength = response.headers.get('content-length');
        if (contentLength && parseInt(contentLength) > 5 * 1024 * 1024) {
          throw new Error('Response too large (max 5MB)');
        }

        htmlContent = await response.text();
        
        // Truncate if too large
        if (htmlContent.length > 5 * 1024 * 1024) {
          htmlContent = htmlContent.substring(0, 5 * 1024 * 1024);
        }
      } catch (fetchError: any) {
        clearTimeout(timeout);
        if (fetchError.name === 'AbortError') {
          throw new Error('Request timeout (10s)');
        }
        throw fetchError;
      }
    }

    const result = analyzeHtml(htmlContent, sourceUrl, mode);
    
    console.log(`[form-inspect] Found ${result.forms.length} forms`);

    return new Response(
      JSON.stringify(result),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error: any) {
    console.error('[form-inspect] Error:', error.message);
    return new Response(
      JSON.stringify({ error: error.message || 'Internal server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
