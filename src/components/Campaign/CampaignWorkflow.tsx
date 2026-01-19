import React, { useState, useEffect } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useCampaign } from '@/hooks/useCampaign';
import { CampaignProfileStep } from './CampaignProfileStep';
import { CampaignImportStep } from './CampaignImportStep';
import { CampaignAuditStep } from './CampaignAuditStep';
import { CampaignResultsStep } from './CampaignResultsStep';
import { TargetCriteria } from '@/types/campaign';
import { User, Link, Search, Zap, CheckCircle2 } from 'lucide-react';

type Step = 'profile' | 'import' | 'audit' | 'results';

const STEPS: { id: Step; label: string; icon: React.ReactNode }[] = [
  { id: 'profile', label: 'Profil', icon: <User className="h-4 w-4" /> },
  { id: 'import', label: 'Import', icon: <Link className="h-4 w-4" /> },
  { id: 'audit', label: 'Analyse', icon: <Search className="h-4 w-4" /> },
  { id: 'results', label: 'Résultats', icon: <Zap className="h-4 w-4" /> },
];

export function CampaignWorkflow() {
  const [currentStep, setCurrentStep] = useState<Step>('profile');
  const {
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
    saveCampaign,
  } = useCampaign();


  // Auto-advance when audit completes
  useEffect(() => {
    if (campaign.status === 'ready' && currentStep === 'audit') {
      setCurrentStep('results');
    }
  }, [campaign.status, currentStep]);

  const handleCriteriaChange = (updates: Partial<TargetCriteria>) => {
    setCampaign(prev => ({
      ...prev,
      criteria: { ...prev.criteria, ...updates },
    }));
  };

  const handleImportUrls = (urlsText: string) => {
    return importUrls(urlsText);
  };

  const handleStartAudit = async () => {
    setCurrentStep('audit');
    saveCampaign(campaign);
    await runAudit();
  };

  const handleReset = () => {
    resetCampaign();
    setCurrentStep('profile');
  };

  const getStepStatus = (step: Step): 'completed' | 'current' | 'upcoming' => {
    const stepOrder: Step[] = ['profile', 'import', 'audit', 'results'];
    const currentIndex = stepOrder.indexOf(currentStep);
    const stepIndex = stepOrder.indexOf(step);
    
    if (stepIndex < currentIndex) return 'completed';
    if (stepIndex === currentIndex) return 'current';
    return 'upcoming';
  };

  return (
    <div className="space-y-6">
      {/* Progress Steps */}
      <Card>
        <CardContent className="p-4">
          <div className="flex items-center justify-between">
            {STEPS.map((step, index) => {
              const status = getStepStatus(step.id);
              return (
                <React.Fragment key={step.id}>
                  <div className="flex items-center gap-2">
                    <div
                      className={`w-8 h-8 rounded-full flex items-center justify-center ${
                        status === 'completed'
                          ? 'bg-primary text-primary-foreground'
                          : status === 'current'
                          ? 'bg-primary/20 text-primary border-2 border-primary'
                          : 'bg-muted text-muted-foreground'
                      }`}
                    >
                      {status === 'completed' ? (
                        <CheckCircle2 className="h-4 w-4" />
                      ) : (
                        step.icon
                      )}
                    </div>
                    <span
                      className={`text-sm font-medium ${
                        status === 'current' ? 'text-primary' : 'text-muted-foreground'
                      }`}
                    >
                      {step.label}
                    </span>
                  </div>
                  {index < STEPS.length - 1 && (
                    <div
                      className={`flex-1 h-0.5 mx-2 ${
                        getStepStatus(STEPS[index + 1].id) !== 'upcoming'
                          ? 'bg-primary'
                          : 'bg-muted'
                      }`}
                    />
                  )}
                </React.Fragment>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Campaign name badge */}
      {campaign.name && currentStep !== 'profile' && (
        <div className="flex justify-center">
          <Badge variant="outline" className="text-sm">
            {campaign.name}
          </Badge>
        </div>
      )}

      {/* Step Content */}
      {currentStep === 'profile' && (
        <CampaignProfileStep
          profile={campaign.profile}
          campaignName={campaign.name}
          campaignDescription={campaign.description}
          onProfileChange={updateProfile}
          onCampaignNameChange={(name) => setCampaign(prev => ({ ...prev, name }))}
          onCampaignDescriptionChange={(desc) => setCampaign(prev => ({ ...prev, description: desc }))}
          onNext={() => setCurrentStep('import')}
        />
      )}

      {currentStep === 'import' && (
        <CampaignImportStep
          criteria={campaign.criteria}
          onCriteriaChange={handleCriteriaChange}
          onImportUrls={handleImportUrls}
          importedCount={campaign.stats.totalUrls}
          onNext={handleStartAudit}
          onBack={() => setCurrentStep('profile')}
        />
      )}

      {currentStep === 'audit' && (
        <CampaignAuditStep
          campaign={campaign}
          currentSiteIndex={currentSiteIndex}
          isProcessing={isProcessing}
        />
      )}

      {currentStep === 'results' && (
        <CampaignResultsStep
          campaign={campaign}
          onMarkFilled={markSiteFilled}
          onSubmitForm={submitForm}
          onSubmitAllForms={submitAllForms}
          onUpdateCustomValues={updateSiteCustomValues}
          isProcessing={isProcessing}
          currentSiteIndex={currentSiteIndex}
          onReset={handleReset}
        />
      )}

    </div>
  );
}
