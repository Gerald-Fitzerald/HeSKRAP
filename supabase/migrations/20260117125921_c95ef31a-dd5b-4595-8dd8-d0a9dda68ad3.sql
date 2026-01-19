-- Table pour les jobs d'enrichissement
CREATE TABLE public.enrichment_jobs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'failed', 'aborted')),
  total_urls INTEGER NOT NULL DEFAULT 0,
  processed_urls INTEGER NOT NULL DEFAULT 0,
  successful_urls INTEGER NOT NULL DEFAULT 0,
  failed_urls INTEGER NOT NULL DEFAULT 0,
  options JSONB DEFAULT '{}'::jsonb
);

-- Table pour les résultats d'enrichissement
CREATE TABLE public.enrichment_results (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  job_id UUID NOT NULL REFERENCES public.enrichment_jobs(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  url TEXT NOT NULL,
  final_url TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'success', 'error')),
  error TEXT,
  title TEXT,
  description TEXT,
  robots TEXT,
  canonical TEXT,
  og_title TEXT,
  og_description TEXT,
  og_image TEXT,
  og_url TEXT,
  og_type TEXT,
  og_site_name TEXT,
  twitter_card TEXT,
  twitter_title TEXT,
  twitter_description TEXT,
  twitter_image TEXT,
  twitter_site TEXT,
  redirect_count INTEGER DEFAULT 0,
  scrape_time_ms INTEGER
);

-- Index pour les requêtes rapides
CREATE INDEX idx_enrichment_results_job_id ON public.enrichment_results(job_id);
CREATE INDEX idx_enrichment_results_status ON public.enrichment_results(status);
CREATE INDEX idx_enrichment_jobs_status ON public.enrichment_jobs(status);

-- Fonction pour mettre à jour updated_at
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- Trigger pour updated_at sur jobs
CREATE TRIGGER update_enrichment_jobs_updated_at
BEFORE UPDATE ON public.enrichment_jobs
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Désactiver RLS pour permettre l'accès public (pas d'auth dans ce MVP)
ALTER TABLE public.enrichment_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.enrichment_results ENABLE ROW LEVEL SECURITY;

-- Policies pour accès public (MVP sans auth)
CREATE POLICY "Allow all access to enrichment_jobs" ON public.enrichment_jobs FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all access to enrichment_results" ON public.enrichment_results FOR ALL USING (true) WITH CHECK (true);