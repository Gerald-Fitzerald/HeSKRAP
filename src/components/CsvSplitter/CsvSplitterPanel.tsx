import { useState, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Upload, Scissors, Download, FileText, CheckCircle } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import Papa from 'papaparse';

interface SplitResult {
  fileName: string;
  rowCount: number;
  blob: Blob;
}

export function CsvSplitterPanel() {
  const [file, setFile] = useState<File | null>(null);
  const [chunkSize, setChunkSize] = useState(50000);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [results, setResults] = useState<SplitResult[]>([]);
  const [totalRows, setTotalRows] = useState(0);
  const { toast } = useToast();

  const handleFileChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      if (!selectedFile.name.endsWith('.csv')) {
        toast({
          title: 'Format invalide',
          description: 'Veuillez sélectionner un fichier CSV',
          variant: 'destructive',
        });
        return;
      }
      setFile(selectedFile);
      setResults([]);
      setProgress(0);
      setTotalRows(0);
    }
  }, [toast]);

  const handleSplit = useCallback(async () => {
    if (!file) return;

    setIsProcessing(true);
    setProgress(0);
    setResults([]);

    const reader = new FileReader();
    
    reader.onload = async (e) => {
      const text = e.target?.result as string;
      
      // Parse CSV
      const parsed = Papa.parse(text, {
        header: false,
        skipEmptyLines: true,
      });
      
      const allRows = parsed.data as string[][];
      const headers = allRows[0];
      const dataRows = allRows.slice(1);
      
      setTotalRows(dataRows.length);
      
      const numChunks = Math.ceil(dataRows.length / chunkSize);
      const splitResults: SplitResult[] = [];
      
      const baseName = file.name.replace('.csv', '');
      
      for (let i = 0; i < numChunks; i++) {
        const start = i * chunkSize;
        const end = Math.min((i + 1) * chunkSize, dataRows.length);
        const chunkRows = dataRows.slice(start, end);
        
        // Create CSV content with headers
        const csvContent = Papa.unparse([headers, ...chunkRows]);
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        
        const paddedIndex = String(i + 1).padStart(String(numChunks).length, '0');
        const fileName = `${baseName}_part${paddedIndex}.csv`;
        
        splitResults.push({
          fileName,
          rowCount: chunkRows.length,
          blob,
        });
        
        setProgress(((i + 1) / numChunks) * 100);
        
        // Allow UI to update
        await new Promise(resolve => setTimeout(resolve, 10));
      }
      
      setResults(splitResults);
      setIsProcessing(false);
      
      toast({
        title: 'Découpage terminé',
        description: `${numChunks} fichiers créés`,
      });
    };
    
    reader.readAsText(file);
  }, [file, chunkSize, toast]);

  const downloadFile = useCallback((result: SplitResult) => {
    const url = URL.createObjectURL(result.blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = result.fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, []);

  const downloadAll = useCallback(() => {
    results.forEach((result, index) => {
      setTimeout(() => downloadFile(result), index * 100);
    });
  }, [results, downloadFile]);

  return (
    <div className="space-y-6">
      <div className="text-center space-y-2">
        <h2 className="text-2xl font-semibold">Découper un CSV</h2>
        <p className="text-muted-foreground">
          Divisez un gros fichier CSV en plusieurs fichiers plus petits
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Scissors className="h-5 w-5" />
            Configuration
          </CardTitle>
          <CardDescription>
            Importez votre fichier et définissez la taille des morceaux
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* File upload */}
          <div className="space-y-2">
            <Label htmlFor="csv-file">Fichier CSV</Label>
            <div className="flex gap-2">
              <Input
                id="csv-file"
                type="file"
                accept=".csv"
                onChange={handleFileChange}
                className="cursor-pointer"
              />
            </div>
            {file && (
              <p className="text-sm text-muted-foreground">
                Fichier sélectionné : <span className="font-medium">{file.name}</span> ({(file.size / 1024 / 1024).toFixed(2)} Mo)
              </p>
            )}
          </div>

          {/* Chunk size */}
          <div className="space-y-2">
            <Label htmlFor="chunk-size">Lignes par fichier</Label>
            <Input
              id="chunk-size"
              type="number"
              value={chunkSize}
              onChange={(e) => setChunkSize(Math.max(100, parseInt(e.target.value) || 50000))}
              min={100}
              max={1000000}
            />
            <p className="text-xs text-muted-foreground">
              Minimum : 100 lignes • Maximum recommandé : 100 000 lignes
            </p>
          </div>

          {/* Action button */}
          <Button
            onClick={handleSplit}
            disabled={!file || isProcessing}
            className="w-full"
            size="lg"
          >
            {isProcessing ? (
              <>
                <Scissors className="h-4 w-4 mr-2 animate-pulse" />
                Découpage en cours...
              </>
            ) : (
              <>
                <Scissors className="h-4 w-4 mr-2" />
                Découper le fichier
              </>
            )}
          </Button>

          {/* Progress */}
          {isProcessing && (
            <div className="space-y-2">
              <Progress value={progress} className="h-2" />
              <p className="text-sm text-center text-muted-foreground">
                {Math.round(progress)}%
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Results */}
      {results.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CheckCircle className="h-5 w-5 text-green-500" />
              Fichiers créés ({results.length})
            </CardTitle>
            <CardDescription>
              {totalRows.toLocaleString()} lignes → {results.length} fichiers de {chunkSize.toLocaleString()} lignes max
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Download all button */}
            <Button onClick={downloadAll} className="w-full" variant="outline">
              <Download className="h-4 w-4 mr-2" />
              Télécharger tous les fichiers ({results.length})
            </Button>

            {/* File list */}
            <div className="max-h-64 overflow-y-auto space-y-2">
              {results.map((result, index) => (
                <div
                  key={index}
                  className="flex items-center justify-between p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <FileText className="h-4 w-4 text-muted-foreground" />
                    <div>
                      <p className="font-medium text-sm">{result.fileName}</p>
                      <p className="text-xs text-muted-foreground">
                        {result.rowCount.toLocaleString()} lignes
                      </p>
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => downloadFile(result)}
                  >
                    <Download className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
