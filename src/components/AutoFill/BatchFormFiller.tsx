import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Loader2, Zap, ExternalLink, Copy, Check, AlertTriangle, Download } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { SiteAuditResult } from '@/types/site-audit';
import { ContactProfile } from '@/types/contact-profile';
import { generateAutoFillScript, BatchFillResult } from '@/lib/bookmarklet-generator';
import { toast } from 'sonner';

interface BatchFormFillerProps {
  profile: ContactProfile | null;
}

export function BatchFormFiller({ profile }: BatchFormFillerProps) {
  const [urls, setUrls] = useState('');
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [results, setResults] = useState<BatchFillResult[]>([]);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);

  const parseUrls = (input: string): string[] => {
    return input
      .split(/[\n,]+/)
      .map(u => u.trim())
      .filter(u => u.length > 0)
      .map(u => {
        if (!u.startsWith('http://') && !u.startsWith('https://')) {
          return `https://${u}`;
        }
        return u;
      });
  };

  const handleBatchAnalyze = async () => {
    if (!profile) {
      toast.error('Veuillez créer ou sélectionner un profil de contact');
      return;
    }

    const urlList = parseUrls(urls);
    if (urlList.length === 0) {
      toast.error('Veuillez entrer au moins une URL');
      return;
    }

    setLoading(true);
    setResults([]);
    setProgress(0);

    const batchResults: BatchFillResult[] = [];

    for (let i = 0; i < urlList.length; i++) {
      const url = urlList[i];
      setProgress(((i + 1) / urlList.length) * 100);

      try {
        const { data, error } = await supabase.functions.invoke('site-audit', {
          body: { url },
        });

        if (error) throw error;

        const auditResult = data as SiteAuditResult;
        const contactForm = auditResult.contactForm;

        if (contactForm && contactForm.fields.length > 0) {
          const { bookmarklet, mappings } = generateAutoFillScript(
            url,
            contactForm.fields,
            profile
          );

          batchResults.push({
            url: auditResult.finalUrl || url,
            siteName: auditResult.metadata.ogSiteName || auditResult.metadata.title,
            fieldsFound: contactForm.fields.length,
            fieldsMapped: mappings.length,
            bookmarklet,
            mappings,
            hasCaptcha: contactForm.hasCaptcha,
          });
        } else {
          batchResults.push({
            url,
            siteName: auditResult.metadata.title,
            fieldsFound: 0,
            fieldsMapped: 0,
            bookmarklet: '',
            mappings: [],
            hasCaptcha: false,
            error: 'Aucun formulaire de contact trouvé',
          });
        }
      } catch (err) {
        batchResults.push({
          url,
          siteName: null,
          fieldsFound: 0,
          fieldsMapped: 0,
          bookmarklet: '',
          mappings: [],
          hasCaptcha: false,
          error: err instanceof Error ? err.message : 'Erreur inconnue',
        });
      }

      setResults([...batchResults]);
    }

    setLoading(false);
    toast.success(`Analyse terminée: ${batchResults.filter(r => !r.error).length}/${urlList.length} sites avec formulaires`);
  };

  const copyBookmarklet = async (index: number, bookmarklet: string) => {
    await navigator.clipboard.writeText(bookmarklet);
    setCopiedIndex(index);
    toast.success('Script copié! Ouvrez le site et collez-le dans la console (F12)');
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  const openAndFill = async (result: BatchFillResult) => {
    await navigator.clipboard.writeText(result.bookmarklet);
    window.open(result.url, '_blank');
    toast.info('Site ouvert! Collez le script dans la console (F12 → Console → Coller)');
  };

  const exportResults = () => {
    const data = results.map(r => ({
      url: r.url,
      siteName: r.siteName || '',
      fieldsFound: r.fieldsFound,
      fieldsMapped: r.fieldsMapped,
      hasCaptcha: r.hasCaptcha,
      status: r.error ? 'error' : 'success',
      error: r.error || '',
      mappings: r.mappings.map(m => `${m.intent}:${m.selector}`).join('; '),
    }));

    const csv = [
      Object.keys(data[0]).join(','),
      ...data.map(row => Object.values(row).map(v => `"${String(v).replace(/"/g, '""')}"`).join(','))
    ].join('\n');

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'batch-form-fill-results.csv';
    a.click();
  };

  const successCount = results.filter(r => !r.error && r.fieldsMapped > 0).length;

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-lg flex items-center gap-2">
          <Zap className="h-5 w-5" />
          Remplissage batch
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {!profile && (
          <div className="p-3 rounded-lg bg-yellow-500/10 border border-yellow-500/30 text-yellow-700 dark:text-yellow-400 text-sm">
            <AlertTriangle className="h-4 w-4 inline mr-2" />
            Créez d'abord un profil de contact pour utiliser le remplissage automatique
          </div>
        )}

        <Textarea
          placeholder="Entrez les URLs (une par ligne ou séparées par virgule)&#10;example.com&#10;autre-site.fr&#10;..."
          value={urls}
          onChange={(e) => setUrls(e.target.value)}
          rows={5}
          className="font-mono text-sm"
        />

        <div className="flex gap-2">
          <Button
            onClick={handleBatchAnalyze}
            disabled={loading || !profile || !urls.trim()}
            className="flex-1"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
                Analyse en cours...
              </>
            ) : (
              <>
                <Zap className="h-4 w-4 mr-2" />
                Analyser et préparer ({parseUrls(urls).length} sites)
              </>
            )}
          </Button>
          {results.length > 0 && (
            <Button variant="outline" onClick={exportResults}>
              <Download className="h-4 w-4 mr-2" />
              CSV
            </Button>
          )}
        </div>

        {loading && (
          <div className="space-y-2">
            <Progress value={progress} />
            <p className="text-sm text-muted-foreground text-center">
              {Math.round(progress)}% - Analyse des sites...
            </p>
          </div>
        )}

        {results.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Résultats</span>
              <Badge variant={successCount > 0 ? 'default' : 'secondary'}>
                {successCount}/{results.length} prêts
              </Badge>
            </div>

            <div className="max-h-[400px] overflow-y-auto space-y-2">
              {results.map((result, i) => (
                <div
                  key={i}
                  className={`p-3 rounded-lg border text-sm ${
                    result.error
                      ? 'bg-destructive/5 border-destructive/30'
                      : result.fieldsMapped > 0
                      ? 'bg-green-500/5 border-green-500/30'
                      : 'bg-muted/30'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <div className="font-medium truncate">
                        {result.siteName || new URL(result.url).hostname}
                      </div>
                      <div className="text-xs text-muted-foreground truncate">
                        {result.url}
                      </div>
                      {result.error ? (
                        <div className="text-xs text-destructive mt-1">
                          {result.error}
                        </div>
                      ) : (
                        <div className="flex gap-2 mt-1">
                          <Badge variant="outline" className="text-xs">
                            {result.fieldsMapped}/{result.fieldsFound} champs mappés
                          </Badge>
                          {result.hasCaptcha && (
                            <Badge variant="outline" className="text-xs text-orange-600">
                              Captcha
                            </Badge>
                          )}
                        </div>
                      )}
                    </div>

                    {!result.error && result.fieldsMapped > 0 && (
                      <div className="flex gap-1">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => copyBookmarklet(i, result.bookmarklet)}
                        >
                          {copiedIndex === i ? (
                            <Check className="h-3 w-3" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                        </Button>
                        <Button
                          size="sm"
                          onClick={() => openAndFill(result)}
                        >
                          <ExternalLink className="h-3 w-3" />
                        </Button>
                      </div>
                    )}
                  </div>

                  {!result.error && result.mappings.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {result.mappings.map((m, j) => (
                        <Badge key={j} variant="secondary" className="text-xs">
                          {m.intent}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
