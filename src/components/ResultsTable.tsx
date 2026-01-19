import { useState, useMemo } from 'react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Search, ChevronLeft, ChevronRight, ExternalLink, AlertCircle, CheckCircle2, ChevronsLeft, ChevronsRight } from 'lucide-react';
import type { MetadataResult } from '@/types/metadata';

interface ResultsTableProps {
  results: MetadataResult[];
  onPageChange?: (page: number) => void;
  currentPage?: number;
  totalResults?: number;
  jobId?: string | null;
}

const ITEMS_PER_PAGE = 100;

export function ResultsTable({ 
  results, 
  onPageChange, 
  currentPage = 1, 
  totalResults,
  jobId 
}: ResultsTableProps) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'success' | 'errors'>('all');
  const [localPage, setLocalPage] = useState(1);

  // Use DB pagination if available, otherwise local pagination
  const useDBPagination = !!jobId && !!onPageChange && !!totalResults;

  const filteredResults = useMemo(() => {
    let filtered = results;

    // Filter by status
    if (filter === 'success') {
      filtered = filtered.filter(r => !r.error);
    } else if (filter === 'errors') {
      filtered = filtered.filter(r => r.error);
    }

    // Search
    if (search) {
      const searchLower = search.toLowerCase();
      filtered = filtered.filter(r => 
        r.input_url.toLowerCase().includes(searchLower) ||
        r.title?.toLowerCase().includes(searchLower) ||
        r.meta_description?.toLowerCase().includes(searchLower)
      );
    }

    return filtered;
  }, [results, filter, search]);

  // For local pagination (when not using DB)
  const localTotalPages = Math.ceil(filteredResults.length / 25);
  const localPaginatedResults = filteredResults.slice(
    (localPage - 1) * 25,
    localPage * 25
  );

  // For DB pagination
  const dbTotalPages = totalResults ? Math.ceil(totalResults / ITEMS_PER_PAGE) : 1;
  
  // Displayed results
  const displayedResults = useDBPagination ? filteredResults : localPaginatedResults;
  const totalPages = useDBPagination ? dbTotalPages : localTotalPages;
  const page = useDBPagination ? currentPage : localPage;

  const handlePageChange = (newPage: number) => {
    if (useDBPagination && onPageChange) {
      onPageChange(newPage);
    } else {
      setLocalPage(newPage);
    }
  };

  const getStatusBadge = (result: MetadataResult) => {
    if (result.error) {
      return (
        <Badge variant="destructive" className="gap-1">
          <AlertCircle className="w-3 h-3" />
          Erreur
        </Badge>
      );
    }
    if (result.status_code && result.status_code >= 200 && result.status_code < 300) {
      return (
        <Badge className="gap-1 bg-success text-success-foreground">
          <CheckCircle2 className="w-3 h-3" />
          {result.status_code}
        </Badge>
      );
    }
    return (
      <Badge variant="secondary">
        {result.status_code || 'OK'}
      </Badge>
    );
  };

  return (
    <Card className="card-shadow">
      <CardHeader>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <CardTitle>Résultats</CardTitle>
            <CardDescription>
              {useDBPagination 
                ? `${((currentPage - 1) * ITEMS_PER_PAGE + 1).toLocaleString()} - ${Math.min(currentPage * ITEMS_PER_PAGE, totalResults || 0).toLocaleString()} sur ${totalResults?.toLocaleString() || 0} URLs`
                : `${filteredResults.length.toLocaleString()} URLs affichées`
              }
            </CardDescription>
          </div>
          
          <div className="flex items-center gap-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Rechercher..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setLocalPage(1);
                }}
                className="pl-9 w-64"
              />
            </div>
            
            <Select value={filter} onValueChange={(v) => {
              setFilter(v as typeof filter);
              setLocalPage(1);
            }}>
              <SelectTrigger className="w-32">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tous</SelectItem>
                <SelectItem value="success">Succès</SelectItem>
                <SelectItem value="errors">Erreurs</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="rounded-lg border overflow-hidden">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead className="w-12">#</TableHead>
                  <TableHead>URL</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Title</TableHead>
                  <TableHead>Meta Description</TableHead>
                  <TableHead>OG Title</TableHead>
                  <TableHead>Erreur / Note</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {displayedResults.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                      Aucun résultat trouvé
                    </TableCell>
                  </TableRow>
                ) : (
                  displayedResults.map((result, index) => {
                    const rowNumber = useDBPagination 
                      ? (currentPage - 1) * ITEMS_PER_PAGE + index + 1
                      : (localPage - 1) * 25 + index + 1;
                    
                    return (
                      <TableRow key={index} className={result.error ? 'bg-destructive/5' : ''}>
                        <TableCell className="font-mono text-xs text-muted-foreground">
                          {rowNumber.toLocaleString()}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2 max-w-48">
                            <span className="truncate text-sm" title={result.input_url}>
                              {result.input_url}
                            </span>
                            {result.final_url && (
                              <a 
                                href={result.final_url} 
                                target="_blank" 
                                rel="noopener noreferrer"
                                className="text-accent hover:text-accent/80"
                              >
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>{getStatusBadge(result)}</TableCell>
                        <TableCell>
                          <span className="block truncate max-w-40 text-sm" title={result.title || ''}>
                            {result.title || '-'}
                          </span>
                        </TableCell>
                        <TableCell>
                          <span className="block truncate max-w-48 text-sm text-muted-foreground" title={result.meta_description || ''}>
                            {result.meta_description || '-'}
                          </span>
                        </TableCell>
                        <TableCell>
                          <span className="block truncate max-w-32 text-sm" title={result.og_title || ''}>
                            {result.og_title || '-'}
                          </span>
                        </TableCell>
                        <TableCell>
                          <span className="block truncate max-w-48 text-sm text-destructive" title={result.error || result.note || ''}>
                            {result.error || result.note || '-'}
                          </span>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between mt-4">
            <p className="text-sm text-muted-foreground">
              Page {page.toLocaleString()} sur {totalPages.toLocaleString()}
            </p>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => handlePageChange(1)}
                disabled={page === 1}
              >
                <ChevronsLeft className="w-4 h-4" />
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => handlePageChange(Math.max(1, page - 1))}
                disabled={page === 1}
              >
                <ChevronLeft className="w-4 h-4" />
              </Button>
              
              <span className="text-sm px-2">{page}</span>
              
              <Button
                variant="outline"
                size="sm"
                onClick={() => handlePageChange(Math.min(totalPages, page + 1))}
                disabled={page === totalPages}
              >
                <ChevronRight className="w-4 h-4" />
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => handlePageChange(totalPages)}
                disabled={page === totalPages}
              >
                <ChevronsRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
