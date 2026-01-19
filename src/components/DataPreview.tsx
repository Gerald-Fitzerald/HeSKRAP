import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { FileSpreadsheet } from 'lucide-react';
import type { ParsedFileData } from '@/types/metadata';

interface DataPreviewProps {
  data: ParsedFileData;
  selectedColumn: number;
}

export function DataPreview({ data, selectedColumn }: DataPreviewProps) {
  const previewRows = data.rows.slice(0, 10);

  return (
    <Card className="card-shadow animate-slide-up">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-accent/10 flex items-center justify-center">
              <FileSpreadsheet className="w-5 h-5 text-accent" />
            </div>
            <div>
              <CardTitle className="text-lg">{data.fileName}</CardTitle>
              <CardDescription>
                {data.rows.length.toLocaleString()} lignes • {data.headers.length} colonnes
              </CardDescription>
            </div>
          </div>
          <Badge variant="secondary">
            Aperçu: {Math.min(10, data.rows.length)} premières lignes
          </Badge>
        </div>
      </CardHeader>
      <CardContent>
        <div className="rounded-lg border overflow-hidden">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  {data.headers.map((header, index) => (
                    <TableHead 
                      key={index}
                      className={index === selectedColumn ? 'bg-accent/20 text-accent font-semibold' : ''}
                    >
                      <div className="flex items-center gap-2">
                        {header}
                        {index === selectedColumn && (
                          <Badge className="bg-accent text-accent-foreground text-xs">
                            URL
                          </Badge>
                        )}
                      </div>
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {previewRows.map((row, rowIndex) => (
                  <TableRow key={rowIndex}>
                    {row.map((cell, cellIndex) => (
                      <TableCell 
                        key={cellIndex}
                        className={cellIndex === selectedColumn ? 'bg-accent/5 font-medium text-accent' : 'text-muted-foreground'}
                      >
                        <span className="block truncate max-w-[200px]" title={cell}>
                          {cell || '-'}
                        </span>
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}