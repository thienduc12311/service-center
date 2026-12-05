import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { useAuth } from '../providers/AuthProvider';

const authUserKey = (userId: string | undefined) => ['auth-user', userId ?? 'signed-out'] as const;

/**
 * The signed-in login as Supabase Auth has it now: its identities (Google,
 * email) and metadata. Read from the server, because the session object the
 * app keeps is not replaced when only the user changes (connect, disconnect,
 * a new password).
 */
export const useAuthUser = () => {
  const { session } = useAuth();
  const userId = session?.user.id;
  return useQuery({
    queryKey: authUserKey(userId),
    queryFn: async (): Promise<User> => {
      const { data, error } = await supabase.auth.getUser();
      if (error) throw error;
      return data.user;
    },
    enabled: Boolean(userId),
    staleTime: 30_000,
  });
};

/** Call after anything that changes the login's identities or password. */
export const useRefreshAuthUser = () => {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: ['auth-user'] });
};
