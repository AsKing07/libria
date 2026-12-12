// Types de la base Libria.
// ⚠ Écrit à la main pour la migration du sprint 1, en attendant le projet Supabase.
// Dès que le projet est relié (npx supabase link), ce fichier est REMPLACÉ par : npm run db:types

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          username: string;
          display_name: string | null;
          avatar_url: string | null;
          bio: string | null;
          role: 'user' | 'admin';
          plan: 'free' | 'premium';
          locale: 'fr' | 'en';
          created_at: string;
        };
        Insert: never;
        Update: {
          username?: string;
          display_name?: string | null;
          avatar_url?: string | null;
          bio?: string | null;
          locale?: 'fr' | 'en';
        };
        Relationships: [];
      };
      books: {
        Row: {
          id: string;
          source: 'openlibrary' | 'googlebooks' | 'gutendex' | 'librivox' | 'community';
          source_id: string;
          title: string;
          authors: string[];
          cover_url: string | null;
          language: string | null;
          published_year: number | null;
          description: string | null;
          epub_url: string | null;
          audio_url: string | null;
          subjects: string[];
          created_at: string;
        };
        Insert: {
          id?: string;
          source: 'openlibrary' | 'googlebooks' | 'gutendex' | 'librivox' | 'community';
          source_id: string;
          title: string;
          authors?: string[];
          cover_url?: string | null;
          language?: string | null;
          published_year?: number | null;
          description?: string | null;
          epub_url?: string | null;
          audio_url?: string | null;
          subjects?: string[];
        };
        Update: never;
        Relationships: [];
      };
      favorites: {
        Row: { user_id: string; book_id: string; created_at: string };
        Insert: { user_id: string; book_id: string };
        Update: never;
        Relationships: [
          { foreignKeyName: 'favorites_user_id_fkey'; columns: ['user_id']; isOneToOne: false; referencedRelation: 'profiles'; referencedColumns: ['id'] },
          { foreignKeyName: 'favorites_book_id_fkey'; columns: ['book_id']; isOneToOne: false; referencedRelation: 'books'; referencedColumns: ['id'] },
        ];
      };
    };
    Views: Record<never, never>;
    Functions: {
      is_admin: { Args: Record<never, never>; Returns: boolean };
    };
    Enums: Record<never, never>;
    CompositeTypes: Record<never, never>;
  };
}

export type Tables<T extends keyof Database['public']['Tables']> = Database['public']['Tables'][T]['Row'];
