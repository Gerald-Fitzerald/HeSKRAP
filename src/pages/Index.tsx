import { useState, useCallback } from 'react';
import { FileUploader } from '@/components/FileUploader';
import { DataPreview } from '@/components/DataPreview';
import { PastedUrlsPreview } from '@/components/PastedUrlsPreview';
import { EnrichmentOptions } from '@/components/EnrichmentOptions';
import { ProgressStats } from '@/components/ProgressStats';
import { ResultsTable } from '@/components/ResultsTable';
import { ExportActions } from '@/components/ExportActions';
import { FormInspectorPanel } from '@/components/FormInspector/FormInspectorPanel';
import { SiteAuditPanel } from '@/components/SiteAudit';
import { AutoFillPanel } from '@/components/AutoFill';
import { CampaignWorkflow } from '@/components/Campaign';
import { CsvSplitterPanel } from '@/components/CsvSplitter';
import { parseFile } from '@/lib/file-parser';
import { detectUrlColumn } from '@/lib/url-utils';
import { useEnrichmentWithPersistence } from '@/hooks/useEnrichmentWithPersistence';
import { useToast } from '@/hooks/use-toast';
import { Globe, Database, Zap, FileCode, Search, Rocket, Scissors } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { ParsedFileData, EnrichmentConfig } from '@/types/metadata';
import { DEFAULT_CONFIG } from '@/types/metadata';

type AppStep = 'upload' | 'configure' | 'processing' | 'results';

const Index = () => {
  const [step, setStep] = useState<AppStep>('upload');
  const [fileData, setFileData] = useState<ParsedFileData | null>(null);
  const [pastedUrls, setPastedUrls] = useState<string[] | null>(null);
  const [selectedColumn, setSelectedColumn] = useState(0);
  const [addHttps, setAddHttps] = useState(true);
  const [maxRows, setMaxRows] = useState(500000);
  const [isLoading, setIsLoading] = useState(false);
  const [enrichmentConfig, setEnrichmentConfig] = useState<EnrichmentConfig>(DEFAULT_CONFIG);
  
  const { state, processUrls, loadMoreResults, reset, jobId, totalResults, resultsPage } = useEnrichmentWithPersistence();
  const { toast } = useToast();

  const handleFileSelect = useCallback(async (file: File) => {
    setIsLoading(true);
    try {
      const data = await parseFile(file);
      setFileData(data);
      setPastedUrls(null);
      setSelectedColumn(detectUrlColumn(data.headers));
      setMaxRows(Math.min(500000, data.rows.length));
      setStep('configure');
      toast({
        title: 'Fichier importé',
        description: `${data.rows.length.toLocaleString()} lignes détectées`,
      });
    } catch (error) {
      toast({
        title: 'Erreur d\'import',
        description: error instanceof Error ? error.message : 'Impossible de lire le fichier',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  const handlePasteData = useCallback((urls: string[]) => {
    setPastedUrls(urls);
    setFileData(null);
    setMaxRows(Math.min(500000, urls.length));
    setStep('configure');
    toast({
      title: 'URLs importées',
      description: `${urls.length.toLocaleString()} URLs détectées`,
    });
  }, [toast]);

  const handleStart = useCallback(async () => {
    let urls: string[];
    
    if (pastedUrls) {
      urls = pastedUrls.slice(0, maxRows);
    } else if (fileData) {
      urls = fileData.rows
        .slice(0, maxRows)
        .map(row => row[selectedColumn])
        .filter(url => url && url.trim());
    } else {
      return;
    }
    
    if (urls.length === 0) {
      toast({
        title: 'Aucune URL',
        description: 'La colonne sélectionnée ne contient pas d\'URLs valides',
        variant: 'destructive',
      });
      return;
    }
    
    setStep('processing');
    
    await processUrls({
      urls,
      options: {
        timeoutMs: enrichmentConfig.validOnly ? 500 : 1000, // Even faster timeout for TURBO
        maxRedirects: enrichmentConfig.validOnly ? 0 : 1, // No redirects in TURBO
        addHttps,
      },
      config: enrichmentConfig,
    });
    
    setStep('results');
  }, [fileData, pastedUrls, maxRows, selectedColumn, addHttps, processUrls, toast, enrichmentConfig]);

  const handleRetryErrors = useCallback(() => {
    toast({
      title: 'Info',
      description: 'Pour réessayer les erreurs, relancez un nouveau traitement',
    });
  }, [toast]);

  const handleReset = useCallback(() => {
    reset();
    setFileData(null);
    setPastedUrls(null);
    setEnrichmentConfig(DEFAULT_CONFIG);
    setStep('upload');
  }, [reset]);

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b bg-card">
        <div className="container py-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-primary flex items-center justify-center">
              <Globe className="w-5 h-5 text-primary-foreground" />
            </div>
            <div>
              <h1 className="text-xl font-semibold text-foreground">Metadata Enricher</h1>
              <p className="text-sm text-muted-foreground">Extrayez les métadonnées SEO & social de vos URLs</p>
            </div>
          </div>
        </div>
      </header>

      <main className="container py-8">
        <Tabs defaultValue="campaign" className="w-full">
          <TabsList className="mb-6">
            <TabsTrigger value="campaign" className="flex items-center gap-2">
              <Rocket className="h-4 w-4" />
              Campagne
            </TabsTrigger>
            <TabsTrigger value="enricher" className="flex items-center gap-2">
              <Globe className="h-4 w-4" />
              Metadata
            </TabsTrigger>
            <TabsTrigger value="form-inspector" className="flex items-center gap-2">
              <FileCode className="h-4 w-4" />
              Forms
            </TabsTrigger>
            <TabsTrigger value="site-audit" className="flex items-center gap-2">
              <Search className="h-4 w-4" />
              Audit
            </TabsTrigger>
            <TabsTrigger value="csv-splitter" className="flex items-center gap-2">
              <Scissors className="h-4 w-4" />
              Découper CSV
            </TabsTrigger>
          </TabsList>

          <TabsContent value="campaign">
            <div className="max-w-3xl mx-auto space-y-6">
              <div className="text-center space-y-2">
                <h2 className="text-2xl font-semibold">Campagne de prospection</h2>
                <p className="text-muted-foreground">
                  Workflow complet : profil → import URLs → analyse → remplissage automatique
                </p>
              </div>
              <CampaignWorkflow />
            </div>
          </TabsContent>

          <TabsContent value="enricher">
            {/* Upload Step */}
            {step === 'upload' && (
              <div className="max-w-2xl mx-auto space-y-8 animate-slide-up">
                <div className="text-center space-y-2">
                  <h2 className="text-2xl font-semibold">Importez vos données</h2>
                  <p className="text-muted-foreground">
                    Uploadez un fichier ou collez directement vos URLs
                  </p>
                </div>
                
                <FileUploader onFileSelect={handleFileSelect} onPasteData={handlePasteData} isLoading={isLoading} />
                
                {/* Features */}
                <div className="grid grid-cols-3 gap-4 pt-4">
                  <div className="text-center p-4">
                    <div className="w-12 h-12 mx-auto rounded-full bg-accent/10 flex items-center justify-center mb-3">
                      <Database className="w-6 h-6 text-accent" />
                    </div>
                    <h3 className="font-medium text-sm">Métadonnées SEO</h3>
                    <p className="text-xs text-muted-foreground mt-1">Title, description, robots, canonical</p>
                  </div>
                  <div className="text-center p-4">
                    <div className="w-12 h-12 mx-auto rounded-full bg-accent/10 flex items-center justify-center mb-3">
                      <Globe className="w-6 h-6 text-accent" />
                    </div>
                    <h3 className="font-medium text-sm">OpenGraph & Twitter</h3>
                    <p className="text-xs text-muted-foreground mt-1">OG title, image, Twitter cards</p>
                  </div>
                  <div className="text-center p-4">
                  <div className="w-12 h-12 mx-auto rounded-full bg-accent/10 flex items-center justify-center mb-3">
                      <Zap className="w-6 h-6 text-accent" />
                    </div>
                    <h3 className="font-medium text-sm">Mode TURBO</h3>
                    <p className="text-xs text-muted-foreground mt-1">10 000 URLs en 1 minute</p>
                  </div>
                </div>
              </div>
            )}

            {/* Configure Step - File Mode */}
            {step === 'configure' && fileData && (
              <div className="space-y-6 animate-slide-up">
                <DataPreview data={fileData} selectedColumn={selectedColumn} />
                <div className="max-w-md">
                  <EnrichmentOptions
                    data={fileData}
                    selectedColumn={selectedColumn}
                    onColumnChange={setSelectedColumn}
                    addHttps={addHttps}
                    onAddHttpsChange={setAddHttps}
                    maxRows={maxRows}
                    onMaxRowsChange={setMaxRows}
                    onStart={handleStart}
                    config={enrichmentConfig}
                    onConfigChange={setEnrichmentConfig}
                  />
                </div>
              </div>
            )}

            {/* Configure Step - Paste Mode */}
            {step === 'configure' && pastedUrls && (
              <div className="space-y-6 animate-slide-up">
                <PastedUrlsPreview urls={pastedUrls} />
                <div className="max-w-md">
                  <EnrichmentOptions
                    pastedUrls={pastedUrls}
                    addHttps={addHttps}
                    onAddHttpsChange={setAddHttps}
                    maxRows={maxRows}
                    onMaxRowsChange={setMaxRows}
                    onStart={handleStart}
                    config={enrichmentConfig}
                    onConfigChange={setEnrichmentConfig}
                  />
                </div>
              </div>
            )}

            {/* Processing & Results */}
            {(step === 'processing' || step === 'results') && (
              <div className="space-y-6 animate-slide-up">
                <ProgressStats state={state} />
                
                {state.results.length > 0 && (
                  <>
                    <ExportActions
                      results={state.results}
                      onRetryErrors={handleRetryErrors}
                      onReset={handleReset}
                      hasErrors={state.errors > 0}
                      jobId={jobId || undefined}
                      totalResults={totalResults}
                      onCleanup={handleReset}
                    />
                    <ResultsTable 
                      results={state.results} 
                      onPageChange={loadMoreResults}
                      currentPage={resultsPage}
                      totalResults={totalResults}
                      jobId={jobId || undefined}
                    />
                  </>
                )}
              </div>
            )}
          </TabsContent>

          <TabsContent value="form-inspector">
            <div className="max-w-2xl mx-auto">
              <FormInspectorPanel />
            </div>
          </TabsContent>

          <TabsContent value="site-audit">
            <div className="max-w-2xl mx-auto space-y-6">
              <div className="text-center space-y-2">
                <h2 className="text-2xl font-semibold">Site Audit</h2>
                <p className="text-muted-foreground">
                  Analysez un site pour obtenir ses métadonnées, formulaire de contact et coordonnées
                </p>
              </div>
              <SiteAuditPanel />
            </div>
          </TabsContent>

          <TabsContent value="csv-splitter">
            <div className="max-w-2xl mx-auto">
              <CsvSplitterPanel />
            </div>
          </TabsContent>

        </Tabs>
      </main>
    </div>
  );
};

export default Index;
