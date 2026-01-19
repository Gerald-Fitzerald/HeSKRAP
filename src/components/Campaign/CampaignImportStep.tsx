import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { TargetCriteria } from '@/types/campaign';
import { Link, Filter, ArrowRight, ArrowLeft, X } from 'lucide-react';

interface CampaignImportStepProps {
  criteria: TargetCriteria;
  onCriteriaChange: (criteria: Partial<TargetCriteria>) => void;
  onImportUrls: (urls: string) => number;
  importedCount: number;
  onNext: () => void;
  onBack: () => void;
}

export function CampaignImportStep({
  criteria,
  onCriteriaChange,
  onImportUrls,
  importedCount,
  onNext,
  onBack,
}: CampaignImportStepProps) {
  const [urlsText, setUrlsText] = useState('');
  const [keywordInput, setKeywordInput] = useState('');
  const [excludeKeywordInput, setExcludeKeywordInput] = useState('');

  const handleImport = () => {
    onImportUrls(urlsText);
  };

  const addKeyword = () => {
    if (keywordInput.trim()) {
      onCriteriaChange({ 
        keywords: [...criteria.keywords, keywordInput.trim()] 
      });
      setKeywordInput('');
    }
  };

  const removeKeyword = (kw: string) => {
    onCriteriaChange({ 
      keywords: criteria.keywords.filter(k => k !== kw) 
    });
  };

  const addExcludeKeyword = () => {
    if (excludeKeywordInput.trim()) {
      onCriteriaChange({ 
        excludeKeywords: [...criteria.excludeKeywords, excludeKeywordInput.trim()] 
      });
      setExcludeKeywordInput('');
    }
  };

  const removeExcludeKeyword = (kw: string) => {
    onCriteriaChange({ 
      excludeKeywords: criteria.excludeKeywords.filter(k => k !== kw) 
    });
  };

  const isValid = importedCount > 0;

  return (
    <div className="space-y-6">
      {/* URLs Import */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg flex items-center gap-2">
            <Link className="h-5 w-5" />
            Importer les URLs cibles
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label>URLs (une par ligne ou séparées par virgule)</Label>
            <Textarea
              value={urlsText}
              onChange={(e) => setUrlsText(e.target.value)}
              placeholder="example.com&#10;autre-site.fr&#10;..."
              rows={8}
              className="font-mono text-sm"
            />
          </div>
          <div className="flex items-center justify-between">
            <Button onClick={handleImport} variant="secondary">
              Importer
            </Button>
            {importedCount > 0 && (
              <Badge variant="default" className="text-sm">
                {importedCount} URLs importées
              </Badge>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Filtering Criteria */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg flex items-center gap-2">
            <Filter className="h-5 w-5" />
            Critères de filtrage (optionnel)
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Include Keywords */}
          <div>
            <Label>Mots-clés à rechercher (URL ou métadonnées)</Label>
            <div className="flex gap-2 mt-1">
              <Input
                value={keywordInput}
                onChange={(e) => setKeywordInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && addKeyword()}
                placeholder="Ex: agence, consultant, etc."
              />
              <Button onClick={addKeyword} variant="outline" size="sm">
                Ajouter
              </Button>
            </div>
            {criteria.keywords.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-2">
                {criteria.keywords.map((kw, i) => (
                  <Badge key={i} variant="secondary" className="gap-1">
                    {kw}
                    <X 
                      className="h-3 w-3 cursor-pointer hover:text-destructive" 
                      onClick={() => removeKeyword(kw)}
                    />
                  </Badge>
                ))}
              </div>
            )}
          </div>

          {/* Exclude Keywords */}
          <div>
            <Label>Mots-clés à exclure</Label>
            <div className="flex gap-2 mt-1">
              <Input
                value={excludeKeywordInput}
                onChange={(e) => setExcludeKeywordInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && addExcludeKeyword()}
                placeholder="Ex: spam, test, etc."
              />
              <Button onClick={addExcludeKeyword} variant="outline" size="sm">
                Ajouter
              </Button>
            </div>
            {criteria.excludeKeywords.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-2">
                {criteria.excludeKeywords.map((kw, i) => (
                  <Badge key={i} variant="outline" className="gap-1 text-destructive border-destructive/50">
                    {kw}
                    <X 
                      className="h-3 w-3 cursor-pointer" 
                      onClick={() => removeExcludeKeyword(kw)}
                    />
                  </Badge>
                ))}
              </div>
            )}
          </div>

          {/* Switches */}
          <div className="space-y-3 pt-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="must-form" className="cursor-pointer">
                Uniquement les sites avec formulaire de contact
              </Label>
              <Switch
                id="must-form"
                checked={criteria.mustHaveForm}
                onCheckedChange={(checked) => onCriteriaChange({ mustHaveForm: checked })}
              />
            </div>
            <div className="flex items-center justify-between">
              <Label htmlFor="must-email" className="cursor-pointer">
                Garder aussi si email trouvé (sans formulaire)
              </Label>
              <Switch
                id="must-email"
                checked={criteria.mustHaveEmail}
                onCheckedChange={(checked) => onCriteriaChange({ mustHaveEmail: checked })}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Navigation */}
      <div className="flex gap-3">
        <Button onClick={onBack} variant="outline" className="flex-1">
          <ArrowLeft className="h-4 w-4 mr-2" />
          Retour
        </Button>
        <Button onClick={onNext} disabled={!isValid} className="flex-1">
          Lancer l'analyse
          <ArrowRight className="h-4 w-4 ml-2" />
        </Button>
      </div>
    </div>
  );
}
