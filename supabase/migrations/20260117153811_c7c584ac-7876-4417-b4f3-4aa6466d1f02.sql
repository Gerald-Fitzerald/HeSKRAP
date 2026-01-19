-- Add user_id column to enrichment_jobs
ALTER TABLE public.enrichment_jobs 
ADD COLUMN user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE;

-- Add user_id column to enrichment_results (for denormalized access)
ALTER TABLE public.enrichment_results 
ADD COLUMN user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE;

-- Drop existing overly permissive policies
DROP POLICY IF EXISTS "Allow all access to enrichment_jobs" ON public.enrichment_jobs;
DROP POLICY IF EXISTS "Allow all access to enrichment_results" ON public.enrichment_results;

-- Create proper RLS policies for enrichment_jobs
CREATE POLICY "Users can view their own jobs"
ON public.enrichment_jobs FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own jobs"
ON public.enrichment_jobs FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own jobs"
ON public.enrichment_jobs FOR UPDATE
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own jobs"
ON public.enrichment_jobs FOR DELETE
USING (auth.uid() = user_id);

-- Create proper RLS policies for enrichment_results
CREATE POLICY "Users can view their own results"
ON public.enrichment_results FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own results"
ON public.enrichment_results FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own results"
ON public.enrichment_results FOR UPDATE
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own results"
ON public.enrichment_results FOR DELETE
USING (auth.uid() = user_id);