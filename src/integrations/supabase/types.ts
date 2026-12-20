export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  __InternalSupabase: { PostgrestVersion: "17.1" }
  public: {
    Tables: {
      exam_attempt_questions: {
        Row: { attempt_id: string; id: string; position: number; question_id: string; selected_index: number | null }
        Insert: { attempt_id: string; id?: string; position: number; question_id: string; selected_index?: number | null }
        Update: { attempt_id?: string; id?: string; position?: number; question_id?: string; selected_index?: number | null }
        Relationships: [
          { foreignKeyName: "exam_attempt_questions_attempt_id_fkey"; columns: ["attempt_id"]; isOneToOne: false; referencedRelation: "exam_attempts"; referencedColumns: ["id"] },
          { foreignKeyName: "exam_attempt_questions_question_id_fkey"; columns: ["question_id"]; isOneToOne: false; referencedRelation: "exam_questions"; referencedColumns: ["id"] },
        ]
        ComputedFields: never
      }
      exam_attempts: {
        Row: { expires_at: string; id: string; pass_mark: number; passed: boolean | null; question_count: number; score: number | null; started_at: string; submitted_at: string | null; user_id: string }
        Insert: { expires_at: string; id?: string; pass_mark?: number; passed?: boolean | null; question_count?: number; score?: number | null; started_at?: string; submitted_at?: string | null; user_id: string }
        Update: { expires_at?: string; id?: string; pass_mark?: number; passed?: boolean | null; question_count?: number; score?: number | null; started_at?: string; submitted_at?: string | null; user_id?: string }
        Relationships: [{ foreignKeyName: "exam_attempts_user_id_fkey"; columns: ["user_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] }]
        ComputedFields: never
      }
      exam_questions: {
        Row: { active: boolean; correct_index: number; created_at: string; id: string; options: NonNullable<Json>; prompt: string; subject: string }
        Insert: { active?: boolean; correct_index: number; created_at?: string; id?: string; options: NonNullable<Json>; prompt: string; subject: string }
        Update: { active?: boolean; correct_index?: number; created_at?: string; id?: string; options?: NonNullable<Json>; prompt?: string; subject?: string }
        Relationships: []
        ComputedFields: never
      }
      profiles: {
        Row: { atc_id: string; country: string; created_at: string; discord_id: string | null; discord_username: string; email: string | null; id: string; roblox_username: string }
        Insert: { atc_id: string; country: string; created_at?: string; discord_id?: string | null; discord_username: string; email?: string | null; id: string; roblox_username: string }
        Update: { atc_id?: string; country?: string; created_at?: string; discord_id?: string | null; discord_username?: string; email?: string | null; id?: string; roblox_username?: string }
        Relationships: []
      }
    }
    Views: { [_ in never]: never }
    Functions: { [_ in never]: never }
    Enums: { [_ in never]: never }
    CompositeTypes: { [_ in never]: never }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">
type DefaultSchema = DatabaseWithoutInternals[Extract<keyof DatabaseWithoutInternals, "public">]
export type Tables<DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"]) | { schema: keyof DatabaseWithoutInternals }, TableName extends (DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals } ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] & DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"]) : never) = never> =
  DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
    ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] & DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends { Row: infer R } ? R : never
    : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
      ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends { Row: infer R } ? R : never
      : never
export type TablesInsert<T extends keyof DefaultSchema["Tables"]> = DefaultSchema["Tables"][T]["Insert"]
export type TablesUpdate<T extends keyof DefaultSchema["Tables"]> = DefaultSchema["Tables"][T]["Update"]
export const Constants = { public: { Enums: {} } } as const
