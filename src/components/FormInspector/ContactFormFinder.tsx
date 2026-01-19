import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { MapPin, Loader2, ExternalLink, CheckCircle, XCircle, Search, AlertCircle } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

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

interface ContactFormFinderProps {
  onSelectUrl?: (url: string) => void;
}

export function ContactFormFinder({ onSelectUrl }: ContactFormFinderProps) {
  const [domainInput, setDomainInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<FindContactFormResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSearch = async () => {
    if (!domainInput.trim()) {
      toast.error('Veuillez entrer un domaine');
      return;
    }

    setError(null);
    setResult(null);
    setIsLoading(true);

    try {
      const { data, error: fnError } = await supabase.functions.invoke('find-contact-form', {
        body: { url: domainInput.trim() }
      });

      if (fnError) {
        throw new Error(fnError.message || 'Erreur lors de la recherche');
      }

      if (data.error) {
        throw new Error(data.error);
      }

      setResult(data as FindContactFormResult);

      if (data.bestMatch) {
        toast.success(`Formulaire de contact trouvé avec ${data.bestMatch.confidence}% de confiance`);
      } else if (data.contactPages.length > 0) {
        toast.info(`${data.contactPages.length} page(s) avec formulaires trouvée(s), mais aucun formulaire de contact identifié clairement`);
      } else {
        toast.warning('Aucun formulaire trouvé sur les pages scannées');
      }
    } catch (err: any) {
      setError(err.message);
      toast.error(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const getConfidenceBadge = (confidence: number) => {
    if (confidence >= 80) {
      return <Badge className="bg-green-500/20 text-green-600 border-green-500/30">Excellent ({confidence}%)</Badge>;
    } else if (confidence >= 60) {
      return <Badge className="bg-emerald-500/20 text-emerald-600 border-emerald-500/30">Bon ({confidence}%)</Badge>;
    } else if (confidence >= 40) {
      return <Badge className="bg-yellow-500/20 text-yellow-600 border-yellow-500/30">Moyen ({confidence}%)</Badge>;
    } else {
      return <Badge variant="secondary">Faible ({confidence}%)</Badge>;
    }
  };

  return (
    <Card className="border-border/50">
      <CardHeader className="pb-4">
        <CardTitle className="flex items-center gap-2 text-lg">
          <MapPin className="h-5 w-5 text-primary" />
          Trouver le formulaire de contact
        </CardTitle>
        <CardDescription>
          Scanne un site pour localiser automatiquement la page de contact
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="domain-input">Domaine ou URL du site</Label>
          <div className="flex gap-2">
            <Input
              id="domain-input"
              type="text"
              placeholder="exemple.com"
              value={domainInput}
              onChange={(e) => setDomainInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && !isLoading && handleSearch()}
              className="font-mono text-sm flex-1"
            />
            <Button onClick={handleSearch} disabled={isLoading}>
              {isLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Search className="h-4 w-4" />
              )}
            </Button>
          </div>
        </div>

        {/* Error Display */}
        {error && (
          <div className="flex items-center gap-2 p-3 rounded-md bg-destructive/10 text-destructive text-sm">
            <AlertCircle className="h-4 w-4 flex-shrink-0" />
            {error}
          </div>
        )}

        {/* Loading State */}
        {isLoading && (
          <div className="flex flex-col items-center gap-3 py-8 text-muted-foreground">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <p className="text-sm">Scan des pages en cours...</p>
            <p className="text-xs">Vérification des URLs de contact courantes</p>
          </div>
        )}

        {/* Results */}
        {result && !isLoading && (
          <div className="space-y-4">
            {/* Stats */}
            <div className="flex items-center gap-4 text-sm text-muted-foreground">
              <span>{result.scannedPages} pages scannées</span>
              <span>•</span>
              <span>{result.contactPages.length} avec formulaires</span>
            </div>

            {/* Best Match */}
            {result.bestMatch && (
              <div className="p-4 rounded-lg border-2 border-primary/50 bg-primary/5 space-y-3">
                <div className="flex items-center gap-2">
                  <CheckCircle className="h-5 w-5 text-primary" />
                  <span className="font-medium">Meilleur résultat</span>
                  {getConfidenceBadge(result.bestMatch.confidence)}
                </div>
                <div className="flex items-center gap-2">
                  <a 
                    href={result.bestMatch.url} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="text-sm font-mono text-primary hover:underline flex items-center gap-1 truncate"
                  >
                    {result.bestMatch.url}
                    <ExternalLink className="h-3 w-3 flex-shrink-0" />
                  </a>
                </div>
                <div className="flex gap-2">
                  <Badge variant="outline">{result.bestMatch.formCount} formulaire(s)</Badge>
                  {onSelectUrl && (
                    <Button 
                      size="sm" 
                      onClick={() => onSelectUrl(result.bestMatch!.url)}
                    >
                      Analyser ce formulaire
                    </Button>
                  )}
                </div>
              </div>
            )}

            {/* Other Pages with Forms */}
            {result.contactPages.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-sm font-medium">
                  {result.bestMatch ? 'Autres pages avec formulaires' : 'Pages avec formulaires'}
                </h4>
                <div className="space-y-2 max-h-[200px] overflow-y-auto">
                  {result.contactPages
                    .filter(p => p.url !== result.bestMatch?.url)
                    .map((page, index) => (
                      <div 
                        key={index}
                        className={cn(
                          "p-3 rounded-md border bg-card/50 flex items-center justify-between gap-2",
                          page.hasContactForm && "border-emerald-500/30"
                        )}
                      >
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          {page.hasContactForm ? (
                            <CheckCircle className="h-4 w-4 text-emerald-500 flex-shrink-0" />
                          ) : (
                            <XCircle className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                          )}
                          <a 
                            href={page.url} 
                            target="_blank" 
                            rel="noopener noreferrer"
                            className="text-xs font-mono hover:underline truncate"
                          >
                            {page.url}
                          </a>
                        </div>
                        <div className="flex items-center gap-2 flex-shrink-0">
                          {getConfidenceBadge(page.confidence)}
                          {onSelectUrl && (
                            <Button 
                              size="sm" 
                              variant="ghost"
                              onClick={() => onSelectUrl(page.url)}
                            >
                              Analyser
                            </Button>
                          )}
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            )}

            {/* Discovered Links */}
            {result.discoveredLinks.length > 0 && (
              <details className="text-sm">
                <summary className="cursor-pointer text-muted-foreground hover:text-foreground">
                  Liens de contact découverts ({result.discoveredLinks.length})
                </summary>
                <div className="mt-2 space-y-1 pl-4">
                  {result.discoveredLinks.map((link, index) => (
                    <a 
                      key={index}
                      href={link} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="block text-xs font-mono text-muted-foreground hover:text-primary truncate"
                    >
                      {link}
                    </a>
                  ))}
                </div>
              </details>
            )}

            {/* No Results */}
            {result.contactPages.length === 0 && (
              <div className="text-center py-6 text-muted-foreground">
                <XCircle className="h-8 w-8 mx-auto mb-2 opacity-50" />
                <p className="text-sm">Aucun formulaire trouvé</p>
                <p className="text-xs mt-1">Essayez d'analyser directement une URL spécifique</p>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
