import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import * as cheerio from "https://esm.sh/cheerio@1.0.0-rc.12";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

type MetadataField = 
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

interface ScrapeRequest {
  urls: string[];
  options?: {
    timeoutMs?: number;
    maxRedirects?: number;
    fields?: MetadataField[];
    validOnly?: boolean; // TURBO mode - just check if URL works
  };
}

interface MetadataResult {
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

const USER_AGENT = "MetadataEnricherBot/1.0";
const MAX_BATCH_SIZE = 200;
const DEFAULT_TIMEOUT = 500; // Ultra fast for TURBO
const MAX_REDIRECTS = 0; // No redirects in TURBO
const MAX_CONCURRENT = 100; // Max parallel

async function fetchWithRedirects(
  url: string, 
  timeoutMs: number, 
  maxRedirects: number
): Promise<{ response: Response; finalUrl: string; redirectCount: number }> {
  let currentUrl = url;
  let redirectCount = 0;
  
  while (redirectCount <= maxRedirects) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
    
    try {
      const response = await fetch(currentUrl, {
        headers: { 'User-Agent': USER_AGENT },
        signal: controller.signal,
        redirect: 'manual',
      });
      
      clearTimeout(timeoutId);
      
      if ([301, 302, 303, 307, 308].includes(response.status)) {
        if (redirectCount >= maxRedirects) {
          return { response, finalUrl: currentUrl, redirectCount };
        }
        const location = response.headers.get('location');
        if (!location) {
          return { response, finalUrl: currentUrl, redirectCount };
        }
        currentUrl = new URL(location, currentUrl).toString();
        redirectCount++;
        continue;
      }
      
      return { response, finalUrl: currentUrl, redirectCount };
    } catch (error) {
      clearTimeout(timeoutId);
      throw error;
    }
  }
  
  throw new Error(`Too many redirects`);
}

async function scrapeUrl(
  inputUrl: string,
  options: { 
    timeoutMs: number; 
    maxRedirects: number;
    fields?: MetadataField[];
    validOnly?: boolean;
  }
): Promise<MetadataResult> {
  const startTime = Date.now();
  const result: MetadataResult = {
    input_url: inputUrl,
    normalized_url: inputUrl,
    final_url: null,
    status_code: null,
    fetch_time_ms: null,
    title: null,
    meta_description: null,
    meta_keywords: null,
    meta_robots: null,
    canonical: null,
    og_title: null,
    og_description: null,
    og_image: null,
    twitter_card: null,
    twitter_title: null,
    twitter_image: null,
    error: null,
    note: null,
  };

  // Validate URL
  try {
    const parsed = new URL(inputUrl);
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      result.error = 'invalid_protocol';
      result.fetch_time_ms = Date.now() - startTime;
      return result;
    }
  } catch {
    result.error = 'invalid_url';
    result.fetch_time_ms = Date.now() - startTime;
    return result;
  }

  try {
    const { response, finalUrl } = await fetchWithRedirects(
      inputUrl,
      options.timeoutMs,
      options.maxRedirects
    );
    
    result.final_url = finalUrl;
    result.status_code = response.status;
    result.fetch_time_ms = Date.now() - startTime;
    
    // TURBO mode: just check if URL is valid, no parsing
    if (options.validOnly) {
      if (!response.ok) {
        result.error = `${response.status}`;
      }
      return result;
    }
    
    const contentType = response.headers.get('content-type') || '';
    if (!contentType.includes('text/html')) {
      result.note = 'non-html';
      return result;
    }
    
    if (!response.ok) {
      result.error = `${response.status}`;
      return result;
    }
    
    // Read only first 20KB for speed
    const reader = response.body?.getReader();
    let html = '';
    if (reader) {
      const decoder = new TextDecoder();
      let bytes = 0;
      while (bytes < 20000) {
        const { done, value } = await reader.read();
        if (done) break;
        html += decoder.decode(value, { stream: true });
        bytes += value?.length || 0;
      }
      reader.cancel();
    }
    
    const $ = cheerio.load(html);
    const fields = options.fields || [];
    const extractAll = fields.length === 0;
    
    // Extract only requested fields
    if (extractAll || fields.includes('title')) {
      result.title = $('title').first().text().trim() || null;
    }
    if (extractAll || fields.includes('meta_description')) {
      result.meta_description = $('meta[name="description"]').attr('content')?.trim() || null;
    }
    if (extractAll || fields.includes('meta_keywords')) {
      result.meta_keywords = $('meta[name="keywords"]').attr('content')?.trim() || null;
    }
    if (extractAll || fields.includes('meta_robots')) {
      result.meta_robots = $('meta[name="robots"]').attr('content')?.trim() || null;
    }
    if (extractAll || fields.includes('canonical')) {
      result.canonical = $('link[rel="canonical"]').attr('href')?.trim() || null;
    }
    if (extractAll || fields.includes('og_title')) {
      result.og_title = $('meta[property="og:title"]').attr('content')?.trim() || null;
    }
    if (extractAll || fields.includes('og_description')) {
      result.og_description = $('meta[property="og:description"]').attr('content')?.trim() || null;
    }
    if (extractAll || fields.includes('og_image')) {
      result.og_image = $('meta[property="og:image"]').attr('content')?.trim() || null;
    }
    if (extractAll || fields.includes('twitter_card')) {
      result.twitter_card = $('meta[name="twitter:card"]').attr('content')?.trim() || null;
    }
    if (extractAll || fields.includes('twitter_title')) {
      result.twitter_title = $('meta[name="twitter:title"]').attr('content')?.trim() || null;
    }
    if (extractAll || fields.includes('twitter_image')) {
      result.twitter_image = $('meta[name="twitter:image"]').attr('content')?.trim() || null;
    }
    
  } catch (error) {
    result.fetch_time_ms = Date.now() - startTime;
    if (error instanceof Error) {
      if (error.name === 'AbortError') {
        result.error = 'timeout';
      } else {
        result.error = 'fetch_error';
      }
    } else {
      result.error = 'unknown';
    }
  }
  
  return result;
}

async function processBatch(
  urls: string[],
  options: { 
    timeoutMs: number; 
    maxRedirects: number;
    fields?: MetadataField[];
    validOnly?: boolean;
  }
): Promise<MetadataResult[]> {
  const results: MetadataResult[] = [];
  const chunks: string[][] = [];
  
  for (let i = 0; i < urls.length; i += MAX_CONCURRENT) {
    chunks.push(urls.slice(i, i + MAX_CONCURRENT));
  }
  
  for (const chunk of chunks) {
    const chunkResults = await Promise.all(
      chunk.map(url => scrapeUrl(url, options))
    );
    results.push(...chunkResults);
  }
  
  return results;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { urls, options }: ScrapeRequest = await req.json();
    
    if (!urls || !Array.isArray(urls)) {
      return new Response(
        JSON.stringify({ error: 'urls must be an array' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    
    if (urls.length > MAX_BATCH_SIZE) {
      return new Response(
        JSON.stringify({ error: `Batch size exceeds maximum of ${MAX_BATCH_SIZE}` }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    
    const validOnly = options?.validOnly || false;
    console.log(`Processing ${urls.length} URLs (TURBO: ${validOnly})`);
    
    const results = await processBatch(urls, {
      timeoutMs: options?.timeoutMs || DEFAULT_TIMEOUT,
      maxRedirects: options?.maxRedirects ?? MAX_REDIRECTS,
      fields: options?.fields,
      validOnly,
    });
    
    console.log(`Done: ${results.filter(r => !r.error).length} OK, ${results.filter(r => r.error).length} errors`);
    
    return new Response(
      JSON.stringify({ results }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
    
  } catch (error) {
    console.error('Error:', error);
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
