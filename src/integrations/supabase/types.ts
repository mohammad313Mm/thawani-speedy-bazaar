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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      admin_notifications: {
        Row: {
          area_id: string | null
          body: string | null
          created_at: string
          id: string
          kind: string
          read_at: string | null
          ref_id: string | null
          ref_table: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          area_id?: string | null
          body?: string | null
          created_at?: string
          id?: string
          kind: string
          read_at?: string | null
          ref_id?: string | null
          ref_table?: string | null
          title: string
        }
        Update: {
          area_id?: string | null
          body?: string | null
          created_at?: string
          id?: string
          kind?: string
          read_at?: string | null
          ref_id?: string | null
          ref_table?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_notifications_area_id_fkey"
            columns: ["area_id"]
            isOneToOne: false
            referencedRelation: "delivery_areas"
            referencedColumns: ["id"]
          },
        ]
      }
      advertisements: {
        Row: {
          area_id: string | null
          category: string | null
          created_at: string
          ends_at: string | null
          id: string
          image_url: string
          is_active: boolean
          link_url: string | null
          position: string
          sort_order: number
          starts_at: string | null
          store_id: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          area_id?: string | null
          category?: string | null
          created_at?: string
          ends_at?: string | null
          id?: string
          image_url: string
          is_active?: boolean
          link_url?: string | null
          position?: string
          sort_order?: number
          starts_at?: string | null
          store_id?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          area_id?: string | null
          category?: string | null
          created_at?: string
          ends_at?: string | null
          id?: string
          image_url?: string
          is_active?: boolean
          link_url?: string | null
          position?: string
          sort_order?: number
          starts_at?: string | null
          store_id?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "advertisements_area_id_fkey"
            columns: ["area_id"]
            isOneToOne: false
            referencedRelation: "delivery_areas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "advertisements_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      app_categories: {
        Row: {
          area_id: string | null
          created_at: string
          description: string | null
          icon_url: string | null
          id: string
          image_url: string | null
          is_active: boolean
          key: string
          name: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          area_id?: string | null
          created_at?: string
          description?: string | null
          icon_url?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean
          key: string
          name: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          area_id?: string | null
          created_at?: string
          description?: string | null
          icon_url?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean
          key?: string
          name?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "app_categories_area_id_fkey"
            columns: ["area_id"]
            isOneToOne: false
            referencedRelation: "delivery_areas"
            referencedColumns: ["id"]
          },
        ]
      }
      broadcast_deliveries: {
        Row: {
          broadcast_id: string
          device_id: string
          error_code: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          broadcast_id: string
          device_id: string
          error_code?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          broadcast_id?: string
          device_id?: string
          error_code?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "broadcast_deliveries_broadcast_id_fkey"
            columns: ["broadcast_id"]
            isOneToOne: false
            referencedRelation: "broadcast_notifications"
            referencedColumns: ["id"]
          },
        ]
      }
      broadcast_notifications: {
        Row: {
          area_id: string | null
          body: string
          created_at: string
          id: string
          is_active: boolean
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          area_id?: string | null
          body: string
          created_at?: string
          id?: string
          is_active?: boolean
          title?: string
          updated_at?: string
        }
        Update: {
          area_id?: string | null
          body?: string
          created_at?: string
          id?: string
          is_active?: boolean
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "broadcast_notifications_area_id_fkey"
            columns: ["area_id"]
            isOneToOne: false
            referencedRelation: "delivery_areas"
            referencedColumns: ["id"]
          },
        ]
      }
      broadcast_reads: {
        Row: {
          broadcast_id: string
          read_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          broadcast_id: string
          read_at?: string
          user_id: string
        }
        Update: {
          broadcast_id?: string
          read_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "broadcast_reads_broadcast_id_fkey"
            columns: ["broadcast_id"]
            isOneToOne: false
            referencedRelation: "broadcast_notifications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "broadcast_reads_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_orders: {
        Row: {
          accepted_at: string | null
          address: string
          area_id: string | null
          created_at: string
          customer_id: string | null
          customer_lat: number | null
          customer_lng: number | null
          customer_name: string | null
          customer_phone: string
          delivered_at: string | null
          delivery_fee: number
          driver_id: string | null
          driver_lat: number | null
          driver_lng: number | null
          driver_location_updated_at: string | null
          escalation_due_at: string | null
          id: string
          items: NonNullable<Json>
          local_order_id: string | null
          notes: string | null
          notified_at: string | null
          owner_escalation_sent: boolean
          owner_escalation_sent_at: string | null
          payment_method: string
          status: string
          store_id: string
          subtotal: number
          total: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          address: string
          area_id?: string | null
          created_at?: string
          customer_id?: string | null
          customer_lat?: number | null
          customer_lng?: number | null
          customer_name?: string | null
          customer_phone: string
          delivered_at?: string | null
          delivery_fee?: number
          driver_id?: string | null
          driver_lat?: number | null
          driver_lng?: number | null
          driver_location_updated_at?: string | null
          escalation_due_at?: string | null
          id?: string
          items?: NonNullable<Json>
          local_order_id?: string | null
          notes?: string | null
          notified_at?: string | null
          owner_escalation_sent?: boolean
          owner_escalation_sent_at?: string | null
          payment_method?: string
          status?: string
          store_id: string
          subtotal?: number
          total?: number
          updated_at?: string
        }
        Update: {
          accepted_at?: string | null
          address?: string
          area_id?: string | null
          created_at?: string
          customer_id?: string | null
          customer_lat?: number | null
          customer_lng?: number | null
          customer_name?: string | null
          customer_phone?: string
          delivered_at?: string | null
          delivery_fee?: number
          driver_id?: string | null
          driver_lat?: number | null
          driver_lng?: number | null
          driver_location_updated_at?: string | null
          escalation_due_at?: string | null
          id?: string
          items?: NonNullable<Json>
          local_order_id?: string | null
          notes?: string | null
          notified_at?: string | null
          owner_escalation_sent?: boolean
          owner_escalation_sent_at?: string | null
          payment_method?: string
          status?: string
          store_id?: string
          subtotal?: number
          total?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_orders_area_id_fkey"
            columns: ["area_id"]
            isOneToOne: false
            referencedRelation: "delivery_areas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_orders_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      delivery_areas: {
        Row: {
          boundary_points: NonNullable<Json>
          city: string | null
          created_at: string
          fee_iqd: number
          id: string
          is_active: boolean
          min_order_iqd: number
          name_ar: string
          name_en: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          boundary_points?: NonNullable<Json>
          city?: string | null
          created_at?: string
          fee_iqd?: number
          id?: string
          is_active?: boolean
          min_order_iqd?: number
          name_ar: string
          name_en?: string | null
          updated_at?: string
        }
        Update: {
          boundary_points?: NonNullable<Json>
          city?: string | null
          created_at?: string
          fee_iqd?: number
          id?: string
          is_active?: boolean
          min_order_iqd?: number
          name_ar?: string
          name_en?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      device_tokens: {
        Row: {
          created_at: string
          id: string
          platform: string
          role: string
          token: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          platform?: string
          role: string
          token: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          platform?: string
          role?: string
          token?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      driver_applications: {
        Row: {
          admin_note: string | null
          applicant_note: string | null
          area_id: string | null
          created_at: string
          email: string | null
          full_name: string
          id: string
          phone: string
          status: Database["public"]["Enums"]["application_status"]
          updated_at: string
          user_id: string
          vehicle_type: string | null
        }
        ComputedFields: never
        Insert: {
          admin_note?: string | null
          applicant_note?: string | null
          area_id?: string | null
          created_at?: string
          email?: string | null
          full_name: string
          id?: string
          phone: string
          status?: Database["public"]["Enums"]["application_status"]
          updated_at?: string
          user_id: string
          vehicle_type?: string | null
        }
        Update: {
          admin_note?: string | null
          applicant_note?: string | null
          area_id?: string | null
          created_at?: string
          email?: string | null
          full_name?: string
          id?: string
          phone?: string
          status?: Database["public"]["Enums"]["application_status"]
          updated_at?: string
          user_id?: string
          vehicle_type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "driver_applications_area_id_fkey"
            columns: ["area_id"]
            isOneToOne: false
            referencedRelation: "delivery_areas"
            referencedColumns: ["id"]
          },
        ]
      }
      driver_delivery_areas: {
        Row: {
          area_id: string
          created_at: string
          driver_id: string
        }
        ComputedFields: never
        Insert: {
          area_id: string
          created_at?: string
          driver_id: string
        }
        Update: {
          area_id?: string
          created_at?: string
          driver_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "driver_delivery_areas_area_id_fkey"
            columns: ["area_id"]
            isOneToOne: false
            referencedRelation: "delivery_areas"
            referencedColumns: ["id"]
          },
        ]
      }
      general_store_areas: {
        Row: {
          area_id: string
          created_at: string
          store_id: string
        }
        ComputedFields: never
        Insert: {
          area_id: string
          created_at?: string
          store_id: string
        }
        Update: {
          area_id?: string
          created_at?: string
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "general_store_areas_area_id_fkey"
            columns: ["area_id"]
            isOneToOne: false
            referencedRelation: "delivery_areas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "general_store_areas_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      internal_job_secrets: {
        Row: {
          created_at: string
          name: string
          secret: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          name: string
          secret?: string
        }
        Update: {
          created_at?: string
          name?: string
          secret?: string
        }
        Relationships: []
      }
      merchant_applications: {
        Row: {
          admin_note: string | null
          applicant_note: string | null
          area_id: string | null
          created_at: string
          email: string | null
          full_name: string
          general_store_id: string | null
          id: string
          phone: string
          status: Database["public"]["Enums"]["application_status"]
          store_name: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          admin_note?: string | null
          applicant_note?: string | null
          area_id?: string | null
          created_at?: string
          email?: string | null
          full_name: string
          general_store_id?: string | null
          id?: string
          phone: string
          status?: Database["public"]["Enums"]["application_status"]
          store_name?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          admin_note?: string | null
          applicant_note?: string | null
          area_id?: string | null
          created_at?: string
          email?: string | null
          full_name?: string
          general_store_id?: string | null
          id?: string
          phone?: string
          status?: Database["public"]["Enums"]["application_status"]
          store_name?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "merchant_applications_area_id_fkey"
            columns: ["area_id"]
            isOneToOne: false
            referencedRelation: "delivery_areas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "merchant_applications_general_store_id_fkey"
            columns: ["general_store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          category: string | null
          created_at: string
          description: string | null
          discount_active: boolean
          discount_price_iqd: number | null
          id: string
          image_url: string | null
          is_available: boolean
          name_ar: string
          price_iqd: number
          sort_order: number
          store_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          created_at?: string
          description?: string | null
          discount_active?: boolean
          discount_price_iqd?: number | null
          id?: string
          image_url?: string | null
          is_available?: boolean
          name_ar: string
          price_iqd?: number
          sort_order?: number
          store_id: string
          updated_at?: string
        }
        Update: {
          category?: string | null
          created_at?: string
          description?: string | null
          discount_active?: boolean
          discount_price_iqd?: number | null
          id?: string
          image_url?: string | null
          is_available?: boolean
          name_ar?: string
          price_iqd?: number
          sort_order?: number
          store_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "products_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          area_id: string | null
          created_at: string
          full_name: string | null
          id: string
          is_available: boolean
          phone: string | null
          status: Database["public"]["Enums"]["account_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          area_id?: string | null
          created_at?: string
          full_name?: string | null
          id: string
          is_available?: boolean
          phone?: string | null
          status?: Database["public"]["Enums"]["account_status"]
          updated_at?: string
        }
        Update: {
          area_id?: string | null
          created_at?: string
          full_name?: string | null
          id?: string
          is_available?: boolean
          phone?: string | null
          status?: Database["public"]["Enums"]["account_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_area_id_fkey"
            columns: ["area_id"]
            isOneToOne: false
            referencedRelation: "delivery_areas"
            referencedColumns: ["id"]
          },
        ]
      }
      stores: {
        Row: {
          address: string | null
          area_id: string | null
          category: string | null
          commission_amount: number
          commission_rate: number
          commission_type: string
          cover_url: string | null
          created_at: string
          delivery_available: boolean
          description: string | null
          id: string
          is_general: boolean
          is_open: boolean
          latitude: number | null
          logo_url: string | null
          longitude: number | null
          name: string
          owner_id: string | null
          phone: string | null
          status: Database["public"]["Enums"]["account_status"]
          updated_at: string
          working_hours: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          area_id?: string | null
          category?: string | null
          commission_amount?: number
          commission_rate?: number
          commission_type?: string
          cover_url?: string | null
          created_at?: string
          delivery_available?: boolean
          description?: string | null
          id?: string
          is_general?: boolean
          is_open?: boolean
          latitude?: number | null
          logo_url?: string | null
          longitude?: number | null
          name: string
          owner_id?: string | null
          phone?: string | null
          status?: Database["public"]["Enums"]["account_status"]
          updated_at?: string
          working_hours?: string | null
        }
        Update: {
          address?: string | null
          area_id?: string | null
          category?: string | null
          commission_amount?: number
          commission_rate?: number
          commission_type?: string
          cover_url?: string | null
          created_at?: string
          delivery_available?: boolean
          description?: string | null
          id?: string
          is_general?: boolean
          is_open?: boolean
          latitude?: number | null
          logo_url?: string | null
          longitude?: number | null
          name?: string
          owner_id?: string | null
          phone?: string | null
          status?: Database["public"]["Enums"]["account_status"]
          updated_at?: string
          working_hours?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "stores_area_id_fkey"
            columns: ["area_id"]
            isOneToOne: false
            referencedRelation: "delivery_areas"
            referencedColumns: ["id"]
          },
        ]
      }
      support_chat_messages: {
        Row: {
          body: string
          created_at: string
          id: string
          push_sent_at: string | null
          sender: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
          push_sent_at?: string | null
          sender: string
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          push_sent_at?: string | null
          sender?: string
          user_id?: string
        }
        Relationships: []
      }
      support_messages: {
        Row: {
          admin_note: string | null
          created_at: string
          full_name: string | null
          id: string
          message: string
          phone: string | null
          status: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          admin_note?: string | null
          created_at?: string
          full_name?: string | null
          id?: string
          message: string
          phone?: string | null
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          admin_note?: string | null
          created_at?: string
          full_name?: string | null
          id?: string
          message?: string
          phone?: string | null
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      taxi_drivers: {
        Row: {
          area_id: string | null
          created_at: string
          full_name: string | null
          id: string
          is_active: boolean
          phone: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          area_id?: string | null
          created_at?: string
          full_name?: string | null
          id?: string
          is_active?: boolean
          phone: string
          user_id?: string | null
        }
        Update: {
          area_id?: string | null
          created_at?: string
          full_name?: string | null
          id?: string
          is_active?: boolean
          phone?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "taxi_drivers_area_id_fkey"
            columns: ["area_id"]
            isOneToOne: false
            referencedRelation: "delivery_areas"
            referencedColumns: ["id"]
          },
        ]
      }
      taxi_requests: {
        Row: {
          accepted_at: string | null
          address: string
          area_id: string | null
          created_at: string
          customer_id: string | null
          customer_lat: number | null
          customer_lng: number | null
          customer_name: string | null
          customer_phone: string
          delivered_at: string | null
          driver_id: string | null
          id: string
          local_ref: string | null
          notes: string | null
          rejected_at: string | null
          status: string
          updated_at: string
          vehicle_type: string | null
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          address: string
          area_id?: string | null
          created_at?: string
          customer_id?: string | null
          customer_lat?: number | null
          customer_lng?: number | null
          customer_name?: string | null
          customer_phone: string
          delivered_at?: string | null
          driver_id?: string | null
          id?: string
          local_ref?: string | null
          notes?: string | null
          rejected_at?: string | null
          status?: string
          updated_at?: string
          vehicle_type?: string | null
        }
        Update: {
          accepted_at?: string | null
          address?: string
          area_id?: string | null
          created_at?: string
          customer_id?: string | null
          customer_lat?: number | null
          customer_lng?: number | null
          customer_name?: string | null
          customer_phone?: string
          delivered_at?: string | null
          driver_id?: string | null
          id?: string
          local_ref?: string | null
          notes?: string | null
          rejected_at?: string | null
          status?: string
          updated_at?: string
          vehicle_type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "taxi_requests_area_id_fkey"
            columns: ["area_id"]
            isOneToOne: false
            referencedRelation: "delivery_areas"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      area_for_point: { Args: { _lat: number; _lng: number }; Returns: string }
      claim_broadcast_deliveries: {
        Args: { _broadcast_id: string; _limit: number }
        Returns: {
          device_id: string
          token: string
        }[]
      }
      cleanup_old_records: { Args: Record<PropertyKey, never>; Returns: Json }
      current_area_id: { Args: Record<PropertyKey, never>; Returns: string }
      delete_finished_customer_order: {
        Args: { _order_id: string }
        Returns: string
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_taxi_driver: { Args: { _user_id: string }; Returns: boolean }
      ping_order_escalation: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      queue_broadcast_deliveries: {
        Args: { _broadcast_id: string }
        Returns: undefined
      }
      unread_broadcast_count: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
    }
    Enums: {
      account_status: "active" | "suspended"
      app_role: "customer" | "merchant" | "driver" | "admin"
      application_status: "pending" | "approved" | "rejected"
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
    Enums: {
      account_status: ["active", "suspended"],
      app_role: ["customer", "merchant", "driver", "admin"],
      application_status: ["pending", "approved", "rejected"],
    },
  },
} as const
