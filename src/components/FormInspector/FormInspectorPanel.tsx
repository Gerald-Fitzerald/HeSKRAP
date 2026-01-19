import { useState } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Search, FileCode, AlertCircle, Loader2, MapPin } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { FormInspectResult } from '@/types/form-inspector';
import { FormInspectorResults } from './FormInspectorResults';
import { ContactFormFinder } from './ContactFormFinder';
import { toast } from 'sonner';

export function FormInspectorPanel() {
  const [activeTab, setActiveTab] = useState<'analyze' | 'find'>('analyze');
  const [mode, setMode] = useState<'url' | 'html'>('url');
  const [urlInput, setUrlInput] = useState('');
  const [htmlInput, setHtmlInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<FormInspectResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleAnalyze = async () => {
    setError(null);
    setResult(null);
    setIsLoading(true);

    try {
      const payload = mode === 'url' 
        ? { url: urlInput.trim() }
        : { html: htmlInput.trim() };

      if (mode === 'url' && !urlInput.trim()) {
        throw new Error('Veuillez entrer une URL');
      }
      if (mode === 'html' && !htmlInput.trim()) {
        throw new Error('Veuillez coller du HTML');
      }

      const { data, error: fnError } = await supabase.functions.invoke('form-inspect', {
        body: payload
      });

      if (fnError) {
        throw new Error(fnError.message || 'Erreur lors de l\'analyse');
      }

      if (data.error) {
        throw new Error(data.error);
      }

      setResult(data as FormInspectResult);
      
      if (data.forms.length === 0) {
        toast.info('Aucun formulaire détecté sur cette page');
      } else {
        toast.success(`${data.forms.length} formulaire(s) détecté(s)`);
      }
    } catch (err: any) {
      setError(err.message);
      toast.error(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSelectUrlFromFinder = (url: string) => {
    setUrlInput(url);
    setMode('url');
    setActiveTab('analyze');
    toast.info('URL sélectionnée - cliquez sur Analyser');
  };

  return (
    <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as 'analyze' | 'find')} className="space-y-4">
      <TabsList className="grid w-full grid-cols-2">
        <TabsTrigger value="analyze" className="flex items-center gap-2">
          <FileCode className="h-4 w-4" />
          Analyser un formulaire
        </TabsTrigger>
        <TabsTrigger value="find" className="flex items-center gap-2">
          <MapPin className="h-4 w-4" />
          Trouver le contact
        </TabsTrigger>
      </TabsList>

      <TabsContent value="analyze">
        <Card className="border-border/50">
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-2 text-lg">
              <FileCode className="h-5 w-5 text-primary" />
              Form Inspector / Blueprint
            </CardTitle>
            <CardDescription>
              Analysez les formulaires d'une page pour obtenir leur structure détaillée
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Mode Toggle */}
            <div className="flex items-center gap-4">
              <Label htmlFor="mode-toggle" className="text-sm text-muted-foreground">
                Mode :
              </Label>
              <div className="flex items-center gap-2">
                <span className={mode === 'url' ? 'text-foreground font-medium' : 'text-muted-foreground'}>
                  URL
                </span>
                <Switch
                  id="mode-toggle"
                  checked={mode === 'html'}
                  onCheckedChange={(checked) => setMode(checked ? 'html' : 'url')}
                />
                <span className={mode === 'html' ? 'text-foreground font-medium' : 'text-muted-foreground'}>
                  Coller HTML
                </span>
              </div>
            </div>

            {/* Input Section */}
            {mode === 'url' ? (
              <div className="space-y-2">
                <Label htmlFor="url-input">URL de la page</Label>
                <Input
                  id="url-input"
                  type="url"
                  placeholder="https://exemple.com/contact"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  className="font-mono text-sm"
                />
              </div>
            ) : (
              <div className="space-y-2">
                <Label htmlFor="html-input">Code HTML</Label>
                <Textarea
                  id="html-input"
                  placeholder="<form>...</form>"
                  value={htmlInput}
                  onChange={(e) => setHtmlInput(e.target.value)}
                  className="font-mono text-xs min-h-[150px]"
                />
              </div>
            )}

            {/* Analyze Button */}
            <Button 
              onClick={handleAnalyze} 
              disabled={isLoading}
              className="w-full"
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Analyse en cours...
                </>
              ) : (
                <>
                  <Search className="h-4 w-4 mr-2" />
                  Analyser
                </>
              )}
            </Button>

            {/* Error Display */}
            {error && (
              <div className="flex items-center gap-2 p-3 rounded-md bg-destructive/10 text-destructive text-sm">
                <AlertCircle className="h-4 w-4 flex-shrink-0" />
                {error}
              </div>
            )}

            {/* Results */}
            {result && <FormInspectorResults result={result} />}

            {/* Disclaimer */}
            <p className="text-xs text-muted-foreground text-center pt-2">
              Outil d'audit du HTML / usage autorisé uniquement
            </p>
          </CardContent>
        </Card>
      </TabsContent>

      <TabsContent value="find">
        <ContactFormFinder onSelectUrl={handleSelectUrlFromFinder} />
      </TabsContent>
    </Tabs>
  );
}
