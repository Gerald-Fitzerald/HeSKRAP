import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Campaign, CampaignSite, UnmappedField } from '@/types/campaign';
import { 
  CheckCircle2, ExternalLink, Copy, Check, Mail, Phone, 
  Download, Zap, FileText, Filter, XCircle, RotateCcw, Play, Pause,
  Eye, Link, FormInput, ShieldAlert, ChevronDown, ChevronUp, Send, Loader2,
  AlertTriangle, Save
} from 'lucide-react';
import { toast } from 'sonner';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";


interface CampaignResultsStepProps {
  campaign: Campaign;
  onMarkFilled: (siteId: string) => void;
  onSubmitForm: (site: CampaignSite) => Promise<{ success: boolean; error?: string }>;
  onSubmitAllForms: (onProgress?: (current: number, total: number, site: CampaignSite, result: { success: boolean; error?: string }) => void) => Promise<{ successCount: number; errorCount: number; total: number }>;
  onUpdateCustomValues: (siteId: string, customValues: Record<string, string>) => void;
  isProcessing: boolean;
  currentSiteIndex: number;
  onReset: () => void;
}


export function CampaignResultsStep({
  campaign,
  onMarkFilled,
  onSubmitForm,
  onSubmitAllForms,
  onUpdateCustomValues,
  isProcessing,
  currentSiteIndex,
  onReset,
}: CampaignResultsStepProps) {

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isAutoFilling, setIsAutoFilling] = useState(false);
  const [currentAutoFillIdx, setCurrentAutoFillIdx] = useState(0);
  const [expandedSites, setExpandedSites] = useState<Set<string>>(new Set());
  const [previewSite, setPreviewSite] = useState<CampaignSite | null>(null);
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [isAutoSubmitting, setIsAutoSubmitting] = useState(false);
  const [editingCustomValues, setEditingCustomValues] = useState<Record<string, Record<string, string>>>({});


  const sitesWithForms = campaign.sites.filter(s => s.hasForm && !s.excluded && s.status !== 'error');
  const sitesWithEmailsOnly = campaign.sites.filter(s => !s.hasForm && s.emails.length > 0 && !s.excluded);
  const filteredSites = campaign.sites.filter(s => s.excluded);
  const errorSites = campaign.sites.filter(s => s.status === 'error');
  
  // Sites that failed submission (have error but were already audited)
  const sitesWithSubmissionError = sitesWithForms.filter(s => s.error && s.status === 'filled');

  // Helper to analyze and explain submission errors
  const getErrorExplanation = (error?: string): { type: string; title: string; description: string; suggestion: string } => {
    if (!error) return { type: 'unknown', title: 'Erreur inconnue', description: '', suggestion: '' };
    
    const errorLower = error.toLowerCase();
    
    if (errorLower.includes('404') || errorLower.includes('not found')) {
      return {
        type: '404',
        title: '404 - Page non trouvée',
        description: "L'URL de soumission du formulaire est incorrecte ou n'accepte pas les requêtes directes.",
        suggestion: 'Utilisez la méthode manuelle (Script → Console)'
      };
    }
    
    if (errorLower.includes('422') || errorLower.includes('unprocessable')) {
      return {
        type: '422',
        title: '422 - Données rejetées',
        description: 'Le serveur rejette la soumission. Cause probable: token CSRF manquant, session invalide ou protection anti-bot.',
        suggestion: 'Utilisez la méthode manuelle (Script → Console)'
      };
    }
    
    if (errorLower.includes('redirect') || errorLower.includes('redirects')) {
      return {
        type: 'redirect',
        title: 'Boucle de redirection',
        description: 'Le site redirige en boucle, probablement une protection anti-bot ou authentification requise.',
        suggestion: 'Utilisez la méthode manuelle (Script → Console)'
      };
    }
    
    if (errorLower.includes('406') || errorLower.includes('not acceptable')) {
      return {
        type: '406',
        title: '406 - Format refusé',
        description: "Le serveur n'accepte pas le format des données envoyées.",
        suggestion: 'Utilisez la méthode manuelle (Script → Console)'
      };
    }
    
    if (errorLower.includes('403') || errorLower.includes('forbidden')) {
      return {
        type: '403',
        title: '403 - Accès refusé',
        description: 'Le serveur bloque les requêtes automatisées (protection anti-bot, pare-feu).',
        suggestion: 'Utilisez la méthode manuelle (Script → Console)'
      };
    }
    
    if (errorLower.includes('timeout') || errorLower.includes('timed out')) {
      return {
        type: 'timeout',
        title: 'Timeout',
        description: 'Le serveur a mis trop de temps à répondre.',
        suggestion: 'Réessayez plus tard ou utilisez la méthode manuelle'
      };
    }
    
    if (errorLower.includes('captcha')) {
      return {
        type: 'captcha',
        title: 'CAPTCHA requis',
        description: 'Ce formulaire nécessite une validation humaine (CAPTCHA).',
        suggestion: 'Utilisez uniquement la méthode manuelle'
      };
    }
    
    return {
      type: 'unknown',
      title: 'Échec de soumission',
      description: error,
      suggestion: 'Essayez la méthode manuelle (Script → Console)'
    };
  };

  // Sites not yet filled (excluding those with CAPTCHA)
  const sitesToFill = sitesWithForms.filter(s => 
    s.status !== 'filled' && 
    !s.auditResult?.contactForm?.hasCaptcha
  );
  const sitesWithCaptcha = sitesWithForms.filter(s => s.auditResult?.contactForm?.hasCaptcha);
  
  // Sites with unmapped required fields that need user input
  const sitesNeedingInput = sitesWithForms.filter(s => 
    s.unmappedFields && s.unmappedFields.some(f => 
      f.required && !(s.customFieldValues?.[f.selector] || editingCustomValues[s.id]?.[f.selector])
    )
  );
  
  // Check if a site has missing required values
  const hasMissingRequiredFields = (site: CampaignSite): boolean => {
    if (!site.unmappedFields) return false;
    return site.unmappedFields.some(f => 
      f.required && !(site.customFieldValues?.[f.selector] || editingCustomValues[site.id]?.[f.selector])
    );
  };
  const toggleExpanded = (siteId: string) => {
    setExpandedSites(prev => {
      const next = new Set(prev);
      if (next.has(siteId)) {
        next.delete(siteId);
      } else {
        next.add(siteId);
      }
      return next;
    });
  };

  const copyScript = async (site: CampaignSite) => {
    // Use the console script for easier pasting
    const scriptToCopy = site.consoleScript || site.fillScript;
    if (scriptToCopy) {
      await navigator.clipboard.writeText(scriptToCopy);
      setCopiedId(site.id);
      toast.success('Script copié! Collez-le dans la console du site (F12 → Console → Ctrl+V → Entrée)');
      setTimeout(() => setCopiedId(null), 3000);
    }
  };

  const openAndFill = async (site: CampaignSite) => {
    // Use the console script for easier pasting
    const scriptToCopy = site.consoleScript || site.fillScript;
    if (scriptToCopy) {
      await navigator.clipboard.writeText(scriptToCopy);
      // Open the page where the form was actually found
      const targetUrl = site.formPageUrl || site.url;
      window.open(targetUrl, '_blank');
      toast.info(
        <div className="space-y-1">
          <div className="font-medium">Site ouvert! Maintenant :</div>
          <div className="text-xs">1. Appuyez sur F12</div>
          <div className="text-xs">2. Cliquez sur "Console"</div>
          <div className="text-xs">3. Ctrl+V puis Entrée</div>
        </div>,
        { duration: 8000 }
      );
      onMarkFilled(site.id);
    }
  };

  const openPreview = (site: CampaignSite) => {
    // Open the page where the form was actually found
    const targetUrl = site.formPageUrl || site.url;
    window.open(targetUrl, '_blank');
    toast.info('Aperçu du site ouvert');
  };

  // Submit single form via server
  const handleSubmitForm = async (site: CampaignSite) => {
    setSubmittingId(site.id);
    try {
      const result = await onSubmitForm(site);
      if (result.success) {
        toast.success(`Formulaire soumis avec succès pour ${new URL(site.url).hostname}!`);
      } else {
        const errorInfo = getErrorExplanation(result.error);
        toast.error(
          <div className="space-y-1">
            <div className="font-medium">{errorInfo.title}</div>
            <div className="text-xs opacity-90">{errorInfo.description}</div>
            <div className="text-xs font-medium text-amber-300 mt-1">💡 {errorInfo.suggestion}</div>
          </div>,
          { duration: 8000 }
        );
      }
    } catch (err) {
      toast.error('Erreur lors de la soumission');
    } finally {
      setSubmittingId(null);
    }
  };

  // Submit all forms automatically
  const startAutoSubmit = async () => {
    if (sitesToFill.length === 0) {
      toast.info('Tous les formulaires ont déjà été soumis!');
      return;
    }

    setIsAutoSubmitting(true);
    setCurrentAutoFillIdx(0);

    const result = await onSubmitAllForms((current, total, site, submitResult) => {
      setCurrentAutoFillIdx(current);
      
      // Ouvrir automatiquement l'accordéon du site en cours et scroller vers lui
      setExpandedSites(prev => new Set(prev).add(site.id));
      setTimeout(() => {
        document.getElementById(`site-${site.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 100);
      
      if (submitResult.success) {
        toast.success(`✓ ${new URL(site.url).hostname}`, { duration: 2000 });
      } else {
        const errorInfo = getErrorExplanation(submitResult.error);
        toast.error(
          <div className="space-y-1">
            <div className="font-medium">✗ {new URL(site.url).hostname}</div>
            <div className="text-xs">{errorInfo.title}</div>
            <div className="text-xs opacity-80">💡 {errorInfo.suggestion}</div>
          </div>,
          { duration: 5000 }
        );
      }
    });

    setIsAutoSubmitting(false);
    toast.success(`Terminé! ${result.successCount}/${result.total} formulaires soumis avec succès.`);
  };

  const stopAutoSubmit = () => {
    setIsAutoSubmitting(false);
    toast.info('Soumission automatique arrêtée');
  };

  // Legacy auto-fill (manual console method)
  const startAutoFill = async () => {
    if (sitesToFill.length === 0) {
      toast.info('Tous les sites ont déjà été remplis!');
      return;
    }

    setIsAutoFilling(true);
    setCurrentAutoFillIdx(0);

    for (let i = 0; i < sitesToFill.length; i++) {
      if (!isAutoFilling && i > 0) break;
      
      setCurrentAutoFillIdx(i);
      const site = sitesToFill[i];
      
      await openAndFill(site);
      
      if (i < sitesToFill.length - 1) {
        await new Promise(resolve => setTimeout(resolve, 1500));
      }
    }

    setIsAutoFilling(false);
    toast.success(`${sitesToFill.length} sites ouverts avec scripts copiés!`);
  };

  const stopAutoFill = () => {
    setIsAutoFilling(false);
    toast.info('Auto-remplissage arrêté');
  };

  const exportCSV = () => {
    const data = campaign.sites.map(s => ({
      url: s.url,
      formUrl: s.auditResult?.forms?.[0]?.action || s.url,
      status: s.status,
      hasForm: s.hasForm,
      formFields: s.fillMappings?.map(m => m.intent).join('; ') || '',
      emails: s.emails.join('; '),
      phones: s.phones.join('; '),
      matchedKeywords: s.matchedKeywords.join('; '),
      excluded: s.excluded,
      excludeReason: s.excludeReason || '',
      error: s.error || '',
    }));

    const headers = Object.keys(data[0]);
    const csv = [
      headers.join(','),
      ...data.map(row => headers.map(h => `"${String(row[h as keyof typeof row]).replace(/"/g, '""')}"`).join(','))
    ].join('\n');

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${campaign.name}-results.csv`;
    a.click();
  };

  // Get form URL - prioritize formPageUrl (actual page where form was found)
  const getFormUrl = (site: CampaignSite): string => {
    // First priority: formPageUrl from the audit (the actual page containing the form)
    if (site.formPageUrl) {
      return site.formPageUrl;
    }
    
    // Second priority: the pageUrl from the contact form in audit result
    const contactForm = site.auditResult?.contactForm;
    if (contactForm?.pageUrl) {
      return contactForm.pageUrl;
    }
    
    // Fallback: try to construct from form action
    const formAction = site.auditResult?.forms?.[0]?.action;
    if (formAction && formAction !== '#' && formAction !== '') {
      try {
        if (formAction.startsWith('/')) {
          const baseUrl = new URL(site.url);
          return `${baseUrl.origin}${formAction}`;
        }
        if (formAction.startsWith('http')) {
          return formAction;
        }
      } catch {
        return site.url;
      }
    }
    return site.url;
  };

  // Get intent color
  const getIntentColor = (intent: string): string => {
    const colors: Record<string, string> = {
      'EMAIL': 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300',
      'FIRST_NAME': 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300',
      'LAST_NAME': 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300',
      'FULL_NAME': 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300',
      'PHONE': 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300',
      'COMPANY': 'bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300',
      'SUBJECT': 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300',
      'MESSAGE': 'bg-pink-100 text-pink-800 dark:bg-pink-900/30 dark:text-pink-300',
      'ADDRESS': 'bg-teal-100 text-teal-800 dark:bg-teal-900/30 dark:text-teal-300',
      'CITY': 'bg-teal-100 text-teal-800 dark:bg-teal-900/30 dark:text-teal-300',
    };
    return colors[intent] || 'bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-300';
  };

  const renderFormDetails = (site: CampaignSite) => {
    const formUrl = getFormUrl(site);
    const form = site.auditResult?.forms?.[0];
    const hasCaptcha = form?.hasCaptcha || false;

    return (
      <div className="mt-3 pt-3 border-t border-border/50 space-y-3">
        {/* Submission error display */}
        {site.error && (
          <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-3">
            <div className="flex items-start gap-2">
              <XCircle className="h-4 w-4 text-red-500 shrink-0 mt-0.5" />
              <div className="flex-1">
                <div className="text-sm font-medium text-red-600 dark:text-red-400">
                  {getErrorExplanation(site.error).title}
                </div>
                <div className="text-xs text-red-600/80 dark:text-red-400/80 mt-1">
                  {getErrorExplanation(site.error).description}
                </div>
                <div className="flex items-center gap-2 mt-2 p-2 bg-amber-500/10 rounded text-xs text-amber-700 dark:text-amber-300">
                  <Zap className="h-3 w-3" />
                  <span className="font-medium">{getErrorExplanation(site.error).suggestion}</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Form URL */}
        <div className="flex items-start gap-2">
          <Link className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0">
            <div className="text-xs text-muted-foreground mb-1">URL du formulaire</div>
            <a 
              href={formUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm text-primary hover:underline break-all"
            >
              {formUrl}
            </a>
          </div>
        </div>

        {/* Form fields to fill */}
        {site.fillMappings && site.fillMappings.length > 0 && (
          <div className="flex items-start gap-2">
            <FormInput className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
            <div className="flex-1">
              <div className="text-xs text-muted-foreground mb-2">Champs à remplir ({site.fillMappings.length})</div>
              <div className="space-y-1.5">
                {site.fillMappings.map((mapping, i) => (
                  <div key={i} className="flex items-center gap-2 text-sm">
                    <Badge className={`text-xs ${getIntentColor(mapping.intent)}`}>
                      {mapping.intent}
                    </Badge>
                    <span className="text-muted-foreground">→</span>
                    <span className="truncate text-foreground font-medium">
                      {mapping.value || '(vide)'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Unmapped fields warning and inputs */}
        {site.unmappedFields && site.unmappedFields.length > 0 && (
          <div className="flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
            <div className="flex-1">
              <div className="text-xs text-amber-600 dark:text-amber-400 mb-2">
                Champs non mappés ({site.unmappedFields.length}) - Remplissez-les pour la soumission
              </div>
              <div className="space-y-2">
                {site.unmappedFields.map((field, i) => {
                  const currentValue = editingCustomValues[site.id]?.[field.selector] || 
                                       site.customFieldValues?.[field.selector] || '';
                  return (
                    <div key={i} className="space-y-1">
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="text-xs bg-amber-500/10 border-amber-500/30">
                          {field.intent === 'OTHER' ? (field.label || field.fieldName || 'Champ') : field.intent}
                        </Badge>
                        {field.required && <span className="text-xs text-destructive">*</span>}
                      </div>
                      {field.type === 'textarea' ? (
                        <Textarea
                          placeholder={field.placeholder || field.label || `Valeur pour ${field.fieldName || field.fieldId}`}
                          value={currentValue}
                          onChange={(e) => {
                            setEditingCustomValues(prev => ({
                              ...prev,
                              [site.id]: {
                                ...prev[site.id],
                                [field.selector]: e.target.value,
                              },
                            }));
                          }}
                          className="text-sm h-16"
                        />
                      ) : (
                        <Input
                          placeholder={field.placeholder || field.label || `Valeur pour ${field.fieldName || field.fieldId}`}
                          value={currentValue}
                          onChange={(e) => {
                            setEditingCustomValues(prev => ({
                              ...prev,
                              [site.id]: {
                                ...prev[site.id],
                                [field.selector]: e.target.value,
                              },
                            }));
                          }}
                          className="text-sm h-8"
                        />
                      )}
                    </div>
                  );
                })}
                {editingCustomValues[site.id] && Object.keys(editingCustomValues[site.id]).length > 0 && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      onUpdateCustomValues(site.id, editingCustomValues[site.id]);
                      toast.success('Valeurs enregistrées!');
                      setEditingCustomValues(prev => {
                        const { [site.id]: _, ...rest } = prev;
                        return rest;
                      });
                    }}
                    className="w-full mt-2"
                  >
                    <Save className="h-3 w-3 mr-1" />
                    Enregistrer les valeurs
                  </Button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Captcha warning */}
        {hasCaptcha && (
          <div className="flex items-center gap-2 text-amber-600 bg-amber-500/10 p-2 rounded">
            <ShieldAlert className="h-4 w-4" />
            <span className="text-xs">Ce formulaire contient un CAPTCHA</span>
          </div>
        )}


        {/* Action buttons */}
        <div className="flex gap-2 pt-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => openPreview(site)}
            className="flex-1"
          >
            <Eye className="h-3 w-3 mr-1" />
            Aperçu
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => copyScript(site)}
            className="flex-1"
          >
            {copiedId === site.id ? (
              <Check className="h-3 w-3 mr-1" />
            ) : (
              <Copy className="h-3 w-3 mr-1" />
            )}
            Script
          </Button>
          {hasCaptcha || site.error ? (
            <Button
              size="sm"
              onClick={() => openAndFill(site)}
              className={`flex-1 ${site.error ? 'bg-amber-600 hover:bg-amber-700' : 'bg-amber-600 hover:bg-amber-700'}`}
            >
              <Play className="h-3 w-3 mr-1" />
              {site.error ? 'Manuel' : 'Manuel'}
            </Button>
          ) : hasMissingRequiredFields(site) ? (
            <Button
              size="sm"
              disabled
              className="flex-1 bg-amber-600/50 cursor-not-allowed"
              title="Remplissez les champs requis ci-dessus avant de soumettre"
            >
              <AlertTriangle className="h-3 w-3 mr-1" />
              Champs requis
            </Button>
          ) : (
            <Button
              size="sm"
              onClick={() => handleSubmitForm(site)}
              disabled={submittingId === site.id || site.status === 'filled'}
              className="flex-1 bg-green-600 hover:bg-green-700"
            >
              {submittingId === site.id ? (
                <Loader2 className="h-3 w-3 mr-1 animate-spin" />
              ) : (
                <Send className="h-3 w-3 mr-1" />
              )}
              {site.status === 'filled' ? 'Envoyé' : 'Envoyer'}
            </Button>
          )}
        </div>
      </div>
    );
  };

  const renderSiteCard = (site: CampaignSite, showFillButton = false) => {
    const isExpanded = expandedSites.has(site.id);
    const hostname = new URL(site.url).hostname;
    
    return (
      <Collapsible key={site.id} open={isExpanded} onOpenChange={() => toggleExpanded(site.id)}>
        <div id={`site-${site.id}`}
          className={`p-3 rounded-lg border transition-colors ${
            site.error 
              ? 'bg-red-500/5 border-red-500/30' 
              : site.status === 'filled' 
                ? 'bg-green-500/5 border-green-500/30' 
                : isExpanded 
                  ? 'bg-accent/50 border-primary/30' 
                  : 'bg-muted/30 hover:bg-muted/50'
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                {site.error ? (
                  <XCircle className="h-4 w-4 text-red-500 shrink-0" />
                ) : site.status === 'filled' ? (
                  <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0" />
                ) : null}
                <span className="font-medium truncate">
                  {site.auditResult?.metadata?.ogSiteName || 
                   site.auditResult?.metadata?.title || 
                   hostname}
                </span>
                {site.hasForm && (
                  <Badge variant="outline" className="text-xs bg-primary/10 border-primary/30">
                    {site.fillMappings?.length || 0} champs
                  </Badge>
                )}
                {site.error && (
                  <Badge variant="destructive" className="text-xs">
                    <XCircle className="h-3 w-3 mr-1" />
                    {getErrorExplanation(site.error).type === 'redirect' ? 'Anti-bot' : getErrorExplanation(site.error).type.toUpperCase()}
                  </Badge>
                )}
                {hasMissingRequiredFields(site) && !site.error && (
                  <Badge variant="destructive" className="text-xs animate-pulse">
                    <AlertTriangle className="h-3 w-3 mr-1" />
                    À compléter
                  </Badge>
                )}
              </div>
              <div className="text-xs text-muted-foreground truncate">{site.url}</div>
              
              {/* Error preview when collapsed */}
              {!isExpanded && site.error && (
                <div className="text-xs text-red-500 mt-1 flex items-center gap-1">
                  <span>{getErrorExplanation(site.error).title}</span>
                  <span className="text-amber-500">• Utilisez le Script manuel</span>
                </div>
              )}
              
              {/* Quick preview of matched fields - collapsed */}
              {!isExpanded && site.fillMappings && site.fillMappings.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-2">
                  {site.fillMappings.slice(0, 4).map((m, i) => (
                    <Badge key={i} variant="secondary" className="text-xs">
                      {m.intent}
                    </Badge>
                  ))}
                  {site.fillMappings.length > 4 && (
                    <Badge variant="secondary" className="text-xs">
                      +{site.fillMappings.length - 4}
                    </Badge>
                  )}
                </div>
              )}

              {/* Emails if no form */}
              {!site.hasForm && site.emails.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-2">
                  {site.emails.map((email, i) => (
                    <a
                      key={i}
                      href={`mailto:${email}`}
                      className="inline-flex items-center gap-1 text-xs text-blue-600 hover:underline"
                    >
                      <Mail className="h-3 w-3" />
                      {email}
                    </a>
                  ))}
                </div>
              )}

              {/* Phones */}
              {site.phones.length > 0 && !isExpanded && (
                <div className="flex flex-wrap gap-1 mt-1">
                  {site.phones.map((phone, i) => (
                    <a
                      key={i}
                      href={`tel:${phone.replace(/\s/g, '')}`}
                      className="inline-flex items-center gap-1 text-xs text-green-600 hover:underline"
                    >
                      <Phone className="h-3 w-3" />
                      {phone}
                    </a>
                  ))}
                </div>
              )}
            </div>

            {showFillButton && site.fillScript && (
              <CollapsibleTrigger asChild>
                <Button size="sm" variant="ghost">
                  {isExpanded ? (
                    <ChevronUp className="h-4 w-4" />
                  ) : (
                    <ChevronDown className="h-4 w-4" />
                  )}
                </Button>
              </CollapsibleTrigger>
            )}
          </div>

          {/* Expanded form details */}
          <CollapsibleContent>
            {showFillButton && site.fillScript && renderFormDetails(site)}
          </CollapsibleContent>
        </div>
      </Collapsible>
    );
  };

  return (
    <div className="space-y-6">
      {/* Summary */}
      <Card className="border-primary/50 bg-primary/5">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg flex items-center gap-2">
            <Zap className="h-5 w-5" />
            Résultats de la campagne "{campaign.name}"
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-4 gap-4 mb-4">
            <div className="text-center">
              <div className="text-3xl font-bold text-green-600">{sitesWithForms.length}</div>
              <div className="text-sm text-muted-foreground">Sites avec form</div>
            </div>
            <div className="text-center">
              <div className="text-3xl font-bold text-blue-600">{sitesWithEmailsOnly.length}</div>
              <div className="text-sm text-muted-foreground">Emails seuls</div>
            </div>
            <div className="text-center">
              <div className="text-3xl font-bold text-primary">{campaign.stats.filled}</div>
              <div className="text-sm text-muted-foreground">Remplis</div>
            </div>
            <div className="text-center">
              <div className="text-3xl font-bold text-muted-foreground">{filteredSites.length}</div>
              <div className="text-sm text-muted-foreground">Filtrés</div>
            </div>
          </div>

          {/* Auto-submit button - Main CTA */}
          {sitesToFill.length > 0 && (
            <div className="mb-4">
              {isAutoSubmitting || isProcessing ? (
                <Button 
                  onClick={stopAutoSubmit} 
                  variant="destructive" 
                  className="w-full"
                  size="lg"
                >
                  <Pause className="h-4 w-4 mr-2" />
                  Arrêter ({currentSiteIndex + 1}/{sitesToFill.length})
                </Button>
              ) : (
                <Button 
                  onClick={startAutoSubmit} 
                  className="w-full bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700"
                  size="lg"
                >
                  <Send className="h-4 w-4 mr-2" />
                  🚀 Soumettre {sitesToFill.length} formulaire{sitesToFill.length > 1 ? 's' : ''} automatiquement
                </Button>
              )}
              <p className="text-xs text-muted-foreground text-center mt-2">
                Envoie directement les données aux formulaires - 100% automatique
              </p>
            </div>
          )}

          {/* Missing required fields warning */}
          {sitesNeedingInput.length > 0 && (
            <div className="bg-amber-500/10 border border-amber-500/30 rounded-lg p-3 mb-4">
              <div className="flex items-center gap-2 text-amber-700 dark:text-amber-400 mb-2">
                <AlertTriangle className="h-4 w-4" />
                <span className="font-medium">
                  {sitesNeedingInput.length} site{sitesNeedingInput.length > 1 ? 's' : ''} nécessite{sitesNeedingInput.length > 1 ? 'nt' : ''} des informations supplémentaires
                </span>
              </div>
              <p className="text-xs text-muted-foreground mb-3">
                Cliquez sur les sites marqués "À compléter" pour remplir les champs requis manquants.
              </p>
              <div className="flex flex-wrap gap-2">
                {sitesNeedingInput.slice(0, 5).map(site => {
                  const hostname = new URL(site.url).hostname;
                  const missingCount = site.unmappedFields?.filter(f => 
                    f.required && !(site.customFieldValues?.[f.selector] || editingCustomValues[site.id]?.[f.selector])
                  ).length || 0;
                  return (
                    <Button
                      key={site.id}
                      size="sm"
                      variant="outline"
                      className="border-amber-500/50 hover:bg-amber-500/10"
                      onClick={() => {
                        setExpandedSites(prev => new Set(prev).add(site.id));
                        document.getElementById(`site-${site.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                      }}
                    >
                      {hostname.replace('www.', '')} ({missingCount} champ{missingCount > 1 ? 's' : ''})
                    </Button>
                  );
                })}
                {sitesNeedingInput.length > 5 && (
                  <Badge variant="outline" className="border-amber-500/50">
                    +{sitesNeedingInput.length - 5} autres
                  </Badge>
                )}
              </div>
            </div>
          )}

          {/* CAPTCHA warning */}
          {sitesWithCaptcha.length > 0 && (
            <div className="bg-amber-500/10 border border-amber-500/30 rounded-lg p-3 mb-4 text-sm">
              <div className="flex items-center gap-2 text-amber-700 dark:text-amber-400">
                <ShieldAlert className="h-4 w-4" />
                <span className="font-medium">{sitesWithCaptcha.length} site{sitesWithCaptcha.length > 1 ? 's' : ''} avec CAPTCHA</span>
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                Ces formulaires nécessitent une intervention manuelle.
              </p>
            </div>
          )}

          {/* Manual method - collapsed */}
          <details className="mb-4">
            <summary className="text-sm text-muted-foreground cursor-pointer hover:text-foreground">
              📋 Méthode manuelle (si la soumission automatique échoue)
            </summary>
            <div className="mt-2 bg-muted/50 rounded-lg p-3 text-xs space-y-1">
              <p>1. Cliquez sur "Copier script" puis ouvrez le site</p>
              <p>2. F12 → Console → Ctrl+V → Entrée</p>
            </div>
          </details>

          <div className="flex gap-2">
            <Button onClick={exportCSV} variant="outline" className="flex-1">
              <Download className="h-4 w-4 mr-2" />
              Exporter CSV
            </Button>
            <Button onClick={onReset} variant="outline">
              <RotateCcw className="h-4 w-4 mr-2" />
              Nouvelle campagne
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Results tabs */}
      <Tabs defaultValue="forms">
        <TabsList className="w-full">
          <TabsTrigger value="forms" className="flex-1 gap-1">
            <FileText className="h-4 w-4" />
            Formulaires ({sitesWithForms.length})
          </TabsTrigger>
          <TabsTrigger value="emails" className="flex-1 gap-1">
            <Mail className="h-4 w-4" />
            Emails ({sitesWithEmailsOnly.length})
          </TabsTrigger>
          <TabsTrigger value="filtered" className="flex-1 gap-1">
            <Filter className="h-4 w-4" />
            Filtrés ({filteredSites.length})
          </TabsTrigger>
          <TabsTrigger value="errors" className="flex-1 gap-1">
            <XCircle className="h-4 w-4" />
            Erreurs ({errorSites.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="forms" className="mt-4">
          <Card>
            <CardContent className="p-4">
              {sitesWithForms.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  Aucun site avec formulaire trouvé
                </div>
              ) : (
                <ScrollArea className="h-[500px] pr-4">
                  <div className="space-y-2">
                    {sitesWithForms.map(site => renderSiteCard(site, true))}
                  </div>
                </ScrollArea>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="emails" className="mt-4">
          <Card>
            <CardContent className="p-4">
              {sitesWithEmailsOnly.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  Aucun site avec email seul trouvé
                </div>
              ) : (
                <ScrollArea className="h-[500px] pr-4">
                  <div className="space-y-2">
                    {sitesWithEmailsOnly.map(site => renderSiteCard(site))}
                  </div>
                </ScrollArea>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="filtered" className="mt-4">
          <Card>
            <CardContent className="p-4">
              {filteredSites.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  Aucun site filtré
                </div>
              ) : (
                <ScrollArea className="h-[500px] pr-4">
                  <div className="space-y-2">
                    {filteredSites.map(site => (
                      <div key={site.id} className="p-2 rounded-lg bg-muted/30 text-sm">
                        <div className="font-mono text-xs truncate">{site.url}</div>
                        <div className="text-xs text-orange-600 mt-1">{site.excludeReason}</div>
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="errors" className="mt-4">
          <Card>
            <CardContent className="p-4">
              {errorSites.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  Aucune erreur
                </div>
              ) : (
                <ScrollArea className="h-[500px] pr-4">
                  <div className="space-y-2">
                    {errorSites.map(site => (
                      <div key={site.id} className="p-2 rounded-lg bg-destructive/5 border border-destructive/30 text-sm">
                        <div className="font-mono text-xs truncate">{site.url}</div>
                        <div className="text-xs text-destructive mt-1">{site.error}</div>
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
