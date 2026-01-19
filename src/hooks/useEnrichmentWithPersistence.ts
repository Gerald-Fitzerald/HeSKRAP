import { useState, useCallback, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { normalizeUrl } from '@/lib/url-utils';
import type { MetadataResult, EnrichmentState, ScrapeOptions, EnrichmentConfig, MetadataField } from '@/types/metadata';

const BATCH_SIZE = 200; // More URLs per call in TURBO mode
const DB_BATCH_SIZE = 1000;
const PARALLEL_BATCHES = 10; // 10 parallel = 2000 URLs/cycle in TURBO

interface UseEnrichmentProps {
  urls: string[];
  options: ScrapeOptions;
  config: EnrichmentConfig;
}

interface JobInfo {
  id: string;
  status: string;
  total_urls: number;
  processed_urls: number;
  successful_urls: number;
  failed_urls: number;
}

export function useEnrichmentWithPersistence() {
  const [state, setState] = useState<EnrichmentState>({
    status: 'idle',
    results: [],
    processed: 0,
    total: 0,
    errors: 0,
    startTime: null,
    avgTimeMs: 0,
  });
  
  const [jobId, setJobId] = useState<string | null>(null);
  const [resultsPage, setResultsPage] = useState(1);
  const [totalResults, setTotalResults] = useState(0);
  
  const abortRef = useRef(false);
  const totalTimeRef = useRef(0);
  const processedCountRef = useRef(0);

  const createJob = useCallback(async (totalUrls: number, options: ScrapeOptions): Promise<string> => {
    const jobData = {
      status: 'pending' as const,
      total_urls: totalUrls,
      processed_urls: 0,
      successful_urls: 0,
      failed_urls: 0,
      options: JSON.parse(JSON.stringify(options)),
    };
    
    const { data, error } = await supabase
      .from('enrichment_jobs')
      .insert([jobData])
      .select('id')
      .single();
    
    if (error) throw error;
    return data.id;
  }, []);

  const updateJobStatus = useCallback(async (
    id: string, 
    status: string, 
    processed: number, 
    successful: number, 
    failed: number
  ) => {
    await supabase
      .from('enrichment_jobs')
      .update({
        status,
        processed_urls: processed,
        successful_urls: successful,
        failed_urls: failed,
      })
      .eq('id', id);
  }, []);

  const saveResultsBatch = useCallback(async (id: string, results: MetadataResult[]) => {
    const dbResults = results.map(r => ({
      job_id: id,
      url: r.input_url,
      final_url: r.final_url,
      status: r.error ? 'error' : 'success',
      error: r.error,
      title: r.title,
      description: r.meta_description,
      meta_keywords: r.meta_keywords,
      robots: r.meta_robots,
      canonical: r.canonical,
      og_title: r.og_title,
      og_description: r.og_description,
      og_image: r.og_image,
      og_url: null,
      og_type: null,
      og_site_name: null,
      twitter_card: r.twitter_card,
      twitter_title: r.twitter_title,
      twitter_description: null,
      twitter_image: r.twitter_image,
      twitter_site: null,
      redirect_count: 0,
      scrape_time_ms: r.fetch_time_ms,
    }));

    const { error } = await supabase
      .from('enrichment_results')
      .insert(dbResults);
    
    if (error) {
      console.error('Error saving results batch:', error);
    }
  }, []);

  const loadResults = useCallback(async (id: string, page: number = 1, pageSize: number = 100) => {
    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;

    const { data, error, count } = await supabase
      .from('enrichment_results')
      .select('*', { count: 'exact' })
      .eq('job_id', id)
      .range(from, to)
      .order('created_at', { ascending: true });

    if (error) throw error;
    
    const results: MetadataResult[] = (data || []).map(r => ({
      input_url: r.url,
      normalized_url: r.url,
      final_url: r.final_url,
      status_code: r.status === 'success' ? 200 : null,
      fetch_time_ms: r.scrape_time_ms,
      title: r.title,
      meta_description: r.description,
      meta_keywords: r.meta_keywords,
      meta_robots: r.robots,
      canonical: r.canonical,
      og_title: r.og_title,
      og_description: r.og_description,
      og_image: r.og_image,
      twitter_card: r.twitter_card,
      twitter_title: r.twitter_title,
      twitter_image: r.twitter_image,
      error: r.error,
      note: null,
    }));

    return { results, total: count || 0 };
  }, []);

  const processUrls = useCallback(async ({ urls, options, config }: UseEnrichmentProps) => {
    abortRef.current = false;
    totalTimeRef.current = 0;
    processedCountRef.current = 0;
    
    const normalizedUrls = urls.map(url => normalizeUrl(url, options.addHttps));
    
    const newJobId = await createJob(normalizedUrls.length, options);
    setJobId(newJobId);
    
    setState({
      status: 'processing',
      results: [],
      processed: 0,
      total: normalizedUrls.length,
      errors: 0,
      startTime: Date.now(),
      avgTimeMs: 0,
    });

    await updateJobStatus(newJobId, 'processing', 0, 0, 0);
    
    let successCount = 0;
    let errorCount = 0;
    const pendingResults: MetadataResult[] = [];
    
    // Adjust batch sizes based on mode
    const batchSize = config.validOnly ? BATCH_SIZE : 150;
    const parallelBatches = config.validOnly ? PARALLEL_BATCHES : 8;
    
    const processSingleBatch = async (batch: string[]): Promise<MetadataResult[]> => {
      try {
        const { data, error } = await supabase.functions.invoke('scrape-batch', {
          body: {
            urls: batch,
            options: {
              timeoutMs: config.validOnly ? 500 : options.timeoutMs,
              maxRedirects: config.validOnly ? 0 : options.maxRedirects,
              fields: config.fields,
              validOnly: config.validOnly,
            },
          },
        });
        
        if (error) {
          console.error('Batch error:', error);
          return batch.map(url => ({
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
        } else if (data?.results) {
          return data.results;
        }
        return [];
      } catch (err) {
        console.error('Unexpected error:', err);
        return batch.map(url => ({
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
      }
    };
    
    const parallelBatchSize = batchSize * parallelBatches;
    
    for (let i = 0; i < normalizedUrls.length; i += parallelBatchSize) {
      if (abortRef.current) {
        await updateJobStatus(newJobId, 'aborted', processedCountRef.current, successCount, errorCount);
        break;
      }
      
      const batchPromises: Promise<MetadataResult[]>[] = [];
      for (let j = 0; j < parallelBatches && (i + j * batchSize) < normalizedUrls.length; j++) {
        const start = i + j * batchSize;
        const batch = normalizedUrls.slice(start, start + batchSize);
        if (batch.length > 0) {
          batchPromises.push(processSingleBatch(batch));
        }
      }
      
      const batchResults = await Promise.all(batchPromises);
      
      for (const results of batchResults) {
        pendingResults.push(...results);
        const batchErrors = results.filter((r: MetadataResult) => r.error).length;
        const batchSuccess = results.length - batchErrors;
        successCount += batchSuccess;
        errorCount += batchErrors;
        
        const batchTimes = results
          .filter((r: MetadataResult) => r.fetch_time_ms)
          .map((r: MetadataResult) => r.fetch_time_ms!);
        if (batchTimes.length > 0) {
          totalTimeRef.current += batchTimes.reduce((a: number, b: number) => a + b, 0);
        }
      }
      
      if (pendingResults.length >= DB_BATCH_SIZE) {
        await saveResultsBatch(newJobId, pendingResults);
        pendingResults.length = 0;
      }
      
      processedCountRef.current = Math.min(i + parallelBatchSize, normalizedUrls.length);
      const avgTimeMs = successCount > 0 
        ? totalTimeRef.current / successCount
        : 0;
      
      await updateJobStatus(newJobId, 'processing', processedCountRef.current, successCount, errorCount);
      
      if (processedCountRef.current % 500 === 0 || processedCountRef.current >= normalizedUrls.length) {
        if (pendingResults.length > 0) {
          await saveResultsBatch(newJobId, pendingResults);
          pendingResults.length = 0;
        }
        try {
          const { results: partialResults, total } = await loadResults(newJobId, 1, 100);
          setTotalResults(total);
          setState(prev => ({
            ...prev,
            processed: processedCountRef.current,
            errors: errorCount,
            avgTimeMs: isNaN(avgTimeMs) ? 0 : avgTimeMs,
            results: partialResults,
          }));
        } catch (loadErr) {
          console.error('Error loading partial results:', loadErr);
        }
      } else {
        setState(prev => ({
          ...prev,
          processed: processedCountRef.current,
          errors: errorCount,
          avgTimeMs: isNaN(avgTimeMs) ? 0 : avgTimeMs,
        }));
      }
    }
    
    if (pendingResults.length > 0) {
      await saveResultsBatch(newJobId, pendingResults);
    }
    
    if (!abortRef.current) {
      await updateJobStatus(newJobId, 'completed', normalizedUrls.length, successCount, errorCount);
    }
    
    const { results: loadedResults, total } = await loadResults(newJobId, 1, 100);
    setTotalResults(total);
    
    setState(prev => ({
      ...prev,
      status: 'completed',
      results: loadedResults,
    }));
    
    return loadedResults;
  }, [createJob, updateJobStatus, saveResultsBatch, loadResults]);

  const loadMoreResults = useCallback(async (page: number) => {
    if (!jobId) return;
    
    setResultsPage(page);
    const { results, total } = await loadResults(jobId, page, 100);
    setTotalResults(total);
    setState(prev => ({
      ...prev,
      results,
    }));
  }, [jobId, loadResults]);

  const abort = useCallback(async () => {
    abortRef.current = true;
    if (jobId) {
      await updateJobStatus(jobId, 'aborted', processedCountRef.current, 0, 0);
    }
  }, [jobId, updateJobStatus]);

  const reset = useCallback(() => {
    abortRef.current = false;
    setJobId(null);
    setResultsPage(1);
    setTotalResults(0);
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

  const resumeJob = useCallback(async (id: string) => {
    const { data: job, error } = await supabase
      .from('enrichment_jobs')
      .select('*')
      .eq('id', id)
      .single();
    
    if (error || !job) {
      console.error('Failed to resume job:', error);
      return;
    }
    
    setJobId(id);
    
    const { results, total } = await loadResults(id, 1, 100);
    setTotalResults(total);
    
    setState({
      status: job.status === 'completed' ? 'completed' : 'processing',
      results,
      processed: job.processed_urls,
      total: job.total_urls,
      errors: job.failed_urls,
      startTime: new Date(job.created_at).getTime(),
      avgTimeMs: 0,
    });
  }, [loadResults]);

  return {
    state,
    jobId,
    resultsPage,
    totalResults,
    processUrls,
    loadMoreResults,
    abort,
    reset,
    resumeJob,
  };
}
