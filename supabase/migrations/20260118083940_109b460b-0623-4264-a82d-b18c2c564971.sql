-- Drop existing restrictive policies on enrichment_jobs
DROP POLICY IF EXISTS "Authenticated users can create their own jobs" ON public.enrichment_jobs;
DROP POLICY IF EXISTS "Authenticated users can view their own jobs" ON public.enrichment_jobs;
DROP POLICY IF EXISTS "Authenticated users can update their own jobs" ON public.enrichment_jobs;
DROP POLICY IF EXISTS "Authenticated users can delete their own jobs" ON public.enrichment_jobs;

-- Drop existing restrictive policies on enrichment_results
DROP POLICY IF EXISTS "Authenticated users can create their own results" ON public.enrichment_results;
DROP POLICY IF EXISTS "Authenticated users can view their own results" ON public.enrichment_results;
DROP POLICY IF EXISTS "Authenticated users can update their own results" ON public.enrichment_results;
DROP POLICY IF EXISTS "Authenticated users can delete their own results" ON public.enrichment_results;

-- Create permissive policies for public access on enrichment_jobs
CREATE POLICY "Allow public insert on enrichment_jobs" ON public.enrichment_jobs
  FOR INSERT WITH CHECK (true);

CREATE POLICY "Allow public select on enrichment_jobs" ON public.enrichment_jobs
  FOR SELECT USING (true);

CREATE POLICY "Allow public update on enrichment_jobs" ON public.enrichment_jobs
  FOR UPDATE USING (true);

CREATE POLICY "Allow public delete on enrichment_jobs" ON public.enrichment_jobs
  FOR DELETE USING (true);

-- Create permissive policies for public access on enrichment_results
CREATE POLICY "Allow public insert on enrichment_results" ON public.enrichment_results
  FOR INSERT WITH CHECK (true);

CREATE POLICY "Allow public select on enrichment_results" ON public.enrichment_results
  FOR SELECT USING (true);

CREATE POLICY "Allow public update on enrichment_results" ON public.enrichment_results
  FOR UPDATE USING (true);

CREATE POLICY "Allow public delete on enrichment_results" ON public.enrichment_results
  FOR DELETE USING (true);