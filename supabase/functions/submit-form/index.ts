// deno-lint-ignore-file
import { load as cheerioLoad } from "https://esm.sh/cheerio@1.0.0-rc.12";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface FormField {
  name: string;
  value: string;
}

interface SubmitFormRequest {
  url: string; // The page URL containing the form
  formData: FormField[]; // Fields to submit
  formAction?: string; // Optional: override form action URL
  formMethod?: string; // Optional: override form method
}

interface SubmitResult {
  success: boolean;
  status?: number;
  statusText?: string;
  redirectUrl?: string;
  responsePreview?: string;
  error?: string;
  submittedTo?: string;
}

async function fetchPage(url: string, timeoutMs = 15000): Promise<{ html: string; finalUrl: string; cookies: string[] }> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'fr-FR,fr;q=0.9,en;q=0.8',
      },
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const html = await response.text();
    const cookies = response.headers.getSetCookie?.() || [];
    
    return { html, finalUrl: response.url, cookies };
  } catch (error) {
    clearTimeout(timeoutId);
    throw error;
  }
}

function extractHiddenFields(html: string, formIndex = 0): FormField[] {
  const $ = cheerioLoad(html);
  const forms = $('form');
  
  if (forms.length === 0) return [];
  
  const $form = $(forms[formIndex]);
  const hiddenFields: FormField[] = [];
  
  // Extract all hidden fields (CSRF tokens, etc.)
  $form.find('input[type="hidden"]').each((_, el) => {
    const name = $(el).attr('name');
    const value = $(el).attr('value') || '';
    if (name) {
      hiddenFields.push({ name, value });
    }
  });
  
  return hiddenFields;
}

function getFormDetails(html: string, formIndex = 0): { action: string | null; method: string; enctype: string } {
  const $ = cheerioLoad(html);
  const forms = $('form');
  
  if (forms.length === 0) {
    return { action: null, method: 'POST', enctype: 'application/x-www-form-urlencoded' };
  }
  
  const $form = $(forms[formIndex]);
  let action = $form.attr('action') || null;
  
  // Si action est vide, "#", ou "/", chercher un endpoint probable
  if (!action || action === '#' || action === '' || action === '/') {
    // Chercher dans les attributs data-* 
    const dataAction = $form.attr('data-action') || $form.attr('data-url') || $form.attr('data-endpoint');
    if (dataAction) {
      action = dataAction;
    } else {
      // Chercher dans le code JavaScript inline pour des endpoints courants
      const scriptMatches = html.match(/fetch\s*\(\s*['"]([^'"]+)['"]/g) || [];
      const submitEndpoints = ['/submit', '/contact', '/api/contact', '/api/submit', '/send', '/api/send', '/mail', '/api/mail'];
      
      for (const match of scriptMatches) {
        const urlMatch = match.match(/['"]([^'"]+)['"]/);
        if (urlMatch) {
          const url = urlMatch[1];
          if (submitEndpoints.some(ep => url.includes(ep))) {
            action = url;
            console.log(`[getFormDetails] Found JS fetch endpoint: ${action}`);
            break;
          }
        }
      }
      
      // Si toujours pas trouvé, essayer /submit comme fallback pour les formulaires de contact
      if (!action) {
        const hasContactFields = html.includes('email') && (html.includes('message') || html.includes('name'));
        if (hasContactFields) {
          action = '/submit';
          console.log(`[getFormDetails] Using fallback action /submit for contact form`);
        }
      }
    }
  }
  
  console.log(`[getFormDetails] Final form action: "${action}", method: "${$form.attr('method')}"`);
  
  return {
    action,
    method: ($form.attr('method') || 'POST').toUpperCase(),
    enctype: $form.attr('enctype') || 'application/x-www-form-urlencoded',
  };
}

function resolveUrl(base: string, relative: string | null): string {
  if (!relative) return base;
  if (relative.startsWith('http')) return relative;
  
  try {
    return new URL(relative, base).href;
  } catch {
    return base;
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { url, formData, formAction, formMethod } = await req.json() as SubmitFormRequest;

    if (!url) {
      return new Response(
        JSON.stringify({ success: false, error: 'URL is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (!formData || formData.length === 0) {
      return new Response(
        JSON.stringify({ success: false, error: 'Form data is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`[submit-form] Fetching page: ${url}`);

    // Step 1: Fetch the page to get CSRF tokens and form details
    let pageHtml: string;
    let pageUrl: string;
    let cookies: string[] = [];
    
    try {
      const pageResult = await fetchPage(url);
      pageHtml = pageResult.html;
      pageUrl = pageResult.finalUrl;
      cookies = pageResult.cookies;
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Failed to fetch page';
      console.log(`[submit-form] Failed to fetch page: ${errorMsg}`);
      return new Response(
        JSON.stringify({ success: false, error: `Impossible d'accéder au site: ${errorMsg}` }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Step 2: Extract form details and hidden fields
    const formDetails = getFormDetails(pageHtml);
    const hiddenFields = extractHiddenFields(pageHtml);
    
    const submitUrl = resolveUrl(pageUrl, formAction || formDetails.action);
    const method = formMethod || formDetails.method || 'POST';
    
    console.log(`[submit-form] Form action: ${submitUrl}, method: ${method}`);
    console.log(`[submit-form] Found ${hiddenFields.length} hidden fields`);

    // Step 3: Build form data (hidden fields + user data)
    const allFields = [...hiddenFields];
    
    // Add user-provided fields, overwriting hidden fields if same name
    for (const field of formData) {
      const existingIndex = allFields.findIndex(f => f.name === field.name);
      if (existingIndex >= 0) {
        allFields[existingIndex] = field;
      } else {
        allFields.push(field);
      }
    }

    // Step 4: Build request body
    let body: string;
    let contentType: string;
    
    if (formDetails.enctype === 'multipart/form-data') {
      // Use URL-encoded as fallback for multipart (simpler)
      contentType = 'application/x-www-form-urlencoded';
      body = allFields
        .map(f => `${encodeURIComponent(f.name)}=${encodeURIComponent(f.value)}`)
        .join('&');
    } else {
      contentType = 'application/x-www-form-urlencoded';
      body = allFields
        .map(f => `${encodeURIComponent(f.name)}=${encodeURIComponent(f.value)}`)
        .join('&');
    }

    console.log(`[submit-form] Submitting ${allFields.length} fields to ${submitUrl}`);

    // Step 5: Submit the form
    const submitHeaders: HeadersInit = {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      'Content-Type': contentType,
      'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'fr-FR,fr;q=0.9,en;q=0.8',
      'Origin': new URL(pageUrl).origin,
      'Referer': pageUrl,
    };

    // Add cookies if any were set
    if (cookies.length > 0) {
      submitHeaders['Cookie'] = cookies.map(c => c.split(';')[0]).join('; ');
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 30000);

    try {
      const response = await fetch(submitUrl, {
        method,
        headers: submitHeaders,
        body,
        signal: controller.signal,
        redirect: 'follow',
      });

      clearTimeout(timeoutId);

      const responseText = await response.text();
      
      // Check for common success indicators
      const isSuccess = response.ok || 
        response.status === 302 || 
        response.status === 301 ||
        responseText.toLowerCase().includes('merci') ||
        responseText.toLowerCase().includes('thank') ||
        responseText.toLowerCase().includes('succès') ||
        responseText.toLowerCase().includes('success') ||
        responseText.toLowerCase().includes('envoyé') ||
        responseText.toLowerCase().includes('sent');

      console.log(`[submit-form] Response: ${response.status} ${response.statusText}, success indicators: ${isSuccess}`);

      const result: SubmitResult = {
        success: isSuccess,
        status: response.status,
        statusText: response.statusText,
        redirectUrl: response.url !== submitUrl ? response.url : undefined,
        responsePreview: responseText.slice(0, 500),
        submittedTo: submitUrl,
      };

      return new Response(
        JSON.stringify(result),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );

    } catch (submitError) {
      clearTimeout(timeoutId);
      const errorMsg = submitError instanceof Error ? submitError.message : 'Submit failed';
      console.log(`[submit-form] Submit error: ${errorMsg}`);
      
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: `Erreur lors de la soumission: ${errorMsg}`,
          submittedTo: submitUrl,
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

  } catch (error) {
    console.error('[submit-form] Server error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return new Response(
      JSON.stringify({ success: false, error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
