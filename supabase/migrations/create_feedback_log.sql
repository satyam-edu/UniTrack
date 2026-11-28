-- Feedback log: rate limiting for sendFeedback + backup copy of every message.
CREATE TABLE IF NOT EXISTS public.feedback_log (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    category text NOT NULL,
    message text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS feedback_log_user_created_idx
    ON public.feedback_log (user_id, created_at DESC);

-- RLS on with no policies: only the server (service role) can read/write.
ALTER TABLE public.feedback_log ENABLE ROW LEVEL SECURITY;
