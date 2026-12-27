export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1";
  };
  public: {
    Tables: {
      admin_lineage: {
        Row: {
          area_fraction: number | null;
          change_type: string;
          effective_on: string;
          from_unit_id: string;
          source: string;
          to_unit_id: string;
        };
        ComputedFields: never;
        Insert: {
          area_fraction?: number | null;
          change_type: string;
          effective_on: string;
          from_unit_id: string;
          source: string;
          to_unit_id: string;
        };
        Update: {
          area_fraction?: number | null;
          change_type?: string;
          effective_on?: string;
          from_unit_id?: string;
          source?: string;
          to_unit_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "admin_lineage_from_unit_id_fkey";
            columns: ["from_unit_id"];
            isOneToOne: false;
            referencedRelation: "admin_units";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "admin_lineage_to_unit_id_fkey";
            columns: ["to_unit_id"];
            isOneToOne: false;
            referencedRelation: "admin_units";
            referencedColumns: ["id"];
          },
        ];
      };
      admin_regions: {
        Row: {
          code: string;
          geom: unknown;
          id: string;
          name: string;
          source: string;
          valid_during: unknown;
        };
        ComputedFields: never;
        Insert: {
          code: string;
          geom?: unknown;
          id?: string;
          name: string;
          source: string;
          valid_during: unknown;
        };
        Update: {
          code?: string;
          geom?: unknown;
          id?: string;
          name?: string;
          source?: string;
          valid_during?: unknown;
        };
        Relationships: [];
      };
      admin_units: {
        Row: {
          code: string;
          geom: unknown;
          id: string;
          level: string;
          name: string;
          parent_id: string | null;
          region_id: string | null;
          source: string;
          valid_during: unknown;
        };
        ComputedFields: never;
        Insert: {
          code: string;
          geom: unknown;
          id?: string;
          level: string;
          name: string;
          parent_id?: string | null;
          region_id?: string | null;
          source: string;
          valid_during: unknown;
        };
        Update: {
          code?: string;
          geom?: unknown;
          id?: string;
          level?: string;
          name?: string;
          parent_id?: string | null;
          region_id?: string | null;
          source?: string;
          valid_during?: unknown;
        };
        Relationships: [
          {
            foreignKeyName: "admin_units_parent_id_fkey";
            columns: ["parent_id"];
            isOneToOne: false;
            referencedRelation: "admin_units";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "admin_units_region_id_fkey";
            columns: ["region_id"];
            isOneToOne: false;
            referencedRelation: "admin_regions";
            referencedColumns: ["id"];
          },
        ];
      };
      ai_conversations: {
        Row: {
          context_unit_id: string | null;
          context_unit_name: string | null;
          created_at: string;
          id: string;
          is_pinned: boolean;
          last_message_at: string;
          last_message_preview: string;
          message_count: number;
          owner_id: string;
          title: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          context_unit_id?: string | null;
          context_unit_name?: string | null;
          created_at?: string;
          id?: string;
          is_pinned?: boolean;
          last_message_at?: string;
          last_message_preview?: string;
          message_count?: number;
          owner_id?: string;
          title: string;
          updated_at?: string;
        };
        Update: {
          context_unit_id?: string | null;
          context_unit_name?: string | null;
          created_at?: string;
          id?: string;
          is_pinned?: boolean;
          last_message_at?: string;
          last_message_preview?: string;
          message_count?: number;
          owner_id?: string;
          title?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "ai_conversations_context_unit_id_fkey";
            columns: ["context_unit_id"];
            isOneToOne: false;
            referencedRelation: "admin_units";
            referencedColumns: ["id"];
          },
        ];
      };
      ai_messages: {
        Row: {
          citations: NonNullable<Json>;
          content: string;
          conversation_id: string;
          created_at: string;
          id: string;
          is_error: boolean;
          map_actions: NonNullable<Json>;
          role: string;
          suggested_follow_ups: NonNullable<Json>;
          tool_steps: NonNullable<Json>;
          visuals: NonNullable<Json>;
        };
        ComputedFields: never;
        Insert: {
          citations?: NonNullable<Json>;
          content: string;
          conversation_id: string;
          created_at?: string;
          id?: string;
          is_error?: boolean;
          map_actions?: NonNullable<Json>;
          role: string;
          suggested_follow_ups?: NonNullable<Json>;
          tool_steps?: NonNullable<Json>;
          visuals?: NonNullable<Json>;
        };
        Update: {
          citations?: NonNullable<Json>;
          content?: string;
          conversation_id?: string;
          created_at?: string;
          id?: string;
          is_error?: boolean;
          map_actions?: NonNullable<Json>;
          role?: string;
          suggested_follow_ups?: NonNullable<Json>;
          tool_steps?: NonNullable<Json>;
          visuals?: NonNullable<Json>;
        };
        Relationships: [
          {
            foreignKeyName: "ai_messages_conversation_id_fkey";
            columns: ["conversation_id"];
            isOneToOne: false;
            referencedRelation: "ai_conversations";
            referencedColumns: ["id"];
          },
        ];
      };
      audit_logs: {
        Row: {
          action: string;
          actor_id: string | null;
          created_at: string;
          entity_id: string | null;
          entity_type: string;
          id: string;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          actor_id?: string | null;
          created_at?: string;
          entity_id?: string | null;
          entity_type: string;
          id?: string;
        };
        Update: {
          action?: string;
          actor_id?: string | null;
          created_at?: string;
          entity_id?: string | null;
          entity_type?: string;
          id?: string;
        };
        Relationships: [];
      };
      custom_layer_features: {
        Row: {
          created_at: string;
          geom: unknown;
          id: string;
          layer_id: string;
          properties: NonNullable<Json>;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          geom: unknown;
          id?: string;
          layer_id: string;
          properties?: NonNullable<Json>;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          geom?: unknown;
          id?: string;
          layer_id?: string;
          properties?: NonNullable<Json>;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "custom_layer_features_layer_id_fkey";
            columns: ["layer_id"];
            isOneToOne: false;
            referencedRelation: "layer_catalog";
            referencedColumns: ["id"];
          },
        ];
      };
      demographics_timeseries: {
        Row: {
          admin_unit_id: string;
          created_at: string;
          households: number | null;
          id: string;
          income_per_capita_monthly_vnd: number | null;
          period_end: string;
          period_start: string;
          population: number | null;
          source: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          admin_unit_id: string;
          created_at?: string;
          households?: number | null;
          id?: string;
          income_per_capita_monthly_vnd?: number | null;
          period_end: string;
          period_start: string;
          population?: number | null;
          source: string;
          updated_at?: string;
        };
        Update: {
          admin_unit_id?: string;
          created_at?: string;
          households?: number | null;
          id?: string;
          income_per_capita_monthly_vnd?: number | null;
          period_end?: string;
          period_start?: string;
          population?: number | null;
          source?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "demographics_timeseries_admin_unit_id_fkey";
            columns: ["admin_unit_id"];
            isOneToOne: false;
            referencedRelation: "admin_units";
            referencedColumns: ["id"];
          },
        ];
      };
      h3_market_grid: {
        Row: {
          created_at: string;
          geom: unknown;
          h3_index: string;
          id: string;
          metrics: NonNullable<Json>;
          period_start: string;
          resolution: number;
          source: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          geom: unknown;
          h3_index: string;
          id?: string;
          metrics?: NonNullable<Json>;
          period_start: string;
          resolution: number;
          source: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          geom?: unknown;
          h3_index?: string;
          id?: string;
          metrics?: NonNullable<Json>;
          period_start?: string;
          resolution?: number;
          source?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      hanoi_enterprise_locations: {
        Row: {
          address: string | null;
          admin_unit_id: string;
          as_of: string;
          geom: unknown;
          location_method: string;
          name: string;
          osm_ref: string;
          site_type: string;
        };
        ComputedFields: never;
        Insert: {
          address?: string | null;
          admin_unit_id: string;
          as_of: string;
          geom: unknown;
          location_method: string;
          name: string;
          osm_ref: string;
          site_type: string;
        };
        Update: {
          address?: string | null;
          admin_unit_id?: string;
          as_of?: string;
          geom?: unknown;
          location_method?: string;
          name?: string;
          osm_ref?: string;
          site_type?: string;
        };
        Relationships: [
          {
            foreignKeyName: "hanoi_enterprise_locations_admin_unit_id_fkey";
            columns: ["admin_unit_id"];
            isOneToOne: false;
            referencedRelation: "admin_units";
            referencedColumns: ["id"];
          },
        ];
      };
      hanoi_transport_points: {
        Row: {
          address: string | null;
          admin_unit_id: string | null;
          as_of: string;
          category: string;
          geom: unknown;
          name: string;
          operator_name: string | null;
          original_poi: Json | null;
          osm_ref: string;
          published: boolean;
          stop_ref: string | null;
        };
        ComputedFields: never;
        Insert: {
          address?: string | null;
          admin_unit_id?: string | null;
          as_of: string;
          category: string;
          geom: unknown;
          name: string;
          operator_name?: string | null;
          original_poi?: Json | null;
          osm_ref: string;
          published?: boolean;
          stop_ref?: string | null;
        };
        Update: {
          address?: string | null;
          admin_unit_id?: string | null;
          as_of?: string;
          category?: string;
          geom?: unknown;
          name?: string;
          operator_name?: string | null;
          original_poi?: Json | null;
          osm_ref?: string;
          published?: boolean;
          stop_ref?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "hanoi_transport_points_admin_unit_id_fkey";
            columns: ["admin_unit_id"];
            isOneToOne: false;
            referencedRelation: "admin_units";
            referencedColumns: ["id"];
          },
        ];
      };
      layer_catalog: {
        Row: {
          color: string | null;
          created_at: string;
          description: string;
          id: string;
          kind: string;
          name: string;
          owner_id: string | null;
          slug: string;
          sort_order: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          color?: string | null;
          created_at?: string;
          description?: string;
          id?: string;
          kind: string;
          name: string;
          owner_id?: string | null;
          slug: string;
          sort_order?: number;
          updated_at?: string;
        };
        Update: {
          color?: string | null;
          created_at?: string;
          description?: string;
          id?: string;
          kind?: string;
          name?: string;
          owner_id?: string | null;
          slug?: string;
          sort_order?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      pois: {
        Row: {
          admin_unit_id: string | null;
          attributes: NonNullable<Json>;
          category: string;
          created_at: string;
          external_id: string;
          geom: unknown;
          id: string;
          name: string;
          sector: string | null;
          source: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          admin_unit_id?: string | null;
          attributes?: NonNullable<Json>;
          category: string;
          created_at?: string;
          external_id: string;
          geom: unknown;
          id?: string;
          name: string;
          sector?: string | null;
          source: string;
          updated_at?: string;
        };
        Update: {
          admin_unit_id?: string | null;
          attributes?: NonNullable<Json>;
          category?: string;
          created_at?: string;
          external_id?: string;
          geom?: unknown;
          id?: string;
          name?: string;
          sector?: string | null;
          source?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "pois_admin_unit_id_fkey";
            columns: ["admin_unit_id"];
            isOneToOne: false;
            referencedRelation: "admin_units";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          created_at: string;
          display_name: string | null;
          id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          display_name?: string | null;
          id: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          display_name?: string | null;
          id?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      sdss_scenarios: {
        Row: {
          created_at: string;
          id: string;
          model: string;
          name: string;
          owner_id: string;
          parameters: NonNullable<Json>;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          model: string;
          name: string;
          owner_id?: string;
          parameters?: NonNullable<Json>;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          model?: string;
          name?: string;
          owner_id?: string;
          parameters?: NonNullable<Json>;
          updated_at?: string;
        };
        Relationships: [];
      };
      site_survey_scenarios: {
        Row: {
          as_of_date: string;
          category: string | null;
          created_at: string;
          geom: unknown;
          id: string;
          lat: number;
          lng: number;
          mode: string;
          name: string;
          note: string | null;
          owner_id: string;
          place_label: string | null;
          radii_m: number[];
          ring_metric_mode: string;
          summary: NonNullable<Json>;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          as_of_date?: string;
          category?: string | null;
          created_at?: string;
          geom?: never;
          id?: string;
          lat: number;
          lng: number;
          mode: string;
          name: string;
          note?: string | null;
          owner_id?: string;
          place_label?: string | null;
          radii_m: number[];
          ring_metric_mode?: string;
          summary?: NonNullable<Json>;
          updated_at?: string;
        };
        Update: {
          as_of_date?: string;
          category?: string | null;
          created_at?: string;
          geom?: never;
          id?: string;
          lat?: number;
          lng?: number;
          mode?: string;
          name?: string;
          note?: string | null;
          owner_id?: string;
          place_label?: string | null;
          radii_m?: number[];
          ring_metric_mode?: string;
          summary?: NonNullable<Json>;
          updated_at?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      analyze_buffer_zone: {
        Args: {
          p_as_of_date?: string;
          p_category?: string;
          p_lat: number;
          p_lng: number;
          p_radius_meters?: number;
          p_sector?: string;
        };
        Returns: Json;
      };
      analyze_multi_ring_buffer: {
        Args: {
          p_as_of_date?: string;
          p_category?: string;
          p_lat: number;
          p_lng: number;
          p_radii_meters?: number[];
          p_sector?: string;
        };
        Returns: Json;
      };
      export_custom_layer: { Args: { target_layer_id: string }; Returns: Json };
      extract_h3_metric_value: {
        Args: { p_metric_key: string; p_metrics: Json };
        Returns: number;
      };
      get_admin_unit_detail: { Args: { unit_id: string }; Returns: Json };
      get_area_report_poi: {
        Args: {
          p_admin_unit_id?: string;
          p_lat?: number;
          p_lng?: number;
          p_radius_meters?: number;
          p_reference_date?: string;
        };
        Returns: Json;
      };
      get_area_report_radius_estimates: {
        Args: { p_lat: number; p_lng: number; p_radius_meters: number };
        Returns: Json;
      };
      get_hanoi_enterprises: { Args: Record<PropertyKey, never>; Returns: Json };
      get_hanoi_transport: {
        Args: { p_category?: string; p_unit_id?: string };
        Returns: Json;
      };
      get_layer_geojson: {
        Args: {
          admin_level?: string;
          as_of_date?: string;
          east: number;
          filters?: Json;
          layer_slug: string;
          map_zoom: number;
          north: number;
          south: number;
          west: number;
        };
        Returns: Json;
      };
      get_poi_detail: {
        Args: { p_id: string; p_radius_m?: number };
        Returns: Json;
      };
      get_poi_stats: {
        Args: {
          p_admin_unit_id?: string;
          p_category?: string;
          p_east?: number;
          p_north?: number;
          p_query?: string;
          p_sector?: string;
          p_south?: number;
          p_ward_limit?: number;
          p_west?: number;
        };
        Returns: Json;
      };
      get_poi_summary: {
        Args: {
          p_admin_unit_id?: string;
          p_category?: string;
          p_east?: number;
          p_north?: number;
          p_query?: string;
          p_sector?: string;
          p_south?: number;
          p_west?: number;
        };
        Returns: Json;
      };
      get_unit_demographics_series: {
        Args: { p_include_lineage?: boolean; p_unit_id: string };
        Returns: Json;
      };
      get_workspace_summary: { Args: Record<PropertyKey, never>; Returns: Json };
      import_custom_layer: {
        Args: { collection: Json; layer_name: string };
        Returns: Json;
      };
      list_h3_datasets: { Args: Record<PropertyKey, never>; Returns: Json };
      normalize_vi_search: { Args: { input: string }; Returns: string };
      poi_check_viewport: {
        Args: {
          p_east: number;
          p_north: number;
          p_south: number;
          p_west: number;
        };
        Returns: unknown;
      };
      poi_resolve_scope: {
        Args: { p_admin_unit_id: string };
        Returns: Record<string, unknown>;
      };
      rank_h3_potential: {
        Args: {
          p_east: number;
          p_metric: string;
          p_north: number;
          p_period: string;
          p_resolution: number;
          p_source: string;
          p_south: number;
          p_west: number;
        };
        Returns: Json;
      };
      rank_market_units: {
        Args: {
          p_as_of_date?: string;
          p_level?: string;
          p_limit?: number;
          p_min_income?: number;
          p_min_population?: number;
          p_parent_id?: string;
          p_poi_category?: string;
          p_poi_sector?: string;
          p_sort_by?: string;
        };
        Returns: Json;
      };
      search_admin_units: {
        Args: {
          as_of_date?: string;
          level_filter?: string;
          max_results?: number;
          search_query?: string;
        };
        Returns: Json;
      };
      search_pois: {
        Args: {
          p_admin_unit_id?: string;
          p_category?: string;
          p_east?: number;
          p_limit?: number;
          p_north?: number;
          p_offset?: number;
          p_query?: string;
          p_sector?: string;
          p_south?: number;
          p_west?: number;
        };
        Returns: Json;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {},
  },
} as const;
