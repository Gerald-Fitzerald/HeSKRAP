import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { CheckCircle2, XCircle, Clock, Zap } from 'lucide-react';
import type { EnrichmentState } from '@/types/metadata';

interface ProgressStatsProps {
  state: EnrichmentState;
}

export function ProgressStats({ state }: ProgressStatsProps) {
  const percentage = state.total > 0 ? (state.processed / state.total) * 100 : 0;
  const successCount = state.processed - state.errors;
  const elapsedSeconds = state.startTime 
    ? Math.floor((Date.now() - state.startTime) / 1000) 
    : 0;
  
  const formatTime = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
  };

  const estimatedRemaining = state.avgTimeMs > 0 && state.processed > 0
    ? Math.ceil(((state.total - state.processed) * state.avgTimeMs) / 1000)
    : null;

  return (
    <Card className="card-shadow">
      <CardContent className="pt-6">
        <div className="space-y-6">
          {/* Progress bar */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium">
                {state.status === 'completed' ? 'Terminé !' : 'Progression'}
              </span>
              <span className="text-muted-foreground">
                {state.processed.toLocaleString()} / {state.total.toLocaleString()}
              </span>
            </div>
            <Progress 
              value={percentage} 
              className="h-3"
            />
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>{percentage.toFixed(1)}%</span>
              {estimatedRemaining !== null && state.status === 'processing' && (
                <span>~{formatTime(estimatedRemaining)} restant</span>
              )}
            </div>
          </div>

          {/* Stats grid */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="flex items-center gap-3 p-3 rounded-lg bg-success/10">
              <CheckCircle2 className="w-5 h-5 text-success" />
              <div>
                <p className="text-lg font-semibold text-success">{successCount.toLocaleString()}</p>
                <p className="text-xs text-muted-foreground">Succès</p>
              </div>
            </div>

            <div className="flex items-center gap-3 p-3 rounded-lg bg-destructive/10">
              <XCircle className="w-5 h-5 text-destructive" />
              <div>
                <p className="text-lg font-semibold text-destructive">{state.errors.toLocaleString()}</p>
                <p className="text-xs text-muted-foreground">Erreurs</p>
              </div>
            </div>

            <div className="flex items-center gap-3 p-3 rounded-lg bg-muted">
              <Clock className="w-5 h-5 text-muted-foreground" />
              <div>
                <p className="text-lg font-semibold">{formatTime(elapsedSeconds)}</p>
                <p className="text-xs text-muted-foreground">Temps écoulé</p>
              </div>
            </div>

            <div className="flex items-center gap-3 p-3 rounded-lg bg-muted">
              <Zap className="w-5 h-5 text-warning" />
              <div>
                <p className="text-lg font-semibold">
                  {state.avgTimeMs > 0 ? `${Math.round(state.avgTimeMs)}ms` : '-'}
                </p>
                <p className="text-xs text-muted-foreground">Temps moyen</p>
              </div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}