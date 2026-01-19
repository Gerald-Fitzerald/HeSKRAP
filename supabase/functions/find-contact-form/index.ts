import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import * as cheerio from "https://esm.sh/cheerio@1.0.0-rc.12";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Common contact page paths to check
const CONTACT_PATHS = [
  '/contact',
  '/contact/',
  '/contactez-nous',
  '/contactez-nous/',
  '/nous-contacter',
  '/nous-contacter/',
  '/contact-us',
  '/contact-us/',
  '/get-in-touch',
  '/get-in-touch/',
  '/support',
  '/support/',
  '/aide',
  '/help',
  '/enquiry',
  '/inquiry',
  '/feedback',
  '/message',
  '/write-to-us',
  '/reach-us',
  // French variations
  '/formulaire-contact',
  '/formulaire',
  '/demande-contact',
  '/demande',
  '/envoyer-message',
  // Common CMS paths
  '/pages/contact',
  '/page/contact',
  '/fr/contact',
  '/en/contact',
];

// Patterns to find contact links in page content
const CONTACT_LINK_PATTERNS = [
  /contact/i,
  /contactez/i,
  /nous-contacter/i,
  /get-in-touch/i,
  /support/i,
  /aide/i,
  /help/i,
  /enquiry/i,
  /feedback/i,
];

interface ContactPageResult {
  url: string;
  status: 'found' | 'no-form' | 'error';
  formCount: number;
  hasContactForm: boolean;
  confidence: number;
  error?: string;
}

interface FindContactFormResult {
  baseUrl: string;
  scannedPages: number;
  contactPages: ContactPageResult[];
  bestMatch: ContactPageResult | null;
  discoveredLinks: string[];
}

async function fetchPage(url: string, timeout = 8000): Promise<{ html: string; status: number } | null> {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeout);

    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; FormInspector/1.0)',
        'Accept': 'text/html,application/xhtml+xml',
        'Accept-Language': 'fr-FR,fr;q=0.9,en;q=0.8',
      },
      redirect: 'follow',
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      return { html: '', status: response.status };
    }

    const contentType = response.headers.get('content-type') || '';
    if (!contentType.includes('text/html')) {
      return null;
    }

    const html = await response.text();
    return { html, status: response.status };
  } catch (e: unknown) {
    const errorMessage = e instanceof Error ? e.message : 'Unknown error';
    console.error(`[find-contact-form] Error fetching ${url}:`, errorMessage);
    return null;
  }
}

function analyzePageForContactForm(html: string, url: string): { formCount: number; hasContactForm: boolean; confidence: number } {
  const $ = cheerio.load(html);
  const forms = $('form');
  
  let formCount = 0;
  let hasContactForm = false;
  let maxConfidence = 0;

  forms.each((_, form) => {
    const $form = $(form);
    
    // Skip hidden forms
    if ($form.css('display') === 'none' || $form.attr('aria-hidden') === 'true') {
      return;
    }

    formCount++;
    
    // Analyze form to determine if it's a contact form
    let confidence = 0;
    
    const formHtml = $form.html()?.toLowerCase() || '';
    const formAction = ($form.attr('action') || '').toLowerCase();
    const formId = ($form.attr('id') || '').toLowerCase();
    const formClass = ($form.attr('class') || '').toLowerCase();
    
    // Check form attributes for contact indicators
    if (/contact|message|enquiry|feedback/.test(formAction)) confidence += 30;
    if (/contact|message|enquiry|feedback/.test(formId)) confidence += 25;
    if (/contact|message|enquiry|feedback/.test(formClass)) confidence += 20;
    
    // Check for typical contact form fields
    const hasEmail = $form.find('input[type="email"], input[name*="email"], input[name*="mail"]').length > 0;
    const hasName = $form.find('input[name*="name"], input[name*="nom"], input[name*="prenom"]').length > 0;
    const hasPhone = $form.find('input[type="tel"], input[name*="phone"], input[name*="tel"]').length > 0;
    const hasMessage = $form.find('textarea').length > 0;
    const hasSubject = $form.find('input[name*="subject"], input[name*="sujet"], select[name*="subject"]').length > 0;
    
    if (hasEmail) confidence += 25;
    if (hasName) confidence += 15;
    if (hasPhone) confidence += 10;
    if (hasMessage) confidence += 30;
    if (hasSubject) confidence += 15;
    
    // Check for contact-related text in form
    if (/message|votre message|your message/.test(formHtml)) confidence += 15;
    if (/envoyer|send|submit|contacter|contact/.test(formHtml)) confidence += 10;
    
    // A form with email + message is very likely a contact form
    if (hasEmail && hasMessage) confidence += 20;
    
    // Check it's not a search, login, or newsletter form
    const isSearch = $form.find('input[type="search"], input[name*="search"], input[name*="q"]').length > 0 && !hasMessage;
    const isLogin = $form.find('input[type="password"]').length > 0;
    const isNewsletter = ($form.find('input').length <= 2 && hasEmail && !hasMessage);
    
    if (isSearch) confidence -= 50;
    if (isLogin) confidence -= 50;
    if (isNewsletter) confidence -= 30;
    
    if (confidence > maxConfidence) {
      maxConfidence = confidence;
    }
    
    if (confidence >= 50) {
      hasContactForm = true;
    }
  });

  return { formCount, hasContactForm, confidence: maxConfidence };
}

function extractContactLinks(html: string, baseUrl: string): string[] {
  const $ = cheerio.load(html);
  const links: string[] = [];
  const baseUrlObj = new URL(baseUrl);
  
  $('a[href]').each((_, el) => {
    const href = $(el).attr('href') || '';
    const text = $(el).text().toLowerCase();
    
    // Check if link text or href suggests contact page
    const isContactLink = CONTACT_LINK_PATTERNS.some(pattern => 
      pattern.test(href) || pattern.test(text)
    );
    
    if (isContactLink) {
      try {
        const absoluteUrl = new URL(href, baseUrl);
        // Only include links from same domain
        if (absoluteUrl.hostname === baseUrlObj.hostname) {
          const fullUrl = absoluteUrl.href;
          if (!links.includes(fullUrl)) {
            links.push(fullUrl);
          }
        }
      } catch {
        // Invalid URL, skip
      }
    }
  });
  
  return links.slice(0, 10); // Limit to 10 discovered links
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { url } = await req.json();
    
    if (!url) {
      return new Response(
        JSON.stringify({ error: 'URL is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Normalize base URL
    let baseUrl: string;
    try {
      const urlObj = new URL(url.startsWith('http') ? url : `https://${url}`);
      baseUrl = `${urlObj.protocol}//${urlObj.hostname}`;
    } catch {
      return new Response(
        JSON.stringify({ error: 'Invalid URL format' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`[find-contact-form] Scanning ${baseUrl} for contact forms`);

    const result: FindContactFormResult = {
      baseUrl,
      scannedPages: 0,
      contactPages: [],
      bestMatch: null,
      discoveredLinks: [],
    };

    // First, fetch the homepage to discover contact links
    const homepageResult = await fetchPage(baseUrl);
    if (homepageResult?.html) {
      result.discoveredLinks = extractContactLinks(homepageResult.html, baseUrl);
    }

    // Build list of URLs to check
    const urlsToCheck = new Set<string>();
    
    // Add common paths
    for (const path of CONTACT_PATHS) {
      urlsToCheck.add(baseUrl + path);
    }
    
    // Add discovered links
    for (const link of result.discoveredLinks) {
      urlsToCheck.add(link);
    }

    // Check each URL (limit to 15 to avoid too many requests)
    const urlsArray = Array.from(urlsToCheck).slice(0, 15);
    
    for (const checkUrl of urlsArray) {
      const pageResult = await fetchPage(checkUrl);
      result.scannedPages++;
      
      if (!pageResult) {
        continue;
      }
      
      if (pageResult.status !== 200) {
        continue;
      }
      
      const analysis = analyzePageForContactForm(pageResult.html, checkUrl);
      
      if (analysis.formCount > 0) {
        const contactPage: ContactPageResult = {
          url: checkUrl,
          status: analysis.hasContactForm ? 'found' : 'no-form',
          formCount: analysis.formCount,
          hasContactForm: analysis.hasContactForm,
          confidence: analysis.confidence,
        };
        
        result.contactPages.push(contactPage);
        
        if (analysis.hasContactForm) {
          if (!result.bestMatch || analysis.confidence > result.bestMatch.confidence) {
            result.bestMatch = contactPage;
          }
        }
      }
    }

    // Sort by confidence
    result.contactPages.sort((a, b) => b.confidence - a.confidence);

    console.log(`[find-contact-form] Scanned ${result.scannedPages} pages, found ${result.contactPages.length} with forms`);

    return new Response(
      JSON.stringify(result),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error: unknown) {
    console.error('[find-contact-form] Error:', error);
    const errorMessage = error instanceof Error ? error.message : 'An error occurred';
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
