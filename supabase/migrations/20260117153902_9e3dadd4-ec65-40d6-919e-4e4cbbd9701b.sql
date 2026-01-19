-- Update RLS policies to allow anonymous access when user_id is NULL
-- This preserves backward compatibility while securing user-specific data

DROP POLICY IF EXISTS "Users can view their own jobs" ON public.enrichment_jobs;
DROP POLICY IF EXISTS "Users can create their own jobs" ON public.enrichment_jobs;
DROP POLICY IF EXISTS "Users can update their own jobs" ON public.enrichment_jobs;
DROP POLICY IF EXISTS "Users can delete their own jobs" ON public.enrichment_jobs;

DROP POLICY IF EXISTS "Users can view their own results" ON public.enrichment_results;
DROP POLICY IF EXISTS "Users can create their own results" ON public.enrichment_results;
DROP POLICY IF EXISTS "Users can update their own results" ON public.enrichment_results;
DROP POLICY IF EXISTS "Users can delete their own results" ON public.enrichment_results;

-- Policies for enrichment_jobs: allow access to own jobs OR anonymous jobs (user_id IS NULL)
CREATE POLICY "Users can view their own or anonymous jobs"
ON public.enrichment_jobs FOR SELECT
USING (user_id IS NULL OR auth.uid() = user_id);

CREATE POLICY "Users can create jobs"
ON public.enrichment_jobs FOR INSERT
WITH CHECK (user_id IS NULL OR auth.uid() = user_id);

CREATE POLICY "Users can update their own or anonymous jobs"
ON public.enrichment_jobs FOR UPDATE
USING (user_id IS NULL OR auth.uid() = user_id);

CREATE POLICY "Users can delete their own or anonymous jobs"
ON public.enrichment_jobs FOR DELETE
USING (user_id IS NULL OR auth.uid() = user_id);

-- Policies for enrichment_results: allow access to own results OR anonymous results
CREATE POLICY "Users can view their own or anonymous results"
ON public.enrichment_results FOR SELECT
USING (user_id IS NULL OR auth.uid() = user_id);

CREATE POLICY "Users can create results"
ON public.enrichment_results FOR INSERT
WITH CHECK (user_id IS NULL OR auth.uid() = user_id);

CREATE POLICY "Users can update their own or anonymous results"
ON public.enrichment_results FOR UPDATE
USING (user_id IS NULL OR auth.uid() = user_id);

CREATE POLICY "Users can delete their own or anonymous results"
ON public.enrichment_results FOR DELETE
USING (user_id IS NULL OR auth.uid() = user_id);