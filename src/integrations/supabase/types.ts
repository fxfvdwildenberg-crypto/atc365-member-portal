export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      exam_attempt_questions: {
        Row: {
          attempt_id: string
          id: string
          position: number
          question_id: string
          selected_index: number | null
        }
        ComputedFields: never
        Insert: {
          attempt_id: string
          id?: string
          position: number
          question_id: string
          selected_index?: number | null
        }
        Update: {
          attempt_id?: string
          id?: string
          position?: number
          question_id?: string
          selected_index?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "exam_attempt_questions_attempt_id_fkey"
            columns: ["attempt_id"]
            isOneToOne: false
            referencedRelation: "exam_attempts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_attempt_questions_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "exam_questions"
            referencedColumns: ["id"]
          },
        ]
      }
      exam_attempts: {
        Row: {
          exam_type: string
          expires_at: string
          id: string
          pass_mark: number
          passed: boolean | null
          question_count: number
          score: number | null
          started_at: string
          submitted_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          exam_type?: string
          expires_at: string
          id?: string
          pass_mark?: number
          passed?: boolean | null
          question_count?: number
          score?: number | null
          started_at?: string
          submitted_at?: string | null
          user_id: string
        }
        Update: {
          exam_type?: string
          expires_at?: string
          id?: string
          pass_mark?: number
          passed?: boolean | null
          question_count?: number
          score?: number | null
          started_at?: string
          submitted_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "exam_attempts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      exam_questions: {
        Row: {
          active: boolean
          correct_index: number
          created_at: string
          id: string
          options: NonNullable<Json>
          prompt: string
          subject: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          correct_index: number
          created_at?: string
          id?: string
          options: NonNullable<Json>
          prompt: string
          subject: string
        }
        Update: {
          active?: boolean
          correct_index?: number
          created_at?: string
          id?: string
          options?: NonNullable<Json>
          prompt?: string
          subject?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          atc_id: string
          atc_rank: "S1" | "S2" | "S3" | "C1" | "C2" | null
          avatar_url: string | null
          bio: string
          display_name: string | null
          social_links: Json
          country: string
          created_at: string
          discord_id: string | null
          discord_username: string
          email: string | null
          id: string
          roblox_username: string
          roblox_user_id: number | null
          onboarding_completed: boolean
          verified: boolean
        }
        ComputedFields: never
        Insert: {
          atc_id: string
          atc_rank?: "S1" | "S2" | "S3" | "C1" | "C2" | null
          avatar_url?: string | null
          bio?: string
          display_name?: string | null
          social_links?: Json
          country: string
          created_at?: string
          discord_id?: string | null
          discord_username: string
          email?: string | null
          id: string
          roblox_username: string
          roblox_user_id?: number | null
          onboarding_completed?: boolean
          verified?: boolean
        }
        Update: {
          atc_id?: string
          atc_rank?: "S1" | "S2" | "S3" | "C1" | "C2" | null
          avatar_url?: string | null
          bio?: string
          display_name?: string | null
          social_links?: Json
          country?: string
          created_at?: string
          discord_id?: string | null
          discord_username?: string
          email?: string | null
          id?: string
          roblox_username?: string
          roblox_user_id?: number | null
          onboarding_completed?: boolean
          verified?: boolean
        }
        Relationships: []
      }
    }
    Views: {
      public_profiles: {
        Row: {
          atc_id: string
          discord_username: string
          display_name: string | null
          avatar_url: string | null
          bio: string
          social_links: Json
          atpl_passed: boolean
          verified: boolean
          staff_role: string
          atc_rank: "S1" | "S2" | "S3" | "C1" | "C2" | null
        }
        Relationships: []
      }
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
