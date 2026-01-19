import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Zap, CheckCircle2 } from 'lucide-react';
import { FIELD_GROUPS, FIELD_LABELS, type MetadataField, type EnrichmentConfig } from '@/types/metadata';

interface FieldSelectorProps {
  config: EnrichmentConfig;
  onChange: (config: EnrichmentConfig) => void;
}

export function FieldSelector({ config, onChange }: FieldSelectorProps) {
  const toggleGroup = (groupFields: MetadataField[]) => {
    const allSelected = groupFields.every(f => config.fields.includes(f));
    if (allSelected) {
      onChange({
        ...config,
        fields: config.fields.filter(f => !groupFields.includes(f)),
      });
    } else {
      const newFields = [...new Set([...config.fields, ...groupFields])];
      onChange({ ...config, fields: newFields });
    }
  };

  const toggleField = (field: MetadataField) => {
    if (config.fields.includes(field)) {
      onChange({
        ...config,
        fields: config.fields.filter(f => f !== field),
      });
    } else {
      onChange({
        ...config,
        fields: [...config.fields, field],
      });
    }
  };

  const toggleValidOnly = (checked: boolean) => {
    onChange({
      ...config,
      validOnly: checked,
      fields: checked ? [] : ['title', 'meta_description'], // Reset to basic when switching
    });
  };

  return (
    <Card className="border-accent/20">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Zap className="w-4 h-4 text-accent" />
            <CardTitle className="text-base">Mode de vérification</CardTitle>
          </div>
          <Badge variant={config.validOnly ? "default" : "secondary"} className="text-xs">
            {config.validOnly ? 'TURBO' : `${config.fields.length} champs`}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Turbo mode toggle */}
        <div className="flex items-center justify-between p-3 rounded-lg bg-accent/10 border border-accent/20">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="w-5 h-5 text-accent" />
            <div>
              <Label className="font-medium cursor-pointer">Mode TURBO</Label>
              <p className="text-xs text-muted-foreground">
                Vérifie uniquement si le lien est valide (⚡ 10x plus rapide)
              </p>
            </div>
          </div>
          <Switch
            checked={config.validOnly}
            onCheckedChange={toggleValidOnly}
          />
        </div>

        {/* Field groups - only show if not in validOnly mode */}
        {!config.validOnly && (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Moins de champs = plus rapide
            </p>
            {FIELD_GROUPS.map((group) => {
              const allSelected = group.fields.every(f => config.fields.includes(f));
              const someSelected = group.fields.some(f => config.fields.includes(f));
              
              return (
                <div key={group.id} className="space-y-2">
                  <div 
                    className="flex items-center gap-2 cursor-pointer"
                    onClick={() => toggleGroup(group.fields)}
                  >
                    <Checkbox
                      checked={allSelected}
                      className={someSelected && !allSelected ? 'opacity-50' : ''}
                    />
                    <Label className="cursor-pointer font-medium text-sm">
                      {group.label}
                    </Label>
                  </div>
                  <div className="flex flex-wrap gap-1.5 ml-6">
                    {group.fields.map((field) => (
                      <Badge
                        key={field}
                        variant={config.fields.includes(field) ? "default" : "outline"}
                        className="cursor-pointer text-xs"
                        onClick={() => toggleField(field)}
                      >
                        {FIELD_LABELS[field]}
                      </Badge>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
