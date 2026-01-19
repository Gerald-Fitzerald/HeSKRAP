import { useState, useCallback } from 'react';
import { Campaign, CampaignSite, createEmptyCampaign, siteMatchesCriteria } from '@/types/campaign';
import { ContactProfile } from '@/types/contact-profile';
import { SiteAuditResult } from '@/types/site-audit';
import { generateAutoFillScript } from '@/lib/bookmarklet-generator';
import { supabase } from '@/integrations/supabase/client';

const STORAGE_KEY = 'campaigns';

export function useCampaign() {
  const [campaign, setCampaign] = useState<Campaign>(createEmptyCampaign);
  const [isProcessing, setIsProcessing] = useState(false);
  const [currentSiteIndex, setCurrentSiteIndex] = useState(0);

  // Load campaign from localStorage
  const loadCampaign = useCallback((id: string) => {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      const campaigns = JSON.parse(stored) as Campaign[];
      const found = campaigns.find(c => c.id === id);
      if (found) {
        setCampaign(found);
        return found;
      }
    }
    return null;
  }, []);

  // Slim down site data for storage (remove large audit results)
  const slimSiteForStorage = (site: CampaignSite): CampaignSite => {
    const { auditResult, consoleScript, fillScript, ...rest } = site;
    return {
      ...rest,
      // Keep only essential audit data
      auditResult: auditResult ? {
        url: auditResult.url,
        finalUrl: auditResult.finalUrl,
        formPageUrl: auditResult.formPageUrl,
        metadata: {
          title: auditResult.metadata?.title || null,
          description: auditResult.metadata?.description || null,
          ogTitle: null,
          ogDescription: null,
          ogImage: null,
          ogType: null,
          ogSiteName: null,
          canonical: null,
          keywords: null,
          category: null,
        },
        forms: [], // Don't store all forms
        emails: auditResult.emails?.slice(0, 5) || [],
        phones: auditResult.phones?.slice(0, 5) || [],
        scrapedAt: auditResult.scrapedAt,
        contactForm: auditResult.contactForm ? {
          index: auditResult.contactForm.index,
          action: auditResult.contactForm.action,
          method: auditResult.contactForm.method,
          hasCaptcha: auditResult.contactForm.hasCaptcha,
          fields: auditResult.contactForm.fields?.slice(0, 20) || [],
          isContactForm: auditResult.contactForm.isContactForm,
          contactScore: auditResult.contactForm.contactScore,
          pageUrl: auditResult.contactForm.pageUrl,
        } : null,
      } : undefined,
      // Scripts can be regenerated, don't store them
      consoleScript: undefined,
      fillScript: undefined,
    };
  };

  // Save campaign to localStorage with error handling
  const saveCampaign = useCallback((updatedCampaign: Campaign) => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      const campaigns = stored ? JSON.parse(stored) as Campaign[] : [];
      const index = campaigns.findIndex(c => c.id === updatedCampaign.id);
      
      // Slim down sites to reduce storage size
      const slimmedSites = updatedCampaign.sites.map(slimSiteForStorage);
      const toSave = { 
        ...updatedCampaign, 
        sites: slimmedSites,
        updatedAt: new Date().toISOString() 
      };
      
      if (index >= 0) {
        campaigns[index] = toSave;
      } else {
        campaigns.push(toSave);
      }
      
      // Try to save, if quota exceeded, keep only last 3 campaigns
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(campaigns));
      } catch (quotaError) {
        console.warn('Storage quota exceeded, keeping only recent campaigns');
        const recentCampaigns = campaigns.slice(-3);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(recentCampaigns));
      }
      
      setCampaign(updatedCampaign); // Keep full data in memory
    } catch (error) {
      console.error('Failed to save campaign:', error);
      setCampaign(updatedCampaign); // Still update in-memory state
    }
  }, []);

  // Update profile
  const updateProfile = useCallback((updates: Partial<ContactProfile>) => {
    setCampaign(prev => {
      const updated = {
        ...prev,
        profile: { ...prev.profile, ...updates, updatedAt: new Date().toISOString() },
      };
      saveCampaign(updated);
      return updated;
    });
  }, [saveCampaign]);

  // Import URLs
  const importUrls = useCallback((urlsText: string) => {
    const urls = urlsText
      .split(/[\n,]+/)
      .map(u => u.trim())
      .filter(u => u.length > 0)
      .map(u => {
        if (!u.startsWith('http://') && !u.startsWith('https://')) {
          return `https://${u}`;
        }
        return u;
      });

    const sites: CampaignSite[] = urls.map(url => ({
      id: crypto.randomUUID(),
      url,
      status: 'pending',
      matchedKeywords: [],
      excluded: false,
      hasForm: false,
      formFields: [],
      emails: [],
      phones: [],
    }));

    setCampaign(prev => {
      const updated = {
        ...prev,
        status: 'importing' as const,
        sites,
        stats: {
          ...prev.stats,
          totalUrls: sites.length,
          audited: 0,
          withForms: 0,
          withEmails: 0,
          filtered: 0,
          errors: 0,
          filled: 0,
        },
      };
      saveCampaign(updated);
      return updated;
    });

    return sites.length;
  }, [saveCampaign]);

  // Audit a single site
  const auditSite = async (site: CampaignSite): Promise<CampaignSite> => {
    try {
      const { data, error } = await supabase.functions.invoke('site-audit', {
        body: { url: site.url },
      });

      if (error) throw error;

      // Check if site was unreachable (new format returns reachable: false)
      if (data && data.reachable === false) {
        return {
          ...site,
          status: 'error',
          error: data.errorType === 'dns_error' 
            ? 'Site introuvable (DNS)' 
            : data.errorType === 'timeout'
              ? 'Délai dépassé'
              : data.errorType === 'ssl_error'
                ? 'Erreur SSL/certificat'
                : data.errorType === 'connection_refused'
                  ? 'Connexion refusée'
                  : 'Site inaccessible',
          auditedAt: new Date().toISOString(),
        };
      }

      const auditResult = data as SiteAuditResult;
      const contactForm = auditResult.contactForm;

      return {
        ...site,
        status: 'success',
        auditResult,
        hasForm: !!contactForm,
        formFields: contactForm?.fields || [],
        formPageUrl: auditResult.formPageUrl || contactForm?.pageUrl || undefined,
        emails: auditResult.emails || [],
        phones: auditResult.phones || [],
        auditedAt: new Date().toISOString(),
      };
    } catch (err) {
      return {
        ...site,
        status: 'error',
        error: err instanceof Error ? err.message : 'Erreur inconnue',
      };
    }
  };

  // Run batch audit
  const runAudit = useCallback(async () => {
    setIsProcessing(true);
    setCampaign(prev => ({ ...prev, status: 'auditing' }));

    const updatedSites = [...campaign.sites];
    let stats = { ...campaign.stats };

    for (let i = 0; i < updatedSites.length; i++) {
      setCurrentSiteIndex(i);
      
      if (updatedSites[i].status !== 'pending') continue;

      updatedSites[i] = { ...updatedSites[i], status: 'auditing' };
      setCampaign(prev => ({ ...prev, sites: [...updatedSites] }));

      const audited = await auditSite(updatedSites[i]);
      
      // Apply filtering criteria
      const { matches, reason } = siteMatchesCriteria(audited, campaign.criteria);
      
      if (!matches) {
        audited.excluded = true;
        audited.excludeReason = reason;
        audited.status = 'filtered';
        stats.filtered++;
      } else {
        if (audited.hasForm) stats.withForms++;
        if (audited.emails.length > 0) stats.withEmails++;
        if (audited.status === 'error') stats.errors++;
      }
      
      stats.audited++;
      updatedSites[i] = audited;

      // Generate fill script if has form
      if (audited.hasForm && audited.formFields.length > 0) {
        const { bookmarklet, consoleScript, mappings, unmappedFields } = generateAutoFillScript(
          audited.url,
          audited.formFields,
          campaign.profile
        );
        updatedSites[i].fillScript = bookmarklet;
        updatedSites[i].consoleScript = consoleScript;
        updatedSites[i].fillMappings = mappings;
        updatedSites[i].unmappedFields = unmappedFields;
      }

      setCampaign(prev => {
        const updated = { ...prev, sites: [...updatedSites], stats: { ...stats } };
        saveCampaign(updated);
        return updated;
      });
    }

    setCampaign(prev => {
      const updated: Campaign = { ...prev, status: 'ready', sites: updatedSites, stats };
      saveCampaign(updated);
      return updated;
    });

    setIsProcessing(false);
  }, [campaign, saveCampaign]);

  // Submit form automatically via server (internal, does not update state)
  const submitFormInternal = useCallback(async (site: CampaignSite): Promise<{ success: boolean; error?: string }> => {
    if (!site.hasForm || !site.fillMappings || site.fillMappings.length === 0) {
      return { success: false, error: 'Pas de formulaire ou mappings' };
    }

    const formPageUrl = site.formPageUrl || site.url;
    
    // Build form data from mappings
    const formData = site.fillMappings.map(m => ({
      name: m.selector.startsWith('#') 
        ? m.selector.slice(1) // Remove # for ID selectors
        : m.selector.match(/\[name="([^"]+)"\]/)?.[1] || m.selector, // Extract name from attribute selector
      value: m.value,
    }));

    try {
      const { data, error } = await supabase.functions.invoke('submit-form', {
        body: {
          url: formPageUrl,
          formData,
        },
      });

      if (error) {
        return { success: false, error: error.message };
      }

      return { 
        success: data?.success ?? false, 
        error: data?.error,
      };
    } catch (err) {
      return { 
        success: false, 
        error: err instanceof Error ? err.message : 'Erreur inconnue',
      };
    }
  }, []);

  // Submit form and update site state with result
  const submitForm = useCallback(async (site: CampaignSite): Promise<{ success: boolean; error?: string }> => {
    const result = await submitFormInternal(site);
    
    // Update site state with result
    setCampaign(prev => {
      const sites = prev.sites.map(s => {
        if (s.id !== site.id) return s;
        
        if (result.success) {
          return { ...s, status: 'filled' as const, filledAt: new Date().toISOString(), error: undefined };
        } else {
          return { ...s, error: result.error };
        }
      });
      
      const filled = sites.filter(s => s.status === 'filled').length;
      const updated = { ...prev, sites, stats: { ...prev.stats, filled } };
      saveCampaign(updated);
      return updated;
    });
    
    return result;
  }, [submitFormInternal, saveCampaign]);

  // Submit all forms automatically
  const submitAllForms = useCallback(async (
    onProgress?: (current: number, total: number, site: CampaignSite, result: { success: boolean; error?: string }) => void
  ) => {
    const sitesToSubmit = campaign.sites.filter(s => 
      s.hasForm && 
      !s.excluded && 
      s.status !== 'filled' && 
      s.status !== 'error' &&
      s.fillMappings && 
      s.fillMappings.length > 0 &&
      !s.auditResult?.contactForm?.hasCaptcha // Skip sites with CAPTCHA
    );

    setIsProcessing(true);
    const updatedSites = [...campaign.sites];
    let successCount = 0;
    let errorCount = 0;

    for (let i = 0; i < sitesToSubmit.length; i++) {
      const site = sitesToSubmit[i];
      setCurrentSiteIndex(i);

      const result = await submitFormInternal(site);
      
      // Update site status
      const siteIndex = updatedSites.findIndex(s => s.id === site.id);
      if (siteIndex >= 0) {
        if (result.success) {
          updatedSites[siteIndex] = {
            ...updatedSites[siteIndex],
            status: 'filled',
            filledAt: new Date().toISOString(),
            error: undefined,
          };
          successCount++;
        } else {
          updatedSites[siteIndex] = {
            ...updatedSites[siteIndex],
            error: result.error,
          };
          errorCount++;
        }
      }

      // Callback for progress updates
      onProgress?.(i + 1, sitesToSubmit.length, site, result);

      // Save progress
      setCampaign(prev => {
        const updated = {
          ...prev,
          sites: [...updatedSites],
          stats: { ...prev.stats, filled: updatedSites.filter(s => s.status === 'filled').length },
        };
        saveCampaign(updated);
        return updated;
      });

      // Small delay between submissions to be polite
      if (i < sitesToSubmit.length - 1) {
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
    }

    setIsProcessing(false);
    return { successCount, errorCount, total: sitesToSubmit.length };
  }, [campaign, saveCampaign, submitFormInternal]);

  // Mark site as filled
  const markSiteFilled = useCallback((siteId: string) => {
    setCampaign(prev => {
      const sites = prev.sites.map(s => 
        s.id === siteId ? { ...s, status: 'filled' as const, filledAt: new Date().toISOString() } : s
      );
      const filled = sites.filter(s => s.status === 'filled').length;
      const updated = { ...prev, sites, stats: { ...prev.stats, filled } };
      saveCampaign(updated);
      return updated;
    });
  }, [saveCampaign]);

  // Update custom field values for a site and regenerate mappings
  const updateSiteCustomValues = useCallback((siteId: string, customValues: Record<string, string>) => {
    setCampaign(prev => {
      const sites = prev.sites.map(site => {
        if (site.id !== siteId) return site;
        
        // Merge new custom values with existing ones
        const mergedCustomValues = {
          ...site.customFieldValues,
          ...customValues,
        };
        
        // Regenerate scripts with custom values
        if (site.formFields && site.formFields.length > 0) {
          const { bookmarklet, consoleScript, mappings, unmappedFields } = generateAutoFillScript(
            site.url,
            site.formFields,
            prev.profile,
            mergedCustomValues
          );
          
          return {
            ...site,
            customFieldValues: mergedCustomValues,
            fillScript: bookmarklet,
            consoleScript: consoleScript,
            fillMappings: mappings,
            unmappedFields: unmappedFields,
          };
        }
        
        return {
          ...site,
          customFieldValues: mergedCustomValues,
        };
      });
      
      const updated = { ...prev, sites };
      saveCampaign(updated);
      return updated;
    });
  }, [saveCampaign]);


  // Reset campaign
  const resetCampaign = useCallback(() => {
    const newCampaign = createEmptyCampaign();
    setCampaign(newCampaign);
    return newCampaign;
  }, []);

  // Get all saved campaigns
  const getSavedCampaigns = useCallback((): Campaign[] => {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored ? JSON.parse(stored) : [];
  }, []);

  // Delete campaign
  const deleteCampaign = useCallback((id: string) => {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      const campaigns = JSON.parse(stored) as Campaign[];
      const filtered = campaigns.filter(c => c.id !== id);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(filtered));
    }
  }, []);

  return {
    campaign,
    setCampaign,
    isProcessing,
    currentSiteIndex,
    updateProfile,
    importUrls,
    runAudit,
    submitForm,
    submitAllForms,
    markSiteFilled,
    updateSiteCustomValues,
    resetCampaign,
    loadCampaign,
    saveCampaign,
    getSavedCampaigns,
    deleteCampaign,
  };
}
