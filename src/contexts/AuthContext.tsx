import React, { createContext, useContext, useEffect, useState } from 'react';
import { User as SupabaseUser } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';

interface UserProfile {
  id: string; // Changed from uid to id to match Supabase convention
  name: string;
  username: string;
  role: 'admin' | 'teacher' | 'student';
  classId?: string;
  teacherId?: string;
}

interface AuthContextType {
  user: SupabaseUser | null;
  profile: UserProfile | null;
  loading: boolean;
  isAuthReady: boolean;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  profile: null,
  loading: true,
  isAuthReady: false,
});

export const useAuth = () => useContext(AuthContext);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<SupabaseUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAuthReady, setIsAuthReady] = useState(false);

  useEffect(() => {
    // Get initial session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
      if (session?.user) {
        fetchProfile(session.user.id);
      } else {
        setLoading(false);
        setIsAuthReady(true);
      }
    });

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      const currentUser = session?.user ?? null;
      setUser(currentUser);
      
      if (currentUser) {
        await fetchProfile(currentUser.id);
      } else {
        setProfile(null);
        setLoading(false);
      }
      setIsAuthReady(true);
    });

    return () => subscription.unsubscribe();
  }, []);

  const fetchProfile = async (userId: string) => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single();

      if (error) {
        if (error.code === 'PGRST116') { // Not found
          // Handle bootstrap for main admin
          const { data: { user } } = await supabase.auth.getUser();
          if (user?.email === "sasalsasal227@gmail.com") {
             const adminProfile = {
               id: userId,
               name: "Main Admin",
               username: "admin",
               role: "admin" as const
             };
             const { error: insertError } = await supabase
               .from('profiles')
               .insert(adminProfile);
             
             if (!insertError) {
               setProfile(adminProfile);
             }
          }
        } else {
          console.error('Error fetching profile:', error);
        }
      } else {
        // Map database naming to component naming if necessary (though I kept them similar)
        setProfile({
          id: data.id,
          name: data.name,
          username: data.username,
          role: data.role,
          classId: data.class_id,
          teacherId: data.teacher_id
        });
      }
    } catch (err) {
      console.error('Unexpected error fetching profile:', err);
    } finally {
      setLoading(false);
    }
  };

  // Real-time profile updates
  useEffect(() => {
    if (user) {
      const channel = supabase
        .channel(`profile-${user.id}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'profiles',
            filter: `id=eq.${user.id}`,
          },
          (payload) => {
            const data = payload.new as any;
            if (data) {
              setProfile({
                id: data.id,
                name: data.name,
                username: data.username,
                role: data.role,
                classId: data.class_id,
                teacherId: data.teacher_id
              });
            }
          }
        )
        .subscribe();

      return () => {
        supabase.removeChannel(channel);
      };
    }
  }, [user]);

  return (
    <AuthContext.Provider value={{ user, profile, loading, isAuthReady }}>
      {children}
    </AuthContext.Provider>
  );
};
