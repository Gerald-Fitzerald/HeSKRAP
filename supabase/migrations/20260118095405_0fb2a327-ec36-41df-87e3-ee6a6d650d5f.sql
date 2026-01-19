-- Add meta_keywords column to enrichment_results table
ALTER TABLE public.enrichment_results 
ADD COLUMN IF NOT EXISTS meta_keywords TEXT;