import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ClipboardList } from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';

interface PastedUrlsPreviewProps {
  urls: string[];
}

export function PastedUrlsPreview({ urls }: PastedUrlsPreviewProps) {
  const previewUrls = urls.slice(0, 10);

  return (
    <Card className="card-shadow animate-slide-up">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-accent/10 flex items-center justify-center">
              <ClipboardList className="w-5 h-5 text-accent" />
            </div>
            <div>
              <CardTitle className="text-lg">URLs collées</CardTitle>
              <CardDescription>
                {urls.length.toLocaleString()} URLs à enrichir
              </CardDescription>
            </div>
          </div>
          <Badge variant="secondary">
            Aperçu: {Math.min(10, urls.length)} premières URLs
          </Badge>
        </div>
      </CardHeader>
      <CardContent>
        <ScrollArea className="h-[200px] rounded-lg border bg-muted/30 p-3">
          <div className="space-y-1">
            {previewUrls.map((url, index) => (
              <div
                key={index}
                className="flex items-center gap-2 py-1.5 px-2 rounded bg-background/80 text-sm font-mono"
              >
                <span className="text-muted-foreground text-xs w-6">{index + 1}.</span>
                <span className="truncate text-accent">{url}</span>
              </div>
            ))}
            {urls.length > 10 && (
              <div className="text-center py-2 text-sm text-muted-foreground">
                ... et {(urls.length - 10).toLocaleString()} autres URLs
              </div>
            )}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}