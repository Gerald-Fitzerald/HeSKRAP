import { useState, useMemo } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Download, FileJson, FileSpreadsheet, AlertTriangle, CheckCircle, Bot, MousePointer, Mail } from 'lucide-react';
import { FormInspectResult, FormField, FormData } from '@/types/form-inspector';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

interface FormInspectorResultsProps {
  result: FormInspectResult;
}

// Detect if a form is likely a contact form based on its fields
function isContactForm(form: FormData): { isContact: boolean; confidence: number } {
  let confidence = 0;
  
  const fields = form.fields;
  
  // Check for typical contact form fields
  const hasEmail = fields.some(f => f.intent === 'EMAIL' || f.type === 'email');
  const hasName = fields.some(f => ['FULL_NAME', 'FIRST_NAME', 'LAST_NAME'].includes(f.intent));
  const hasPhone = fields.some(f => f.intent === 'PHONE' || f.type === 'tel');
  const hasMessage = fields.some(f => f.intent === 'MESSAGE' || f.tag === 'textarea');
  const hasSubject = fields.some(f => f.intent === 'SUBJECT');
  const hasCompany = fields.some(f => f.intent === 'COMPANY');
  
  if (hasEmail) confidence += 25;
  if (hasName) confidence += 15;
  if (hasPhone) confidence += 10;
  if (hasMessage) confidence += 35;
  if (hasSubject) confidence += 10;
  if (hasCompany) confidence += 5;
  
  // A form with email + message is very likely a contact form
  if (hasEmail && hasMessage) confidence += 20;
  
  // Check form action/method for contact indicators
  const action = (form.action || '').toLowerCase();
  if (/contact|message|enquiry|feedback/.test(action)) confidence += 20;
  
  // Penalty for forms that look like search/login/newsletter
  const isLikelySearch = fields.length <= 2 && fields.some(f => 
    (f.name || '').toLowerCase().includes('search') || 
    (f.name || '').toLowerCase() === 'q'
  );
  const isLikelyLogin = fields.some(f => f.type === 'password');
  const isLikelyNewsletter = fields.length <= 2 && hasEmail && !hasMessage;
  
  if (isLikelySearch) confidence -= 50;
  if (isLikelyLogin) confidence -= 50;
  if (isLikelyNewsletter) confidence -= 30;
  
  return {
    isContact: confidence >= 50,
    confidence: Math.max(0, Math.min(100, confidence))
  };
}

export function FormInspectorResults({ result }: FormInspectorResultsProps) {
  const [selectedFormIndex, setSelectedFormIndex] = useState(0);
  const selectedForm = result.forms[selectedFormIndex];

  // Analyze all forms to find which one is the contact form
  const formAnalysis = useMemo(() => {
    return result.forms.map((form, index) => ({
      index,
      ...isContactForm(form)
    }));
  }, [result.forms]);
  
  // Find the best contact form (highest confidence >= 50)
  const contactFormIndex = useMemo(() => {
    const contactForms = formAnalysis.filter(f => f.isContact);
    if (contactForms.length === 0) return -1;
    return contactForms.reduce((best, current) => 
      current.confidence > formAnalysis[best].confidence ? current.index : best
    , contactForms[0].index);
  }, [formAnalysis]);

  const exportJSON = () => {
    const blob = new Blob([JSON.stringify(result, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `form-blueprint-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('JSON exporté');
  };

  const exportCSV = () => {
    const headers = [
      'url', 'form_index', 'action', 'method',
      'field_tag', 'field_type', 'name', 'id', 'label',
      'required', 'placeholder', 'autocomplete',
      'intent', 'intentScore',
      'hasCaptcha', 'hasHoneypotLikely'
    ];

    const rows: string[][] = [];
    
    for (const form of result.forms) {
      for (const field of form.fields) {
        rows.push([
          result.source.url || '',
          form.index.toString(),
          form.action || '',
          form.method,
          field.tag,
          field.type,
          field.name || '',
          field.id || '',
          field.label || '',
          field.required ? 'true' : 'false',
          field.placeholder || '',
          field.autocomplete || '',
          field.intent,
          field.intentScore.toString(),
          form.hasCaptcha ? 'true' : 'false',
          form.hasHoneypotLikely ? 'true' : 'false'
        ]);
      }
    }

    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.map(cell => `"${cell.replace(/"/g, '""')}"`).join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `form-blueprint-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('CSV exporté');
  };

  const totalFields = result.forms.reduce((sum, f) => sum + f.fields.length, 0);
  const totalButtons = result.forms.reduce((sum, f) => sum + f.submitButtons.length, 0);
  const formsWithCaptcha = result.forms.filter(f => f.hasCaptcha).length;
  const formsWithHoneypot = result.forms.filter(f => f.hasHoneypotLikely).length;

  const getIntentColor = (intent: string): string => {
    const colors: Record<string, string> = {
      EMAIL: 'bg-blue-500/20 text-blue-700 dark:text-blue-300',
      PHONE: 'bg-green-500/20 text-green-700 dark:text-green-300',
      FULL_NAME: 'bg-purple-500/20 text-purple-700 dark:text-purple-300',
      FIRST_NAME: 'bg-purple-500/20 text-purple-700 dark:text-purple-300',
      LAST_NAME: 'bg-purple-500/20 text-purple-700 dark:text-purple-300',
      MESSAGE: 'bg-orange-500/20 text-orange-700 dark:text-orange-300',
      COMPANY: 'bg-cyan-500/20 text-cyan-700 dark:text-cyan-300',
      SUBJECT: 'bg-yellow-500/20 text-yellow-700 dark:text-yellow-300',
      OTHER: 'bg-gray-500/20 text-gray-700 dark:text-gray-300',
    };
    return colors[intent] || colors.OTHER;
  };

  return (
    <div className="space-y-4 pt-4 border-t">
      {/* Form Selector (if multiple forms) */}
      {result.forms.length > 1 && (
        <div className="flex gap-2 flex-wrap">
          {result.forms.map((form, i) => {
            const isContact = i === contactFormIndex;
            return (
              <Button
                key={i}
                variant={selectedFormIndex === i ? 'default' : 'outline'}
                size="sm"
                onClick={() => setSelectedFormIndex(i)}
                className={cn(
                  isContact && selectedFormIndex !== i && "border-yellow-500 bg-yellow-500/10 text-yellow-700 hover:bg-yellow-500/20 dark:text-yellow-400",
                  isContact && selectedFormIndex === i && "bg-yellow-500 hover:bg-yellow-600 text-yellow-950"
                )}
              >
                {isContact && <Mail className="h-3 w-3 mr-1" />}
                Form #{i + 1}
                {form.hasCaptcha && <Bot className="h-3 w-3 ml-1 text-warning" />}
                {isContact && (
                  <Badge variant="outline" className="ml-1 text-[10px] px-1 py-0 border-yellow-500/50 bg-yellow-500/20">
                    Contact
                  </Badge>
                )}
              </Button>
            );
          })}
        </div>
      )}

      {result.forms.length === 0 ? (
        <div className="space-y-4">
          <div className="text-center py-6 text-muted-foreground">
            Aucun formulaire détecté
          </div>
          
          {/* Show emails found on the page */}
          {result.emails && result.emails.length > 0 && (
            <Card className="border-blue-500/30 bg-blue-500/5">
              <CardContent className="p-4 space-y-3">
                <div className="flex items-center gap-2 text-blue-600 dark:text-blue-400">
                  <Mail className="h-5 w-5" />
                  <span className="font-medium">Emails trouvés sur la page</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {result.emails.map((email, i) => (
                    <a 
                      key={i}
                      href={`mailto:${email}`}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-blue-500/10 text-blue-700 dark:text-blue-300 hover:bg-blue-500/20 transition-colors font-mono text-sm"
                    >
                      <Mail className="h-3 w-3" />
                      {email}
                    </a>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      ) : (
        <Tabs defaultValue="summary" className="w-full">
          <TabsList className="grid grid-cols-3 w-full">
            <TabsTrigger value="summary">Résumé</TabsTrigger>
            <TabsTrigger value="fields">Champs ({selectedForm?.fields.length || 0})</TabsTrigger>
            <TabsTrigger value="buttons">Boutons & Captcha</TabsTrigger>
          </TabsList>

          <TabsContent value="summary" className="space-y-4">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <Card>
                <CardContent className="p-4 text-center">
                  <div className="text-2xl font-bold text-primary">{result.forms.length}</div>
                  <div className="text-xs text-muted-foreground">Formulaires</div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4 text-center">
                  <div className="text-2xl font-bold">{totalFields}</div>
                  <div className="text-xs text-muted-foreground">Champs</div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4 text-center">
                  <div className="text-2xl font-bold">{totalButtons}</div>
                  <div className="text-xs text-muted-foreground">Boutons Submit</div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4 text-center">
                  <div className={`text-2xl font-bold ${formsWithCaptcha > 0 ? 'text-warning' : 'text-green-500'}`}>
                    {formsWithCaptcha}
                  </div>
                  <div className="text-xs text-muted-foreground">Captcha</div>
                </CardContent>
              </Card>
            </div>

            {selectedForm && (
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Action :</span>
                  <span className="font-mono">{selectedForm.action || '(vide)'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Méthode :</span>
                  <Badge variant="outline">{selectedForm.method.toUpperCase()}</Badge>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">Captcha :</span>
                  {selectedForm.hasCaptcha ? (
                    <Badge variant="secondary" className="bg-warning/20 text-warning">
                      <Bot className="h-3 w-3 mr-1" /> Détecté
                    </Badge>
                  ) : (
                    <Badge variant="secondary" className="bg-green-500/20 text-green-600">
                      <CheckCircle className="h-3 w-3 mr-1" /> Non
                    </Badge>
                  )}
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">Honeypot :</span>
                  {selectedForm.hasHoneypotLikely ? (
                    <Badge variant="secondary" className="bg-yellow-500/20 text-yellow-600">
                      <AlertTriangle className="h-3 w-3 mr-1" /> Probable
                    </Badge>
                  ) : (
                    <Badge variant="secondary" className="bg-green-500/20 text-green-600">
                      <CheckCircle className="h-3 w-3 mr-1" /> Non
                    </Badge>
                  )}
                </div>
              </div>
            )}
          </TabsContent>

          <TabsContent value="fields">
            <ScrollArea className="h-[300px]">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Label</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead>Intent</TableHead>
                    <TableHead>Requis</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {selectedForm?.fields.map((field, i) => (
                    <TableRow key={i}>
                      <TableCell className="font-medium">
                        {field.label || <span className="text-muted-foreground italic">Aucun</span>}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="font-mono text-xs">
                          {field.type}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">
                        {field.name || '-'}
                      </TableCell>
                      <TableCell>
                        <Badge className={getIntentColor(field.intent)}>
                          {field.intent}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {field.required ? (
                          <CheckCircle className="h-4 w-4 text-primary" />
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </ScrollArea>
          </TabsContent>

          <TabsContent value="buttons" className="space-y-4">
            <div>
              <h4 className="text-sm font-medium mb-2 flex items-center gap-2">
                <MousePointer className="h-4 w-4" />
                Boutons de soumission
              </h4>
              {selectedForm?.submitButtons.length === 0 ? (
                <p className="text-sm text-muted-foreground">Aucun bouton submit détecté</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {selectedForm?.submitButtons.map((btn, i) => (
                    <Badge key={i} variant="secondary" className="text-sm">
                      {btn.text}
                      <span className="ml-1 text-muted-foreground">({btn.tag})</span>
                    </Badge>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h4 className="text-sm font-medium mb-2 flex items-center gap-2">
                <Bot className="h-4 w-4" />
                Détection Anti-Bot
              </h4>
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  {selectedForm?.hasCaptcha ? (
                    <Badge className="bg-warning/20 text-warning">
                      Captcha détecté
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="text-green-600">
                      Pas de captcha visible
                    </Badge>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {selectedForm?.hasHoneypotLikely ? (
                    <Badge className="bg-yellow-500/20 text-yellow-600">
                      Champ honeypot probable
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="text-green-600">
                      Pas de honeypot détecté
                    </Badge>
                  )}
                </div>
              </div>
            </div>
          </TabsContent>
        </Tabs>
      )}

      {/* Export Buttons */}
      {result.forms.length > 0 && (
        <div className="flex gap-2 pt-2">
          <Button variant="outline" size="sm" onClick={exportJSON} className="flex-1">
            <FileJson className="h-4 w-4 mr-2" />
            JSON
          </Button>
          <Button variant="outline" size="sm" onClick={exportCSV} className="flex-1">
            <FileSpreadsheet className="h-4 w-4 mr-2" />
            CSV
          </Button>
        </div>
      )}
    </div>
  );
}
