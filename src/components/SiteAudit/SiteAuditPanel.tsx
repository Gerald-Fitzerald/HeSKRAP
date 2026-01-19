import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Loader2, Globe, Mail, Phone, FileText, Tag, Search, CheckCircle2, AlertCircle } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { SiteAuditResult } from '@/types/site-audit';

export function SiteAuditPanel() {
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<SiteAuditResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleAudit = async () => {
    if (!url.trim()) return;

    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const { data, error: fnError } = await supabase.functions.invoke('site-audit', {
        body: { url: url.trim() },
      });

      if (fnError) throw fnError;
      setResult(data as SiteAuditResult);
    } catch (err) {
      console.error('Site audit error:', err);
      setError(err instanceof Error ? err.message : 'Erreur lors de l\'audit');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Input */}
      <div className="flex gap-2">
        <Input
          type="url"
          placeholder="https://example.com"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleAudit()}
          className="flex-1"
        />
        <Button onClick={handleAudit} disabled={loading || !url.trim()}>
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin mr-2" />
              Analyse...
            </>
          ) : (
            <>
              <Search className="h-4 w-4 mr-2" />
              Auditer
            </>
          )}
        </Button>
      </div>

      {/* Error */}
      {error && (
        <Card className="border-destructive/50 bg-destructive/5">
          <CardContent className="p-4 flex items-center gap-2 text-destructive">
            <AlertCircle className="h-5 w-5" />
            {error}
          </CardContent>
        </Card>
      )}

      {/* Results */}
      {result && (
        <div className="space-y-4">
          {/* Metadata Card */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg flex items-center gap-2">
                <Globe className="h-5 w-5" />
                Métadonnées du site
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <span className="text-xs text-muted-foreground block">Titre</span>
                  <span className="font-medium">{result.metadata.title || '—'}</span>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground block">Nom du site</span>
                  <span className="font-medium">{result.metadata.ogSiteName || '—'}</span>
                </div>
              </div>
              
              <div>
                <span className="text-xs text-muted-foreground block">Description</span>
                <span className="text-sm">{result.metadata.description || result.metadata.ogDescription || '—'}</span>
              </div>

              <div className="flex flex-wrap gap-2">
                {result.metadata.category && (
                  <Badge variant="secondary" className="gap-1">
                    <Tag className="h-3 w-3" />
                    {result.metadata.category}
                  </Badge>
                )}
                {result.metadata.ogType && result.metadata.ogType !== result.metadata.category && (
                  <Badge variant="outline">{result.metadata.ogType}</Badge>
                )}
              </div>

              {result.metadata.ogImage && (
                <div>
                  <span className="text-xs text-muted-foreground block mb-1">Image</span>
                  <img 
                    src={result.metadata.ogImage} 
                    alt="OG Image" 
                    className="max-h-32 rounded border"
                    onError={(e) => (e.currentTarget.style.display = 'none')}
                  />
                </div>
              )}
            </CardContent>
          </Card>

          {/* Contact Info Card */}
          <Card className={result.contactForm ? 'border-yellow-500/50 bg-yellow-500/5' : ''}>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg flex items-center gap-2">
                <Mail className="h-5 w-5" />
                Informations de contact
                {result.contactForm && (
                  <Badge className="bg-yellow-500 text-yellow-950">Formulaire trouvé</Badge>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Contact Form */}
              {result.contactForm ? (
                <div className="p-3 rounded-lg bg-yellow-500/10 border border-yellow-500/30">
                  <div className="flex items-center gap-2 mb-2">
                    <CheckCircle2 className="h-4 w-4 text-yellow-600" />
                    <span className="font-medium text-yellow-700 dark:text-yellow-400">
                      Formulaire de contact détecté
                    </span>
                    <Badge variant="outline" className="ml-auto">
                      Score: {result.contactForm.contactScore}
                    </Badge>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {result.contactForm.fields.map((field, i) => (
                      <Badge key={i} variant="secondary" className="text-xs">
                        {field.intent !== 'OTHER' ? field.intent : field.type}
                        {field.required && ' *'}
                      </Badge>
                    ))}
                  </div>
                  {result.contactForm.hasCaptcha && (
                    <Badge variant="outline" className="mt-2 text-orange-600 border-orange-500/50">
                      Captcha détecté
                    </Badge>
                  )}
                </div>
              ) : (
                <div className="text-muted-foreground text-sm">
                  Aucun formulaire de contact détecté
                </div>
              )}

              {/* Emails */}
              {result.emails.length > 0 && (
                <div>
                  <span className="text-xs text-muted-foreground block mb-2">Emails trouvés</span>
                  <div className="flex flex-wrap gap-2">
                    {result.emails.map((email, i) => (
                      <a
                        key={i}
                        href={`mailto:${email}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-blue-500/10 text-blue-700 dark:text-blue-300 hover:bg-blue-500/20 transition-colors text-sm font-mono"
                      >
                        <Mail className="h-3 w-3" />
                        {email}
                      </a>
                    ))}
                  </div>
                </div>
              )}

              {/* Phones */}
              {result.phones.length > 0 && (
                <div>
                  <span className="text-xs text-muted-foreground block mb-2">Téléphones trouvés</span>
                  <div className="flex flex-wrap gap-2">
                    {result.phones.map((phone, i) => (
                      <a
                        key={i}
                        href={`tel:${phone.replace(/\s/g, '')}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-green-500/10 text-green-700 dark:text-green-300 hover:bg-green-500/20 transition-colors text-sm font-mono"
                      >
                        <Phone className="h-3 w-3" />
                        {phone}
                      </a>
                    ))}
                  </div>
                </div>
              )}

              {/* No contact info */}
              {!result.contactForm && result.emails.length === 0 && result.phones.length === 0 && (
                <div className="text-center py-4 text-muted-foreground">
                  Aucune information de contact trouvée
                </div>
              )}
            </CardContent>
          </Card>

          {/* Other Forms */}
          {result.forms.filter(f => !f.isContactForm).length > 0 && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg flex items-center gap-2">
                  <FileText className="h-5 w-5" />
                  Autres formulaires ({result.forms.filter(f => !f.isContactForm).length})
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {result.forms.filter(f => !f.isContactForm).map((form, i) => (
                    <div key={i} className="p-2 rounded border bg-muted/30 text-sm">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-medium">Form #{form.index + 1}</span>
                        <span className="text-muted-foreground">({form.fields.length} champs)</span>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {form.fields.slice(0, 5).map((field, j) => (
                          <Badge key={j} variant="outline" className="text-xs">
                            {field.type}
                          </Badge>
                        ))}
                        {form.fields.length > 5 && (
                          <Badge variant="outline" className="text-xs">
                            +{form.fields.length - 5}
                          </Badge>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
