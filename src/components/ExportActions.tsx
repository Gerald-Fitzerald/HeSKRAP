import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Download, FileSpreadsheet, RotateCcw, ArrowLeft, Database, Trash2, CheckCircle2 } from 'lucide-react';
import { exportToCsv, exportToXlsx } from '@/lib/file-parser';
import { supabase } from '@/integrations/supabase/client';
import type { MetadataResult } from '@/types/metadata';
import { useState } from 'react';
import { useToast } from '@/hooks/use-toast';

interface ExportActionsProps {
  results: MetadataResult[];
  onRetryErrors: () => void;
  onReset: () => void;
  hasErrors: boolean;
  jobId?: string | null;
  totalResults?: number;
  onCleanup?: () => void;
}

export function ExportActions({ results, onRetryErrors, onReset, hasErrors, jobId, totalResults, onCleanup }: ExportActionsProps) {
  const [isExporting, setIsExporting] = useState(false);
  const [isCleaning, setIsCleaning] = useState(false);
  const { toast } = useToast();

  const cleanupJobData = async () => {
    if (!jobId) return;
    
    setIsCleaning(true);
    try {
      await supabase
        .from('enrichment_results')
        .delete()
        .eq('job_id', jobId);
      
      await supabase
        .from('enrichment_jobs')
        .delete()
        .eq('id', jobId);
      
      toast({
        title: 'Données supprimées',
        description: 'Les données ont été effacées de la base',
      });
      
      onCleanup?.();
    } catch (error) {
      console.error('Cleanup error:', error);
    } finally {
      setIsCleaning(false);
    }
  };

  const exportAllFromDB = async (validOnly: boolean = false) => {
    if (!jobId) return validOnly ? results.filter(r => !r.error) : results;
    
    setIsExporting(true);
    try {
      const allResults: MetadataResult[] = [];
      const pageSize = 1000;
      let page = 0;
      let hasMore = true;
      
      while (hasMore) {
        const from = page * pageSize;
        const to = from + pageSize - 1;
        
        let query = supabase
          .from('enrichment_results')
          .select('*')
          .eq('job_id', jobId)
          .range(from, to)
          .order('created_at', { ascending: true });
        
        // Filter for valid only
        if (validOnly) {
          query = query.eq('status', 'success');
        }
        
        const { data, error } = await query;
        
        if (error) throw error;
        
        if (!data || data.length === 0) {
          hasMore = false;
        } else {
          const converted: MetadataResult[] = data.map(r => ({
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
          allResults.push(...converted);
          page++;
          
          if (data.length < pageSize) {
            hasMore = false;
          }
        }
      }
      
      return allResults;
    } finally {
      setIsExporting(false);
    }
  };

  const handleExport = async (format: 'csv' | 'xlsx', validOnly: boolean = false) => {
    try {
      const dataToExport = (totalResults && totalResults > results.length) 
        ? await exportAllFromDB(validOnly) 
        : validOnly 
          ? results.filter(r => !r.error)
          : results;
      
      const data = dataToExport.map(r => ({
        input_url: r.input_url,
        normalized_url: r.normalized_url,
        final_url: r.final_url || '',
        status_code: r.status_code || '',
        fetch_time_ms: r.fetch_time_ms || '',
        title: r.title || '',
        meta_description: r.meta_description || '',
        meta_keywords: r.meta_keywords || '',
        meta_robots: r.meta_robots || '',
        canonical: r.canonical || '',
        og_title: r.og_title || '',
        og_description: r.og_description || '',
        og_image: r.og_image || '',
        twitter_card: r.twitter_card || '',
        twitter_title: r.twitter_title || '',
        twitter_image: r.twitter_image || '',
        error: r.error || '',
        note: r.note || '',
      }));
      
      const timestamp = new Date().toISOString().split('T')[0];
      const suffix = validOnly ? '-valid-only' : '';
      const filename = `metadata-enriched${suffix}-${timestamp}`;
      
      if (format === 'csv') {
        exportToCsv(data, `${filename}.csv`);
      } else {
        exportToXlsx(data, `${filename}.xlsx`);
      }
      
      toast({
        title: 'Export réussi',
        description: `${data.toLocaleString()} lignes exportées${validOnly ? ' (liens valides uniquement)' : ''}`,
      });
      
      if (jobId) {
        await cleanupJobData();
      }
    } catch (error) {
      toast({
        title: 'Erreur d\'export',
        description: 'Impossible d\'exporter les données',
        variant: 'destructive',
      });
    }
  };

  const validCount = results.filter(r => !r.error).length;

  return (
    <Card className="card-shadow">
      <CardContent className="pt-6">
        <div className="flex flex-wrap items-center gap-3">
          {/* Export all */}
          <Button 
            onClick={() => handleExport('csv')}
            className="bg-accent hover:bg-accent/90 text-accent-foreground"
            disabled={isExporting || isCleaning}
          >
            <Download className="w-4 h-4 mr-2" />
            {isExporting ? 'Chargement...' : 'CSV (tout)'}
          </Button>
          
          <Button 
            onClick={() => handleExport('xlsx')}
            variant="outline"
            disabled={isExporting || isCleaning}
          >
            <FileSpreadsheet className="w-4 h-4 mr-2" />
            {isExporting ? 'Chargement...' : 'XLSX (tout)'}
          </Button>

          {/* Export valid only */}
          <Button 
            onClick={() => handleExport('csv', true)}
            variant="default"
            className="bg-green-600 hover:bg-green-700 text-white"
            disabled={isExporting || isCleaning || validCount === 0}
          >
            <CheckCircle2 className="w-4 h-4 mr-2" />
            CSV valides ({validCount})
          </Button>
          
          {totalResults && totalResults > results.length && (
            <span className="text-sm text-muted-foreground flex items-center gap-1">
              <Database className="w-4 h-4" />
              {totalResults.toLocaleString()} en base
            </span>
          )}
          
          {hasErrors && (
            <Button 
              onClick={onRetryErrors}
              variant="outline"
            >
              <RotateCcw className="w-4 h-4 mr-2" />
              Relancer erreurs
            </Button>
          )}
          
          {jobId && (
            <Button 
              onClick={cleanupJobData}
              variant="outline"
              size="sm"
              disabled={isCleaning}
              className="text-destructive hover:text-destructive"
            >
              <Trash2 className="w-4 h-4 mr-2" />
              {isCleaning ? 'Suppression...' : 'Supprimer'}
            </Button>
          )}
          
          <Button 
            onClick={onReset}
            variant="ghost"
            className="ml-auto"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Nouvel import
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}