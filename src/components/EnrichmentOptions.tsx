import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Settings, Play, Link2, List } from 'lucide-react';
import { FieldSelector } from '@/components/FieldSelector';
import type { ParsedFileData, EnrichmentConfig } from '@/types/metadata';

interface EnrichmentOptionsProps {
  data?: ParsedFileData | null;
  pastedUrls?: string[] | null;
  selectedColumn?: number;
  onColumnChange?: (column: number) => void;
  addHttps: boolean;
  onAddHttpsChange: (value: boolean) => void;
  maxRows: number;
  onMaxRowsChange: (value: number) => void;
  onStart: () => void;
  isProcessing?: boolean;
  config: EnrichmentConfig;
  onConfigChange: (config: EnrichmentConfig) => void;
}

export function EnrichmentOptions({
  data,
  pastedUrls,
  selectedColumn = 0,
  onColumnChange,
  addHttps,
  onAddHttpsChange,
  maxRows,
  onMaxRowsChange,
  onStart,
  isProcessing,
  config,
  onConfigChange,
}: EnrichmentOptionsProps) {
  const totalItems = pastedUrls ? pastedUrls.length : (data?.rows.length || 0);
  const isPasteMode = !!pastedUrls;

  return (
    <div className="space-y-4">
      {/* Field Selector */}
      <FieldSelector config={config} onChange={onConfigChange} />
      
      <Card className="card-shadow animate-slide-up">
        <CardHeader className="pb-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
              <Settings className="w-5 h-5 text-primary" />
            </div>
            <div>
              <CardTitle className="text-lg">Options d'enrichissement</CardTitle>
              <CardDescription>Configurez les paramètres avant de lancer</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* URL Column Selection - Only for file mode */}
          {!isPasteMode && data && onColumnChange && (
            <div className="space-y-2">
              <Label htmlFor="url-column" className="flex items-center gap-2">
                <Link2 className="w-4 h-4" />
                Colonne contenant les URLs
              </Label>
              <Select
                value={String(selectedColumn)}
                onValueChange={(value) => onColumnChange(Number(value))}
              >
                <SelectTrigger id="url-column">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {data.headers.map((header, index) => (
                    <SelectItem key={index} value={String(index)}>
                      {header || `Colonne ${index + 1}`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {/* Paste mode info */}
          {isPasteMode && (
            <div className="flex items-center gap-3 p-3 rounded-lg bg-accent/10 border border-accent/20">
              <List className="w-5 h-5 text-accent" />
              <div>
                <p className="font-medium text-sm">{pastedUrls.length} URLs collées</p>
                <p className="text-xs text-muted-foreground">Prêtes à être enrichies</p>
              </div>
            </div>
          )}

          {/* Options */}
          <div className="space-y-4">
            <div className="flex items-center space-x-3 p-3 rounded-lg bg-muted/50">
              <Checkbox
                id="add-https"
                checked={addHttps}
                onCheckedChange={(checked) => onAddHttpsChange(checked === true)}
              />
              <div className="space-y-0.5">
                <Label htmlFor="add-https" className="cursor-pointer font-medium">
                  Ajouter https:// si manquant
                </Label>
                <p className="text-xs text-muted-foreground">
                  Normalise les URLs sans protocole
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="max-rows">Limiter à (lignes)</Label>
              <Input
                id="max-rows"
                type="number"
                min={1}
                max={500000}
                value={maxRows}
                onChange={(e) => onMaxRowsChange(Number(e.target.value) || 500000)}
                className="max-w-32"
              />
              <p className="text-xs text-muted-foreground">
                {totalItems.toLocaleString()} {isPasteMode ? 'URLs' : 'lignes'} au total • Max 500 000
              </p>
            </div>
          </div>

          {/* Start Button */}
          <Button 
            size="lg" 
            className="w-full bg-accent hover:bg-accent/90 text-accent-foreground"
            onClick={onStart}
            disabled={isProcessing}
          >
            <Play className="w-4 h-4 mr-2" />
            {isProcessing 
              ? 'Traitement en cours...' 
              : config.validOnly 
                ? '⚡ Vérification TURBO' 
                : 'Lancer l\'enrichissement'}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
