CREATE TABLE "products" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"slug" text,
	"category" text NOT NULL,
	"style" text NOT NULL,
	"material" text NOT NULL,
	"finish" text NOT NULL,
	"description" text,
	"price" real,
	"price_per_ft" real,
	"image_urls" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"is_custom" boolean DEFAULT false NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"specs" text,
	"is_featured" boolean DEFAULT false NOT NULL,
	"is_shop_item" boolean DEFAULT false NOT NULL,
	"pickup_only" boolean DEFAULT false NOT NULL,
	"inventory_quantity" integer,
	"shipping_package_type" text,
	"shipping_weight_oz" real,
	"shipping_length_in" real,
	"shipping_width_in" real,
	"shipping_height_in" real,
	"shipping_notes" text,
	"sku" text,
	"brand" text,
	"gtin" text,
	"mpn" text,
	"identifier_exists" boolean DEFAULT false NOT NULL,
	"condition" text DEFAULT 'new' NOT NULL,
	"availability" text DEFAULT 'in_stock' NOT NULL,
	"google_product_category" text,
	"product_type" text,
	"merchant_shipping_label" text,
	"description_en" text,
	"description_es" text,
	"technical_specs" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ornament_technical_sheets" (
	"id" serial PRIMARY KEY NOT NULL,
	"internal_code" text NOT NULL,
	"name" text NOT NULL,
	"piece_type" text DEFAULT 'Ornamento' NOT NULL,
	"units" text DEFAULT 'in' NOT NULL,
	"dimensions" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"additional_measurements" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"weight" real,
	"tolerances" text,
	"technical_description" text,
	"materials" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"finishes" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"processes" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"hardware" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"fabrication_notes" text,
	"installation_notes" text,
	"internal_notes" text,
	"image_urls" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"related_product_id" integer,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "portfolio_projects" (
	"id" serial PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"slug" text,
	"type" text NOT NULL,
	"style" text NOT NULL,
	"material" text NOT NULL,
	"city" text NOT NULL,
	"description" text,
	"challenge" text,
	"gallery_images" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"before_images" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"after_images" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"is_awarded" boolean DEFAULT false NOT NULL,
	"related_product_id" integer,
	"installation_status" text DEFAULT 'planned' NOT NULL,
	"completed_at" timestamp with time zone,
	"map_published" boolean DEFAULT false NOT NULL,
	"map_address" text,
	"map_neighborhood" text,
	"map_postal_code_partial" text,
	"map_latitude" real,
	"map_longitude" real,
	"map_title" text,
	"map_description" text,
	"map_image_url" text,
	"google_maps_url" text,
	"map_seo_title" text,
	"map_seo_description" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "portfolio_collections" (
	"id" serial PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"name_en" text NOT NULL,
	"name_es" text NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "portfolio_collections_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "portfolio_project_collections" (
	"project_id" integer NOT NULL,
	"collection_id" integer NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "portfolio_project_collections_project_id_collection_id_pk" PRIMARY KEY("project_id","collection_id")
);
--> statement-breakpoint
CREATE TABLE "quotes" (
	"id" serial PRIMARY KEY NOT NULL,
	"order_id" integer,
	"customer_name" text NOT NULL,
	"customer_email" text NOT NULL,
	"customer_phone" text,
	"city" text,
	"zip_code" text,
	"project_type" text NOT NULL,
	"style" text NOT NULL,
	"material" text NOT NULL,
	"finish" text NOT NULL,
	"width" real,
	"height" real,
	"sections" integer,
	"estimated_min" real,
	"estimated_max" real,
	"status" text DEFAULT 'pending' NOT NULL,
	"notes" text,
	"admin_notes" text,
	"reviewed_at" timestamp with time zone,
	"reviewed_by" text,
	"contact_preference" text DEFAULT 'email' NOT NULL,
	"page_source" text,
	"image_urls" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"chat_history" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "orders" (
	"id" serial PRIMARY KEY NOT NULL,
	"order_number" text NOT NULL,
	"quote_id" integer,
	"customer_name" text NOT NULL,
	"customer_email" text NOT NULL,
	"customer_phone" text,
	"address" text,
	"city" text,
	"state" text,
	"zip" text,
	"order_notes" text,
	"checkout_reference" text,
	"total" real DEFAULT 0 NOT NULL,
	"subtotal" real DEFAULT 0 NOT NULL,
	"tax" real DEFAULT 0 NOT NULL,
	"balance_due" real DEFAULT 0 NOT NULL,
	"status" text DEFAULT 'quoted' NOT NULL,
	"payment_status" text DEFAULT 'pending' NOT NULL,
	"stripe_payment_intent_id" text,
	"order_type" text DEFAULT 'project' NOT NULL,
	"fulfillment_method" text DEFAULT 'shipping' NOT NULL,
	"items" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"shipping_status" text DEFAULT 'not_applicable' NOT NULL,
	"shipping_rate_id" text,
	"shipping_service" text,
	"shipping_label_url" text,
	"shipping_carrier" text,
	"shipping_tracking_number" text,
	"shipping_tracking_url" text,
	"shipping_package_type" text,
	"shipping_weight_oz" real,
	"shipping_length_in" real,
	"shipping_width_in" real,
	"shipping_height_in" real,
	"shipping_notes" text,
	"shipped_at" timestamp with time zone,
	"delivered_at" timestamp with time zone,
	"pickup_ready_at" timestamp with time zone,
	"pickup_expires_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "customers" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"phone" text,
	"address" text,
	"city" text,
	"state" text,
	"zip" text,
	"stripe_customer_id" text,
	"is_lead" boolean DEFAULT false NOT NULL,
	"lead_status" text DEFAULT 'new' NOT NULL,
	"source" text,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "review_requests" (
	"id" serial PRIMARY KEY NOT NULL,
	"token" text NOT NULL,
	"order_id" integer,
	"customer_name" text NOT NULL,
	"customer_email" text,
	"customer_phone" text,
	"order_type" text DEFAULT 'project' NOT NULL,
	"campaign_source" text DEFAULT 'order' NOT NULL,
	"project_type" text,
	"completed_at" timestamp with time zone,
	"status" text DEFAULT 'pending' NOT NULL,
	"rating" integer,
	"review_text" text,
	"is_published" boolean DEFAULT false NOT NULL,
	"send_after_at" timestamp with time zone,
	"token_expires_at" timestamp with time zone,
	"reminder_count" integer DEFAULT 0 NOT NULL,
	"reminder_sent_at" timestamp with time zone,
	"opened_at" timestamp with time zone,
	"google_clicked_at" timestamp with time zone,
	"site_review_clicked_at" timestamp with time zone,
	"opt_out_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "review_requests_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "review_settings" (
	"id" serial PRIMARY KEY NOT NULL,
	"google_review_url" text,
	"guide_phrases" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"module_enabled" boolean DEFAULT true NOT NULL,
	"platform_order" jsonb DEFAULT '["google","facebook","yelp"]'::jsonb NOT NULL,
	"facebook_url" text,
	"yelp_url" text,
	"project_delay_hours" integer DEFAULT 2 NOT NULL,
	"shop_delay_days" integer DEFAULT 3 NOT NULL,
	"reminder_delay_days" integer DEFAULT 6 NOT NULL,
	"token_lifetime_days" integer DEFAULT 30 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "seo_image_alts" (
	"id" serial PRIMARY KEY NOT NULL,
	"image_url" text NOT NULL,
	"alt_text" text NOT NULL,
	"context" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "seo_image_alts_image_url_unique" UNIQUE("image_url")
);
--> statement-breakpoint
CREATE TABLE "seo_pages" (
	"id" serial PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"page_title" text,
	"meta_title" text,
	"meta_description" text,
	"keywords" text,
	"og_title" text,
	"og_description" text,
	"og_image" text,
	"canonical" text,
	"robots_directive" text DEFAULT 'index, follow' NOT NULL,
	"schema_markup" text,
	"h1" text,
	"custom_notes" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "seo_pages_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "seo_settings" (
	"id" serial PRIMARY KEY NOT NULL,
	"site_name" text DEFAULT 'Iron Transformation' NOT NULL,
	"site_description" text,
	"site_url" text,
	"default_og_image" text,
	"favicon_url" text,
	"show_shop_on_home" boolean DEFAULT true NOT NULL,
	"shop_enabled" boolean DEFAULT true NOT NULL,
	"google_search_console_code" text,
	"bing_webmaster_code" text,
	"google_analytics_id" text,
	"google_ads_conversion_id" text,
	"google_ads_phone_conversion_label" text,
	"google_ads_lead_conversion_label" text,
	"primary_keywords" text,
	"service_area" text DEFAULT 'Tampa Bay, FL' NOT NULL,
	"business_phone" text,
	"business_address" text,
	"business_hours" text,
	"target_audience" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "seo_agent_runs" (
	"id" serial PRIMARY KEY NOT NULL,
	"status" text DEFAULT 'running' NOT NULL,
	"source_status" text DEFAULT 'site-audit' NOT NULL,
	"summary" text,
	"findings" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"pages_scanned" integer DEFAULT 0 NOT NULL,
	"competitors_scanned" integer DEFAULT 0 NOT NULL,
	"recommendations_created" integer DEFAULT 0 NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"completed_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "seo_agent_settings" (
	"id" serial PRIMARY KEY NOT NULL,
	"autonomy_mode" text DEFAULT 'suggest' NOT NULL,
	"scan_frequency" text DEFAULT 'manual' NOT NULL,
	"target_services" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"target_cities" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"target_keywords" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"competitors" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"ai_rules" text,
	"last_run_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "seo_change_log" (
	"id" serial PRIMARY KEY NOT NULL,
	"recommendation_id" integer,
	"page_slug" text NOT NULL,
	"field" text NOT NULL,
	"old_value" text,
	"new_value" text,
	"action" text DEFAULT 'applied' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "seo_recommendations" (
	"id" serial PRIMARY KEY NOT NULL,
	"run_id" integer,
	"status" text DEFAULT 'pending' NOT NULL,
	"risk_level" text DEFAULT 'low' NOT NULL,
	"kind" text NOT NULL,
	"page_slug" text,
	"field" text,
	"title" text NOT NULL,
	"rationale" text NOT NULL,
	"current_value" text,
	"proposed_value" text,
	"evidence" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"reviewed_at" timestamp with time zone,
	"applied_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "seo_keyword_targets" (
	"id" serial PRIMARY KEY NOT NULL,
	"keyword" text NOT NULL,
	"language" text DEFAULT 'en' NOT NULL,
	"intent" text DEFAULT 'commercial' NOT NULL,
	"service_slug" text,
	"city" text,
	"page_slug" text NOT NULL,
	"priority" text DEFAULT 'medium' NOT NULL,
	"role" text DEFAULT 'supporting' NOT NULL,
	"source" text DEFAULT 'manual' NOT NULL,
	"source_recommendation_id" integer,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "social_settings" (
	"id" serial PRIMARY KEY NOT NULL,
	"site_url" text,
	"facebook_enabled" boolean DEFAULT false NOT NULL,
	"instagram_enabled" boolean DEFAULT false NOT NULL,
	"youtube_enabled" boolean DEFAULT false NOT NULL,
	"facebook_url" text,
	"instagram_url" text,
	"youtube_url" text,
	"auto_include_url" boolean DEFAULT true NOT NULL,
	"default_hashtags" text,
	"default_caption" text,
	"default_cta" text DEFAULT 'See the full project' NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "analytics_events" (
	"id" serial PRIMARY KEY NOT NULL,
	"event_name" text NOT NULL,
	"page_path" text,
	"source" text,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "hero_slides" (
	"id" serial PRIMARY KEY NOT NULL,
	"slogan_en" text NOT NULL,
	"slogan_es" text NOT NULL,
	"image_url" text NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "home_gallery_images" (
	"id" serial PRIMARY KEY NOT NULL,
	"image_url" text NOT NULL,
	"alt_text" text NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "home_marketing_posts" (
	"id" serial PRIMARY KEY NOT NULL,
	"image_url" text NOT NULL,
	"alt_text" text NOT NULL,
	"language" text DEFAULT 'both' NOT NULL,
	"label_en" text,
	"label_es" text,
	"title_en" text,
	"title_es" text,
	"description_en" text,
	"description_es" text,
	"cta_en" text,
	"cta_es" text,
	"href" text,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "system_settings" (
	"id" serial PRIMARY KEY NOT NULL,
	"key" text NOT NULL,
	"value" text,
	"label" text NOT NULL,
	"category" text DEFAULT 'general' NOT NULL,
	"is_secret" boolean DEFAULT false NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "system_settings_key_unique" UNIQUE("key")
);
--> statement-breakpoint
CREATE TABLE "redirects" (
	"id" serial PRIMARY KEY NOT NULL,
	"from_path" text NOT NULL,
	"to_path" text NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"hit_count" integer DEFAULT 0 NOT NULL,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "redirects_from_path_unique" UNIQUE("from_path")
);
--> statement-breakpoint
CREATE TABLE "admin_users" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"password_hash" text NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"last_login_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "marketing_automation_runs" (
	"id" serial PRIMARY KEY NOT NULL,
	"run_key" text NOT NULL,
	"status" text DEFAULT 'running' NOT NULL,
	"campaign_id" integer,
	"scheduled_for" timestamp with time zone NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"completed_at" timestamp with time zone,
	"selected_contact_ids" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"selected_count" integer DEFAULT 0 NOT NULL,
	"sent_count" integer DEFAULT 0 NOT NULL,
	"failed_count" integer DEFAULT 0 NOT NULL,
	"error" text
);
--> statement-breakpoint
CREATE TABLE "marketing_campaign_recipients" (
	"id" serial PRIMARY KEY NOT NULL,
	"campaign_id" integer NOT NULL,
	"contact_id" integer NOT NULL,
	"status" text DEFAULT 'queued' NOT NULL,
	"provider_message_id" text,
	"error" text,
	"sent_at" timestamp with time zone,
	"opened_at" timestamp with time zone,
	"open_count" integer DEFAULT 0 NOT NULL,
	"last_opened_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "marketing_campaigns" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"subject" text NOT NULL,
	"html_body" text NOT NULL,
	"text_body" text,
	"status" text DEFAULT 'draft' NOT NULL,
	"audience" text DEFAULT 'subscribed' NOT NULL,
	"scheduled_at" timestamp with time zone,
	"sent_at" timestamp with time zone,
	"total_recipients" integer DEFAULT 0 NOT NULL,
	"delivered_count" integer DEFAULT 0 NOT NULL,
	"failed_count" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "marketing_contacts" (
	"id" serial PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"name" text,
	"company" text,
	"phone" text,
	"city" text,
	"state" text DEFAULT 'FL' NOT NULL,
	"source" text DEFAULT 'admin' NOT NULL,
	"source_url" text,
	"research_group" text DEFAULT 'other' NOT NULL,
	"consent_status" text DEFAULT 'unknown' NOT NULL,
	"consent_source" text,
	"consented_at" timestamp with time zone,
	"unsubscribed_at" timestamp with time zone,
	"radar_status" text DEFAULT 'pending' NOT NULL,
	"deliverability_status" text DEFAULT 'unknown' NOT NULL,
	"approved_at" timestamp with time zone,
	"last_verified_at" timestamp with time zone,
	"last_contacted_at" timestamp with time zone,
	"bounced_at" timestamp with time zone,
	"notes" text,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "marketing_lead_radar_events" (
	"id" serial PRIMARY KEY NOT NULL,
	"contact_id" integer NOT NULL,
	"event_type" text NOT NULL,
	"from_status" text,
	"to_status" text,
	"note" text,
	"subject" text,
	"provider_message_id" text,
	"error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "marketing_lead_radar_queue" (
	"id" serial PRIMARY KEY NOT NULL,
	"queue_date" text NOT NULL,
	"contact_id" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "marketing_templates" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"subject" text NOT NULL,
	"preheader" text,
	"html_body" text NOT NULL,
	"text_body" text,
	"category" text DEFAULT 'general' NOT NULL,
	"is_system" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "admin_notifications" (
	"id" serial PRIMARY KEY NOT NULL,
	"type" text NOT NULL,
	"title" text NOT NULL,
	"body" text NOT NULL,
	"severity" text DEFAULT 'info' NOT NULL,
	"href" text,
	"entity_type" text,
	"entity_id" integer,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"dedupe_key" text,
	"read_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "site_page_projects" (
	"page_id" integer NOT NULL,
	"project_id" integer NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"is_featured" boolean DEFAULT false NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "site_page_projects_page_id_project_id_pk" PRIMARY KEY("page_id","project_id")
);
--> statement-breakpoint
CREATE TABLE "site_pages" (
	"id" serial PRIMARY KEY NOT NULL,
	"page_type" text NOT NULL,
	"slug" text NOT NULL,
	"name_en" text NOT NULL,
	"name_es" text NOT NULL,
	"seo_title_en" text,
	"seo_title_es" text,
	"seo_description_en" text,
	"seo_description_es" text,
	"canonical_path" text NOT NULL,
	"content" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "chat_conversations" (
	"id" serial PRIMARY KEY NOT NULL,
	"public_id" text NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"language" text DEFAULT 'en' NOT NULL,
	"admin_unread" boolean DEFAULT true NOT NULL,
	"quote_id" integer,
	"customer_name" text,
	"customer_email" text,
	"customer_phone" text,
	"city" text,
	"last_message_preview" text,
	"last_message_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "chat_messages" (
	"id" serial PRIMARY KEY NOT NULL,
	"conversation_id" integer NOT NULL,
	"role" text NOT NULL,
	"source" text DEFAULT 'visitor' NOT NULL,
	"content" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "startup_migration_markers" (
	"name" text PRIMARY KEY NOT NULL,
	"applied_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "push_subscriptions" (
	"id" serial PRIMARY KEY NOT NULL,
	"endpoint" text NOT NULL,
	"p256dh" text NOT NULL,
	"auth" text NOT NULL,
	"audience" text NOT NULL,
	"conversation_public_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "visitor_presence" (
	"session_id" text PRIMARY KEY NOT NULL,
	"current_path" text NOT NULL,
	"location_area" text DEFAULT 'unknown' NOT NULL,
	"last_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "google_business_posts" (
	"id" serial PRIMARY KEY NOT NULL,
	"project_id" integer NOT NULL,
	"location_name" text NOT NULL,
	"remote_post_name" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"error" text,
	"attempted_at" timestamp with time zone,
	"published_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "ornament_technical_sheets" ADD CONSTRAINT "ornament_technical_sheets_related_product_id_products_id_fk" FOREIGN KEY ("related_product_id") REFERENCES "public"."products"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "portfolio_project_collections" ADD CONSTRAINT "portfolio_project_collections_project_id_portfolio_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."portfolio_projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "portfolio_project_collections" ADD CONSTRAINT "portfolio_project_collections_collection_id_portfolio_collections_id_fk" FOREIGN KEY ("collection_id") REFERENCES "public"."portfolio_collections"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "site_page_projects" ADD CONSTRAINT "site_page_projects_page_id_site_pages_id_fk" FOREIGN KEY ("page_id") REFERENCES "public"."site_pages"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "site_page_projects" ADD CONSTRAINT "site_page_projects_project_id_portfolio_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."portfolio_projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "products_slug_unique" ON "products" USING btree ("slug");--> statement-breakpoint
CREATE UNIQUE INDEX "products_sku_unique" ON "products" USING btree ("sku");--> statement-breakpoint
CREATE UNIQUE INDEX "portfolio_projects_slug_unique" ON "portfolio_projects" USING btree ("slug");--> statement-breakpoint
CREATE UNIQUE INDEX "orders_checkout_reference_unique" ON "orders" USING btree ("checkout_reference") WHERE "orders"."checkout_reference" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "orders_stripe_payment_intent_id_unique" ON "orders" USING btree ("stripe_payment_intent_id") WHERE "orders"."stripe_payment_intent_id" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "orders_order_number_unique" ON "orders" USING btree ("order_number");--> statement-breakpoint
CREATE UNIQUE INDEX "orders_quote_id_unique" ON "orders" USING btree ("quote_id") WHERE "orders"."quote_id" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "review_requests_order_unique" ON "review_requests" USING btree ("order_id");--> statement-breakpoint
CREATE UNIQUE INDEX "admin_users_email_unique" ON "admin_users" USING btree ("email");--> statement-breakpoint
CREATE UNIQUE INDEX "marketing_automation_run_key_unique" ON "marketing_automation_runs" USING btree ("run_key");--> statement-breakpoint
CREATE UNIQUE INDEX "marketing_campaign_recipient_unique" ON "marketing_campaign_recipients" USING btree ("campaign_id","contact_id");--> statement-breakpoint
CREATE UNIQUE INDEX "marketing_contacts_email_unique" ON "marketing_contacts" USING btree ("email");--> statement-breakpoint
CREATE INDEX "marketing_contacts_radar_status_idx" ON "marketing_contacts" USING btree ("radar_status");--> statement-breakpoint
CREATE INDEX "marketing_lead_radar_events_contact_created_idx" ON "marketing_lead_radar_events" USING btree ("contact_id","created_at");--> statement-breakpoint
CREATE INDEX "marketing_lead_radar_events_created_idx" ON "marketing_lead_radar_events" USING btree ("created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "marketing_lead_radar_queue_contact_unique" ON "marketing_lead_radar_queue" USING btree ("contact_id");--> statement-breakpoint
CREATE INDEX "marketing_lead_radar_queue_date_idx" ON "marketing_lead_radar_queue" USING btree ("queue_date","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "admin_notifications_dedupe_unique" ON "admin_notifications" USING btree ("dedupe_key");--> statement-breakpoint
CREATE INDEX "admin_notifications_created_at_idx" ON "admin_notifications" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "admin_notifications_unread_idx" ON "admin_notifications" USING btree ("read_at","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "site_pages_slug_unique" ON "site_pages" USING btree ("slug");--> statement-breakpoint
CREATE UNIQUE INDEX "chat_conversations_public_id_unique" ON "chat_conversations" USING btree ("public_id");--> statement-breakpoint
CREATE INDEX "chat_conversations_unread_idx" ON "chat_conversations" USING btree ("admin_unread","last_message_at");--> statement-breakpoint
CREATE INDEX "chat_conversations_last_message_idx" ON "chat_conversations" USING btree ("last_message_at");--> statement-breakpoint
CREATE INDEX "chat_messages_conversation_idx" ON "chat_messages" USING btree ("conversation_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "push_subscriptions_endpoint_audience_unique" ON "push_subscriptions" USING btree ("endpoint","audience");--> statement-breakpoint
CREATE INDEX "push_subscriptions_audience_conversation_idx" ON "push_subscriptions" USING btree ("audience","conversation_public_id");--> statement-breakpoint
CREATE INDEX "visitor_presence_last_seen_at_idx" ON "visitor_presence" USING btree ("last_seen_at");--> statement-breakpoint
CREATE INDEX "visitor_presence_current_path_idx" ON "visitor_presence" USING btree ("current_path");--> statement-breakpoint
CREATE INDEX "visitor_presence_location_area_idx" ON "visitor_presence" USING btree ("location_area");--> statement-breakpoint
CREATE UNIQUE INDEX "google_business_posts_project_location_unique" ON "google_business_posts" USING btree ("project_id","location_name");