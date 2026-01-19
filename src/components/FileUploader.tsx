import { useCallback, useState } from 'react';
import { Upload, FileSpreadsheet, ClipboardPaste } from 'lucide-react';
import { cn } from '@/lib/utils';
import { looksLikeUrl } from '@/lib/url-utils';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';

interface FileUploaderProps {
  onFileSelect: (file: File) => void;
  onPasteData: (urls: string[]) => void;
  isLoading?: boolean;
}

export function FileUploader({ onFileSelect, onPasteData, isLoading }: FileUploaderProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [pasteValue, setPasteValue] = useState('');

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    
    const file = e.dataTransfer.files[0];
    if (file && isValidFile(file)) {
      onFileSelect(file);
    }
  }, [onFileSelect]);

  const handleFileInput = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && isValidFile(file)) {
      onFileSelect(file);
    }
  }, [onFileSelect]);

  const isValidFile = (file: File): boolean => {
    const validExtensions = ['.csv', '.xlsx', '.xls'];
    return validExtensions.some(ext => file.name.toLowerCase().endsWith(ext));
  };

  const handlePasteSubmit = useCallback(() => {
    // Parse pasted data - split by newlines first, then take first column (before ;)
    const urls = pasteValue
      .split(/\n/)
      .map(line => {
        // Take only the first column (before the first semicolon)
        const firstColumn = line.split(';')[0].trim();
        return firstColumn;
      })
      .filter(url => url.length > 0 && looksLikeUrl(url));
    
    if (urls.length > 0) {
      onPasteData(urls);
    }
  }, [pasteValue, onPasteData]);

  // Count only valid-looking URLs (first column only)
  const allLines = pasteValue.split(/\n/).filter(v => v.trim().length > 0);
  const firstColumns = allLines.map(line => line.split(';')[0].trim()).filter(v => v.length > 0);
  const urlCount = firstColumns.filter(url => looksLikeUrl(url)).length;
  const filteredOut = allLines.length - urlCount;

  return (
    <Tabs defaultValue="file" className="w-full">
      <TabsList className="grid w-full grid-cols-2 mb-4">
        <TabsTrigger value="file" className="gap-2">
          <Upload className="w-4 h-4" />
          Fichier
        </TabsTrigger>
        <TabsTrigger value="paste" className="gap-2">
          <ClipboardPaste className="w-4 h-4" />
          Coller
        </TabsTrigger>
      </TabsList>

      <TabsContent value="file">
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={cn(
            "relative border-2 border-dashed rounded-lg p-12 transition-all duration-200 cursor-pointer",
            "hover:border-accent hover:bg-accent/5",
            isDragging 
              ? "border-accent bg-accent/10 scale-[1.02]" 
              : "border-border",
            isLoading && "pointer-events-none opacity-60"
          )}
        >
          <input
            type="file"
            accept=".csv,.xlsx,.xls"
            onChange={handleFileInput}
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            disabled={isLoading}
          />
          
          <div className="flex flex-col items-center gap-4 text-center">
            <div className={cn(
              "w-16 h-16 rounded-full flex items-center justify-center transition-colors",
              isDragging ? "bg-accent/20" : "bg-muted"
            )}>
              {isDragging ? (
                <FileSpreadsheet className="w-8 h-8 text-accent" />
              ) : (
                <Upload className="w-8 h-8 text-muted-foreground" />
              )}
            </div>
            
            <div>
              <p className="text-lg font-medium text-foreground">
                {isDragging ? 'Déposez votre fichier ici' : 'Glissez-déposez votre fichier'}
              </p>
              <p className="text-sm text-muted-foreground mt-1">
                ou cliquez pour sélectionner
              </p>
            </div>
            
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <span className="px-2 py-1 bg-muted rounded">CSV</span>
              <span className="px-2 py-1 bg-muted rounded">XLSX</span>
            </div>
          </div>
        </div>
      </TabsContent>

      <TabsContent value="paste">
        <div className="space-y-4">
          <div className="space-y-2">
            <Textarea
              value={pasteValue}
              onChange={(e) => setPasteValue(e.target.value)}
              placeholder="Collez vos URLs ici (une par ligne, ou séparées par des virgules)

Exemple :
https://example.com
google.com
https://github.com"
              className="min-h-[200px] font-mono text-sm"
              disabled={isLoading}
            />
            <p className="text-sm text-muted-foreground">
              {urlCount > 0 ? (
                <>
                  <span className="text-accent font-medium">{urlCount.toLocaleString()} URL{urlCount > 1 ? 's' : ''} détectée{urlCount > 1 ? 's' : ''}</span>
                  {filteredOut > 0 && (
                    <span className="text-muted-foreground ml-2">
                      ({filteredOut.toLocaleString()} valeur{filteredOut > 1 ? 's' : ''} ignorée{filteredOut > 1 ? 's' : ''})
                    </span>
                  )}
                </>
              ) : (
                'Séparateurs acceptés : nouvelle ligne, virgule, point-virgule, tabulation'
              )}
            </p>
          </div>
          
          <Button 
            onClick={handlePasteSubmit}
            disabled={urlCount === 0 || isLoading}
            className="w-full bg-accent hover:bg-accent/90 text-accent-foreground"
          >
            <ClipboardPaste className="w-4 h-4 mr-2" />
            Utiliser ces {urlCount} URL{urlCount > 1 ? 's' : ''}
          </Button>
        </div>
      </TabsContent>
    </Tabs>
  );
}