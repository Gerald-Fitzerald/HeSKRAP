// deno-lint-ignore-file
import { load as cheerioLoad, CheerioAPI } from "https://esm.sh/cheerio@1.0.0-rc.12";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface SiteAuditRequest {
  url: string;
}

interface FormField {
  tag: string;
  type: string;
  name: string | null;
  id: string | null;
  label: string | null;
  required: boolean;
  placeholder: string | null;
  intent: string;
}

interface FormData {
  index: number;
  action: string | null;
  method: string;
  hasCaptcha: boolean;
  fields: FormField[];
  isContactForm: boolean;
  contactScore: number;
  pageUrl: string; // URL where this form was found
}

interface SiteMetadata {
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

interface SiteAuditResult {
  url: string;
  finalUrl: string;
  formPageUrl: string | null; // URL of the page where the best form was found
  metadata: SiteMetadata;
  forms: FormData[];
  contactForm: FormData | null;
  emails: string[];
  phones: string[];
  scrapedAt: string;
}

async function fetchWithRedirects(url: string, timeoutMs = 15000, maxRedirects = 5): Promise<{ html: string; finalUrl: string }> {
  let currentUrl = url;
  let redirectCount = 0;

  while (redirectCount < maxRedirects) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(currentUrl, {
        signal: controller.signal,
        redirect: 'manual',
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'fr-FR,fr;q=0.9,en;q=0.8',
        },
      });

      clearTimeout(timeoutId);

      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get('location');
        if (!location) throw new Error('Redirect without location header');
        currentUrl = new URL(location, currentUrl).href;
        redirectCount++;
        continue;
      }

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const html = await response.text();
      return { html, finalUrl: currentUrl };
    } catch (error) {
      clearTimeout(timeoutId);
      throw error;
    }
  }

  throw new Error('Too many redirects');
}

function extractMetadata(html: string, url: string): SiteMetadata {
  const $ = cheerioLoad(html);

  const title = $('title').first().text().trim() || null;
  const description = $('meta[name="description"]').attr('content')?.trim() || null;
  const keywords = $('meta[name="keywords"]').attr('content')?.trim() || null;
  
  const ogTitle = $('meta[property="og:title"]').attr('content')?.trim() || null;
  const ogDescription = $('meta[property="og:description"]').attr('content')?.trim() || null;
  const ogImage = $('meta[property="og:image"]').attr('content')?.trim() || null;
  const ogType = $('meta[property="og:type"]').attr('content')?.trim() || null;
  const ogSiteName = $('meta[property="og:site_name"]').attr('content')?.trim() || null;
  
  let canonical = $('link[rel="canonical"]').attr('href')?.trim() || null;
  if (canonical && !canonical.startsWith('http')) {
    canonical = new URL(canonical, url).href;
  }

  // Try to determine category from various sources
  let category = ogType;
  if (!category) {
    // Check for common category indicators
    const schemaType = $('script[type="application/ld+json"]').text();
    if (schemaType) {
      try {
        const schema = JSON.parse(schemaType);
        if (schema['@type']) {
          category = Array.isArray(schema['@type']) ? schema['@type'][0] : schema['@type'];
        }
      } catch {}
    }
  }
  if (!category) {
    category = $('meta[property="article:section"]').attr('content')?.trim() || null;
  }

  return {
    title,
    description,
    ogTitle,
    ogDescription,
    ogImage,
    ogType,
    ogSiteName,
    canonical,
    keywords,
    category,
  };
}

function classifyFieldIntent(field: { name: string | null; id: string | null; type: string; placeholder: string | null; label: string | null }): { intent: string; score: number } {
  const name = (field.name || '').toLowerCase();
  const id = (field.id || '').toLowerCase();
  const type = field.type.toLowerCase();
  const placeholder = (field.placeholder || '').toLowerCase();
  const label = (field.label || '').toLowerCase();
  const combined = `${name} ${id} ${placeholder} ${label}`;

  if (type === 'email' || /e[-_]?mail|courriel/.test(combined)) {
    return { intent: 'EMAIL', score: 200 };
  }
  if (type === 'tel' || /phone|tel|mobile|portable/.test(combined)) {
    return { intent: 'PHONE', score: 150 };
  }
  if (/message|comment|body|contenu|texte/.test(combined) || type === 'textarea') {
    return { intent: 'MESSAGE', score: 130 };
  }
  if (/first[-_]?name|prenom|prénom|firstname/.test(combined)) {
    return { intent: 'FIRST_NAME', score: 80 };
  }
  if (/last[-_]?name|nom|surname|lastname/.test(combined)) {
    return { intent: 'LAST_NAME', score: 50 };
  }
  if (/^name$|your[-_]?name|full[-_]?name|nom[-_]?complet/.test(combined)) {
    return { intent: 'FULL_NAME', score: 60 };
  }
  if (/subject|sujet|objet/.test(combined)) {
    return { intent: 'SUBJECT', score: 70 };
  }
  if (/company|entreprise|société|societe|organization/.test(combined)) {
    return { intent: 'COMPANY', score: 40 };
  }

  return { intent: 'OTHER', score: 10 };
}

function calculateContactScore(form: { fields: FormField[]; action: string | null }): number {
  let score = 0;
  
  const hasEmail = form.fields.some(f => f.intent === 'EMAIL');
  const hasMessage = form.fields.some(f => f.intent === 'MESSAGE');
  const hasName = form.fields.some(f => ['FIRST_NAME', 'LAST_NAME', 'FULL_NAME'].includes(f.intent));
  
  if (hasEmail) score += 50;
  if (hasMessage) score += 40;
  if (hasName) score += 20;
  
  // Check action URL for contact indicators
  const action = (form.action || '').toLowerCase();
  if (/contact|message|enquiry|inquiry/.test(action)) {
    score += 30;
  }
  
  // Penalize login/auth forms
  const hasPassword = form.fields.some(f => f.type === 'password');
  if (hasPassword) score -= 100;
  
  return score;
}

function extractForms(html: string, pageUrl: string): FormData[] {
  const $ = cheerioLoad(html);
  const forms: FormData[] = [];

  $('form').each((index, formEl) => {
    const $form = $(formEl);
    const fields: FormField[] = [];

    // Extract all input, select, textarea fields
    $form.find('input, select, textarea').each((_, fieldEl) => {
      const $field = $(fieldEl);
      const tag = fieldEl.tagName.toLowerCase();
      const type = $field.attr('type') || (tag === 'textarea' ? 'textarea' : tag === 'select' ? 'select' : 'text');
      const name = $field.attr('name') || null;
      const id = $field.attr('id') || null;

      // Skip hidden, submit, button types
      if (['hidden', 'submit', 'button', 'reset', 'image'].includes(type)) return;

      // Find label
      let label: string | null = null;
      if (id) {
        label = $(`label[for="${id}"]`).first().text().trim() || null;
      }
      if (!label) {
        label = $field.closest('label').text().trim() || null;
      }

      const { intent } = classifyFieldIntent({
        name,
        id,
        type,
        placeholder: $field.attr('placeholder') || null,
        label,
      });

      fields.push({
        tag,
        type,
        name,
        id,
        label,
        required: $field.is('[required]'),
        placeholder: $field.attr('placeholder') || null,
        intent,
      });
    });

    // Check for captcha
    const formHtml = $.html($form).toLowerCase();
    const hasCaptcha = ['recaptcha', 'hcaptcha', 'captcha', 'g-recaptcha', 'cf-turnstile'].some(
      indicator => formHtml.includes(indicator)
    );

    const formData: FormData = {
      index,
      action: $form.attr('action') || null,
      method: ($form.attr('method') || 'get').toLowerCase(),
      hasCaptcha,
      fields,
      isContactForm: false,
      contactScore: 0,
      pageUrl, // Store the page URL where this form was found
    };

    formData.contactScore = calculateContactScore(formData);
    forms.push(formData);
  });

  // Mark the best contact form
  if (forms.length > 0) {
    const sorted = [...forms].sort((a, b) => b.contactScore - a.contactScore);
    if (sorted[0].contactScore >= 50) {
      const bestIdx = forms.findIndex(f => f.index === sorted[0].index);
      if (bestIdx !== -1) {
        forms[bestIdx].isContactForm = true;
      }
    }
  }

  return forms;
}

function extractEmails(html: string): string[] {
  const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
  const matches = html.match(emailRegex) || [];
  
  const filtered = matches.filter(email => {
    const lower = email.toLowerCase();
    if (/\.(png|jpg|jpeg|gif|svg|webp|css|js)$/i.test(lower)) return false;
    if (lower.includes('example.com') || lower.includes('domain.com')) return false;
    if (lower.includes('wordpress') || lower.includes('woocommerce')) return false;
    if (lower.includes('sentry.io')) return false;
    return true;
  });
  
  return [...new Set(filtered)].slice(0, 10);
}

function extractPhones(html: string): string[] {
  // Match various phone formats
  const phoneRegex = /(?:\+33|0033|0)\s*[1-9](?:[\s.-]*\d{2}){4}|(?:\+\d{1,3}[\s.-]?)?\(?\d{2,4}\)?[\s.-]?\d{3,4}[\s.-]?\d{3,4}/g;
  const matches = html.match(phoneRegex) || [];
  
  const filtered = matches.filter(phone => {
    const cleaned = phone.replace(/\D/g, '');
    // Must have at least 9 digits
    return cleaned.length >= 9 && cleaned.length <= 15;
  });
  
  return [...new Set(filtered)].slice(0, 5);
}

// Extract potential contact page links from HTML
function extractContactLinks($: CheerioAPI, baseUrl: string): string[] {
  const contactPatterns = [
    /contact/i,
    /nous-contacter/i,
    /contactez-nous/i,
    /get-in-touch/i,
    /write-to-us/i,
    /reach-out/i,
    /demande/i,
    /devis/i,
    /rendez-vous/i,
    /rdv/i,
    /reservation/i,
    /booking/i,
    /formulaire/i,
    /enquiry/i,
    /inquiry/i,
  ];

  const links: string[] = [];
  const seenUrls = new Set<string>();

  $('a[href]').each((_, el) => {
    const href = $(el).attr('href');
    const text = $(el).text().toLowerCase().trim();
    
    if (!href) return;
    
    // Check if link text or href matches contact patterns
    const isContactLink = contactPatterns.some(pattern => 
      pattern.test(href) || pattern.test(text)
    );
    
    if (!isContactLink) return;

    try {
      // Resolve relative URLs
      const absoluteUrl = new URL(href, baseUrl).href;
      
      // Skip external domains, anchors, and non-http protocols
      const urlObj = new URL(absoluteUrl);
      const baseObj = new URL(baseUrl);
      
      if (urlObj.hostname !== baseObj.hostname) return;
      if (urlObj.protocol !== 'http:' && urlObj.protocol !== 'https:') return;
      if (absoluteUrl.includes('#') && absoluteUrl.split('#')[0] === baseUrl) return;
      
      // Avoid duplicates
      const normalized = absoluteUrl.replace(/\/$/, '');
      if (seenUrls.has(normalized)) return;
      seenUrls.add(normalized);
      
      links.push(absoluteUrl);
    } catch {
      // Invalid URL, skip
    }
  });

  // Limit to first 5 contact links
  return links.slice(0, 5);
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { url } = await req.json() as SiteAuditRequest;

    if (!url) {
      return new Response(
        JSON.stringify({ error: 'URL is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Normalize URL
    let normalizedUrl = url.trim();
    if (!normalizedUrl.startsWith('http://') && !normalizedUrl.startsWith('https://')) {
      normalizedUrl = 'https://' + normalizedUrl;
    }

    console.log(`[site-audit] Auditing: ${normalizedUrl}`);

    try {
      // Step 1: Fetch the main page
      const { html: mainHtml, finalUrl } = await fetchWithRedirects(normalizedUrl);
      
      const metadata = extractMetadata(mainHtml, finalUrl);
      let allForms = extractForms(mainHtml, finalUrl);
      let allEmails = extractEmails(mainHtml);
      let allPhones = extractPhones(mainHtml);

      // Step 2: Extract contact page links and fetch them
      const $ = cheerioLoad(mainHtml);
      const contactLinks = extractContactLinks($, finalUrl);
      
      console.log(`[site-audit] Found ${contactLinks.length} contact page links to explore`);

      // Step 3: Fetch contact pages and extract forms
      for (const contactUrl of contactLinks) {
        try {
          console.log(`[site-audit] Fetching contact page: ${contactUrl}`);
          const { html: contactHtml, finalUrl: contactFinalUrl } = await fetchWithRedirects(contactUrl, 10000);
          
          // Extract forms from contact page
          const contactForms = extractForms(contactHtml, contactFinalUrl);
          
          // Add bonus score for forms found on contact pages
          contactForms.forEach(form => {
            form.contactScore += 50; // Bonus for being on a contact page
            if (form.contactScore >= 50) {
              form.isContactForm = true;
            }
          });
          
          allForms = [...allForms, ...contactForms];
          
          // Also extract emails/phones from contact pages
          const contactEmails = extractEmails(contactHtml);
          const contactPhones = extractPhones(contactHtml);
          allEmails = [...new Set([...allEmails, ...contactEmails])].slice(0, 10);
          allPhones = [...new Set([...allPhones, ...contactPhones])].slice(0, 5);
          
        } catch (contactErr) {
          console.log(`[site-audit] Could not fetch contact page ${contactUrl}: ${contactErr}`);
          // Continue with other contact pages
        }
      }

      // Re-index forms and find the best contact form
      allForms = allForms.map((f, i) => ({ ...f, index: i }));
      
      // Sort by contact score and mark the best one
      allForms.forEach(f => { f.isContactForm = false; });
      if (allForms.length > 0) {
        const sorted = [...allForms].sort((a, b) => b.contactScore - a.contactScore);
        if (sorted[0].contactScore >= 50) {
          const bestIdx = allForms.findIndex(f => f.index === sorted[0].index);
          if (bestIdx !== -1) {
            allForms[bestIdx].isContactForm = true;
          }
        }
      }

      const contactForm = allForms.find(f => f.isContactForm) || null;
      const formPageUrl = contactForm?.pageUrl || null;

      const result = {
        url: normalizedUrl,
        finalUrl,
        formPageUrl, // The actual page where the form was found
        metadata,
        forms: allForms,
        contactForm,
        emails: allEmails,
        phones: allPhones,
        scrapedAt: new Date().toISOString(),
        reachable: true,
      };

      console.log(`[site-audit] Found ${allForms.length} forms total, best form on: ${formPageUrl || 'N/A'}`);

      return new Response(
        JSON.stringify(result),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    } catch (fetchError: unknown) {
      // Network errors are expected for unreachable sites - return 200 with error info
      const errorMessage = fetchError instanceof Error ? fetchError.message : 'Unknown error';
      
      // Classify the error type for better UX
      let errorType = 'unknown';
      if (errorMessage.includes('dns error') || errorMessage.includes('Name or service not known')) {
        errorType = 'dns_error';
      } else if (errorMessage.includes('Connection refused') || errorMessage.includes('Connection reset')) {
        errorType = 'connection_refused';
      } else if (errorMessage.includes('timeout') || errorMessage.includes('aborted')) {
        errorType = 'timeout';
      } else if (errorMessage.includes('HTTP 4')) {
        errorType = 'http_client_error';
      } else if (errorMessage.includes('HTTP 5')) {
        errorType = 'http_server_error';
      } else if (errorMessage.includes('certificate') || errorMessage.includes('SSL') || errorMessage.includes('TLS') || errorMessage.includes('UnrecognisedName')) {
        errorType = 'ssl_error';
      }

      console.log(`[site-audit] Site unreachable (${errorType}): ${normalizedUrl}`);

      // Return 200 with error details - the site being unreachable is a valid result
      return new Response(
        JSON.stringify({
          url: normalizedUrl,
          finalUrl: null,
          formPageUrl: null,
          metadata: null,
          forms: [],
          contactForm: null,
          emails: [],
          phones: [],
          scrapedAt: new Date().toISOString(),
          error: errorMessage,
          errorType,
          reachable: false,
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

  } catch (error: unknown) {
    // This is a real server error (e.g., JSON parsing failed)
    console.error('[site-audit] Server error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
