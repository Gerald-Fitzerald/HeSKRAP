import { useState, useCallback, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { normalizeUrl } from '@/lib/url-utils';
import type { MetadataResult, EnrichmentState, ScrapeOptions } from '@/types/metadata';

const BATCH_SIZE = 25;

interface UseEnrichmentProps {
  urls: string[];
  options: ScrapeOptions;
}

export function useEnrichment() {
  const [state, setState] = useState<EnrichmentState>({
    status: 'idle',
    results: [],
    processed: 0,
    total: 0,
    errors: 0,
    startTime: null,
    avgTimeMs: 0,
  });
  
  const abortRef = useRef(false);
  const totalTimeRef = useRef(0);

  const processUrls = useCallback(async ({ urls, options }: UseEnrichmentProps) => {
    abortRef.current = false;
    totalTimeRef.current = 0;
    
    // Normalize URLs
    const normalizedUrls = urls.map(url => normalizeUrl(url, options.addHttps));
    
    setState({
      status: 'processing',
      results: [],
      processed: 0,
      total: normalizedUrls.length,
      errors: 0,
      startTime: Date.now(),
      avgTimeMs: 0,
    });
    
    const allResults: MetadataResult[] = [];
    let errorCount = 0;
    
    // Process in batches
    for (let i = 0; i < normalizedUrls.length; i += BATCH_SIZE) {
      if (abortRef.current) break;
      
      const batch = normalizedUrls.slice(i, i + BATCH_SIZE);
      
      try {
        const { data, error } = await supabase.functions.invoke('scrape-batch', {
          body: {
            urls: batch,
            options: {
              timeoutMs: options.timeoutMs,
              maxRedirects: options.maxRedirects,
            },
          },
        });
        
        if (error) {
          console.error('Batch error:', error);
          // Create error results for this batch
          const errorResults: MetadataResult[] = batch.map(url => ({
            input_url: url,
            normalized_url: url,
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
            error: `batch_error: ${error.message}`,
            note: null,
          }));
          allResults.push(...errorResults);
          errorCount += batch.length;
        } else if (data?.results) {
          allResults.push(...data.results);
          const batchErrors = data.results.filter((r: MetadataResult) => r.error).length;
          errorCount += batchErrors;
          
          // Calculate average time
          const batchTimes = data.results
            .filter((r: MetadataResult) => r.fetch_time_ms)
            .map((r: MetadataResult) => r.fetch_time_ms!);
          if (batchTimes.length > 0) {
            totalTimeRef.current += batchTimes.reduce((a: number, b: number) => a + b, 0);
          }
        }
      } catch (err) {
        console.error('Unexpected error:', err);
        const errorResults: MetadataResult[] = batch.map(url => ({
          input_url: url,
          normalized_url: url,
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
          error: 'unexpected_error',
          note: null,
        }));
        allResults.push(...errorResults);
        errorCount += batch.length;
      }
      
      const processed = Math.min(i + BATCH_SIZE, normalizedUrls.length);
      const avgTimeMs = allResults.length > 0 
        ? totalTimeRef.current / allResults.filter(r => r.fetch_time_ms).length 
        : 0;
      
      setState(prev => ({
        ...prev,
        results: [...allResults],
        processed,
        errors: errorCount,
        avgTimeMs: isNaN(avgTimeMs) ? 0 : avgTimeMs,
      }));
    }
    
    setState(prev => ({
      ...prev,
      status: 'completed',
    }));
    
    return allResults;
  }, []);

  const retryErrors = useCallback(async (options: ScrapeOptions) => {
    const errorUrls = state.results
      .filter(r => r.error)
      .map(r => r.input_url);
    
    if (errorUrls.length === 0) return;
    
    // Keep successful results
    const successfulResults = state.results.filter(r => !r.error);
    
    // Reset state for retry
    setState(prev => ({
      ...prev,
      status: 'processing',
      processed: successfulResults.length,
      total: prev.total,
      errors: 0,
      startTime: Date.now(),
    }));
    
    const retryResults = await processUrls({ urls: errorUrls, options });
    
    // Merge results
    const finalResults = [...successfulResults, ...retryResults];
    const errorCount = finalResults.filter(r => r.error).length;
    
    setState(prev => ({
      ...prev,
      status: 'completed',
      results: finalResults,
      processed: finalResults.length,
      errors: errorCount,
    }));
  }, [state.results, processUrls]);

  const abort = useCallback(() => {
    abortRef.current = true;
  }, []);

  const reset = useCallback(() => {
    abortRef.current = false;
    setState({
      status: 'idle',
      results: [],
      processed: 0,
      total: 0,
      errors: 0,
      startTime: null,
      avgTimeMs: 0,
    });
  }, []);

  return {
    state,
    processUrls,
    retryErrors,
    abort,
    reset,
  };
}
