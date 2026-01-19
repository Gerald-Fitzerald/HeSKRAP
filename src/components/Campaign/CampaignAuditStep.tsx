import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Campaign, CampaignSite } from '@/types/campaign';
import { Search, CheckCircle2, XCircle, Filter, Loader2 } from 'lucide-react';

interface CampaignAuditStepProps {
  campaign: Campaign;
  currentSiteIndex: number;
  isProcessing: boolean;
}

export function CampaignAuditStep({
  campaign,
  currentSiteIndex,
  isProcessing,
}: CampaignAuditStepProps) {
  const progress = campaign.stats.totalUrls > 0 
    ? (campaign.stats.audited / campaign.stats.totalUrls) * 100 
    : 0;

  const getStatusIcon = (site: CampaignSite) => {
    switch (site.status) {
      case 'auditing':
        return <Loader2 className="h-4 w-4 animate-spin text-primary" />;
      case 'success':
        return <CheckCircle2 className="h-4 w-4 text-green-500" />;
      case 'error':
        return <XCircle className="h-4 w-4 text-destructive" />;
      case 'filtered':
        return <Filter className="h-4 w-4 text-orange-500" />;
      default:
        return <div className="h-4 w-4 rounded-full bg-muted" />;
    }
  };

  return (
    <div className="space-y-6">
      {/* Progress */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg flex items-center gap-2">
            <Search className="h-5 w-5" />
            Analyse en cours
            {isProcessing && <Loader2 className="h-4 w-4 animate-spin ml-2" />}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Progress value={progress} className="h-3" />
          
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">
              {campaign.stats.audited} / {campaign.stats.totalUrls} sites analysés
            </span>
            <span className="font-medium">{Math.round(progress)}%</span>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-4 gap-3 pt-2">
            <div className="text-center p-2 rounded-lg bg-green-500/10">
              <div className="text-2xl font-bold text-green-600">{campaign.stats.withForms}</div>
              <div className="text-xs text-muted-foreground">Avec form</div>
            </div>
            <div className="text-center p-2 rounded-lg bg-blue-500/10">
              <div className="text-2xl font-bold text-blue-600">{campaign.stats.withEmails}</div>
              <div className="text-xs text-muted-foreground">Avec email</div>
            </div>
            <div className="text-center p-2 rounded-lg bg-orange-500/10">
              <div className="text-2xl font-bold text-orange-600">{campaign.stats.filtered}</div>
              <div className="text-xs text-muted-foreground">Filtrés</div>
            </div>
            <div className="text-center p-2 rounded-lg bg-destructive/10">
              <div className="text-2xl font-bold text-destructive">{campaign.stats.errors}</div>
              <div className="text-xs text-muted-foreground">Erreurs</div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Live feed */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm text-muted-foreground">Derniers sites analysés</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="max-h-[300px] overflow-y-auto space-y-1.5">
            {campaign.sites
              .slice(Math.max(0, currentSiteIndex - 10), currentSiteIndex + 1)
              .reverse()
              .map((site) => (
                <div
                  key={site.id}
                  className="flex items-center gap-2 p-2 rounded-lg bg-muted/30 text-sm"
                >
                  {getStatusIcon(site)}
                  <span className="truncate flex-1 font-mono text-xs">
                    {new URL(site.url).hostname}
                  </span>
                  {site.hasForm && (
                    <Badge variant="secondary" className="text-xs">Form</Badge>
                  )}
                  {site.emails.length > 0 && (
                    <Badge variant="outline" className="text-xs">Email</Badge>
                  )}
                  {site.excluded && (
                    <Badge variant="outline" className="text-xs text-orange-600">
                      Filtré
                    </Badge>
                  )}
                </div>
              ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
