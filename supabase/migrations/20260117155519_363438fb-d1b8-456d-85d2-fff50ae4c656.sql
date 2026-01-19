-- Remove anonymous data access vulnerability
-- Only authenticated users can access their own data now

-- Drop existing policies for enrichment_jobs
DROP POLICY IF EXISTS "Users can view their own or anonymous jobs" ON public.enrichment_jobs;
DROP POLICY IF EXISTS "Users can create jobs" ON public.enrichment_jobs;
DROP POLICY IF EXISTS "Users can update their own or anonymous jobs" ON public.enrichment_jobs;
DROP POLICY IF EXISTS "Users can delete their own or anonymous jobs" ON public.enrichment_jobs;

-- Drop existing policies for enrichment_results
DROP POLICY IF EXISTS "Users can view their own or anonymous results" ON public.enrichment_results;
DROP POLICY IF EXISTS "Users can create results" ON public.enrichment_results;
DROP POLICY IF EXISTS "Users can update their own or anonymous results" ON public.enrichment_results;
DROP POLICY IF EXISTS "Users can delete their own or anonymous results" ON public.enrichment_results;

-- Create secure policies for enrichment_jobs (authenticated users only)
CREATE POLICY "Authenticated users can view their own jobs"
ON public.enrichment_jobs FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Authenticated users can create their own jobs"
ON public.enrichment_jobs FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Authenticated users can update their own jobs"
ON public.enrichment_jobs FOR UPDATE
TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Authenticated users can delete their own jobs"
ON public.enrichment_jobs FOR DELETE
TO authenticated
USING (auth.uid() = user_id);

-- Create secure policies for enrichment_results (authenticated users only)
CREATE POLICY "Authenticated users can view their own results"
ON public.enrichment_results FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Authenticated users can create their own results"
ON public.enrichment_results FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Authenticated users can update their own results"
ON public.enrichment_results FOR UPDATE
TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Authenticated users can delete their own results"
ON public.enrichment_results FOR DELETE
TO authenticated
USING (auth.uid() = user_id);