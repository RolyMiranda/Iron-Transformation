/**
 * Idempotent startup migrations.
 *
 * Each statement uses IF NOT EXISTS / IF EXISTS so it is safe to run on
 * every server boot — on a fresh database nothing changes, on an existing
 * one the missing columns are added without touching data.
 *
 * Add new migrations at the END of the `MIGRATIONS` array. Never remove
 * or reorder existing entries so the log stays meaningful.
 */

import { pool } from "@workspace/db";
import { logger } from "./logger";

const MIGRATIONS: { name: string; sql: string }[] = [
  {
    name: "add_portfolio_map_neighborhood",
    sql: `ALTER TABLE portfolio_projects
            ADD COLUMN IF NOT EXISTS map_neighborhood TEXT,
            ADD COLUMN IF NOT EXISTS map_postal_code_partial TEXT;`,
  },
  {
    name: "add_quotes_chat_history_customer_name",
    sql: `ALTER TABLE quotes
            ADD COLUMN IF NOT EXISTS chat_history JSONB,
            ADD COLUMN IF NOT EXISTS customer_name TEXT;`,
  },
  {
    name: "add_marketing_contact_phone",
    sql: `ALTER TABLE marketing_contacts
            ADD COLUMN IF NOT EXISTS phone TEXT;`,
  },
  {
    name: "add_quote_zip_code",
    sql: `ALTER TABLE quotes
            ADD COLUMN IF NOT EXISTS zip_code TEXT;`,
  },
  {
    name: "refresh_entry_portfolio_descriptions",
    sql: `UPDATE portfolio_projects
          SET description = CASE slug
            WHEN 'tampa-bay-classic-ornamental-double-entry-doors' THEN json_build_object(
              'en', 'Custom black wrought-iron double entry doors with glass panels, scrollwork, and matching hand-finished hardware. The design uses symmetrical ornamental details across both door leaves.',
              'es', 'Puertas dobles de entrada en hierro forjado negro con paneles de vidrio, volutas y herrajes terminados a mano a juego. El diseño utiliza detalles ornamentales simétricos en ambas hojas.'
            )::text
            WHEN 'tampa-bay-single-ornamental-iron-entry-doors' THEN json_build_object(
              'en', 'Single custom iron entry doors with privacy glass, decorative scrollwork, and a black metal frame. The assembly combines the metalwork with a glazed front entry.',
              'es', 'Puertas individuales de entrada en hierro con vidrio de privacidad, volutas decorativas y marco metálico negro. El conjunto combina la herrería con una entrada frontal acristalada.'
            )::text
            WHEN 'tampa-bay-arched-iron-entry-doors' THEN json_build_object(
              'en', 'Arched-top iron entry doors and gates with decorative scrolls, spear details, and clear or textured glass fitted to curved masonry openings.',
              'es', 'Puertas y portones de entrada en hierro con parte superior arqueada, volutas decorativas, remates en punta y vidrio claro o texturizado adaptados a aberturas curvas de mampostería.'
            )::text
            WHEN 'tampa-bay-modern-geometric-double-glass-doors' THEN json_build_object(
              'en', 'Double iron doors with geometric glass openings, slim sightlines, and substantial pull handles. The metal frames and glass panels define a clean modern entry assembly.',
              'es', 'Puertas dobles de hierro con aberturas geométricas de vidrio, perfiles delgados y manijas de gran presencia. Los marcos metálicos y los paneles de vidrio definen un conjunto de entrada moderno.'
            )::text
            WHEN 'tampa-bay-pedestrian-garden-iron-gates' THEN json_build_object(
              'en', 'Handcrafted pedestrian and garden gates with ornamental scrollwork, finials, and custom proportions for side yards, porches, and formal walkways.',
              'es', 'Portones peatonales y de jardín hechos a medida con volutas ornamentales, remates y proporciones personalizadas para laterales, porches y accesos formales.'
            )::text
            WHEN 'tampa-bay-driveway-fence-gate-systems' THEN json_build_object(
              'en', 'Iron gate and fence systems for driveways and side access, including arched pedestrian gates, double swing gates, and coordinated spear-top fence sections.',
              'es', 'Sistemas de portones y cercas de hierro para driveways y accesos laterales, incluyendo portones peatonales arqueados, portones dobles abatibles y tramos coordinados de cerca con remates en punta.'
            )::text
            WHEN 'tampa-bay-interior-ornamental-iron-double-doors' THEN json_build_object(
              'en', 'Interior double iron doors with open scrollwork, arched proportions, and glass panels connecting adjoining rooms while preserving the architectural character of the opening.',
              'es', 'Puertas dobles interiores de hierro con volutas abiertas, proporciones arqueadas y paneles de vidrio que conectan espacios sin perder el carácter arquitectónico de la abertura.'
            )::text
            WHEN 'tampa-bay-privacy-security-iron-entry-doors' THEN json_build_object(
              'en', 'Single iron entry doors combining decorative scrollwork, privacy glass, and a black metal frame for a defined front entrance.',
              'es', 'Puertas individuales de entrada en hierro que combinan volutas decorativas, vidrio de privacidad y marco metálico negro para una entrada frontal definida.'
            )::text
          END
          WHERE slug IN (
            'tampa-bay-classic-ornamental-double-entry-doors',
            'tampa-bay-single-ornamental-iron-entry-doors',
            'tampa-bay-arched-iron-entry-doors',
            'tampa-bay-modern-geometric-double-glass-doors',
            'tampa-bay-pedestrian-garden-iron-gates',
            'tampa-bay-driveway-fence-gate-systems',
            'tampa-bay-interior-ornamental-iron-double-doors',
            'tampa-bay-privacy-security-iron-entry-doors'
          )
          AND description LIKE 'EN:%';`,
  },
  {
    name: "add_seo_agent_tables",
    sql: `CREATE TABLE IF NOT EXISTS seo_agent_settings (
            id SERIAL PRIMARY KEY,
            autonomy_mode TEXT NOT NULL DEFAULT 'suggest',
            scan_frequency TEXT NOT NULL DEFAULT 'manual',
            target_services JSONB NOT NULL DEFAULT '[]'::jsonb,
            target_cities JSONB NOT NULL DEFAULT '[]'::jsonb,
            target_keywords JSONB NOT NULL DEFAULT '[]'::jsonb,
            competitors JSONB NOT NULL DEFAULT '[]'::jsonb,
            ai_rules TEXT,
            last_run_at TIMESTAMPTZ,
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          );
          CREATE TABLE IF NOT EXISTS seo_agent_runs (
            id SERIAL PRIMARY KEY,
            status TEXT NOT NULL DEFAULT 'running',
            source_status TEXT NOT NULL DEFAULT 'site-audit',
            summary TEXT,
            findings JSONB NOT NULL DEFAULT '{}'::jsonb,
            pages_scanned INTEGER NOT NULL DEFAULT 0,
            competitors_scanned INTEGER NOT NULL DEFAULT 0,
            recommendations_created INTEGER NOT NULL DEFAULT 0,
            started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            completed_at TIMESTAMPTZ
          );
          CREATE TABLE IF NOT EXISTS seo_recommendations (
            id SERIAL PRIMARY KEY,
            run_id INTEGER,
            status TEXT NOT NULL DEFAULT 'pending',
            risk_level TEXT NOT NULL DEFAULT 'low',
            kind TEXT NOT NULL,
            page_slug TEXT,
            field TEXT,
            title TEXT NOT NULL,
            rationale TEXT NOT NULL,
            current_value TEXT,
            proposed_value TEXT,
            evidence JSONB NOT NULL DEFAULT '{}'::jsonb,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            reviewed_at TIMESTAMPTZ,
            applied_at TIMESTAMPTZ
          );
          CREATE TABLE IF NOT EXISTS seo_change_log (
            id SERIAL PRIMARY KEY,
            recommendation_id INTEGER,
            page_slug TEXT NOT NULL,
            field TEXT NOT NULL,
            old_value TEXT,
            new_value TEXT,
            action TEXT NOT NULL DEFAULT 'applied',
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          );`,
  },
  {
    name: "add_sms_consent_and_delivery_tables",
    sql: `ALTER TABLE quotes
            ADD COLUMN IF NOT EXISTS sms_consent BOOLEAN NOT NULL DEFAULT FALSE,
            ADD COLUMN IF NOT EXISTS sms_consent_at TIMESTAMPTZ,
            ADD COLUMN IF NOT EXISTS sms_consent_source TEXT,
            ADD COLUMN IF NOT EXISTS sms_consent_version TEXT;
          ALTER TABLE orders
            ADD COLUMN IF NOT EXISTS sms_consent BOOLEAN NOT NULL DEFAULT FALSE,
            ADD COLUMN IF NOT EXISTS sms_consent_at TIMESTAMPTZ,
            ADD COLUMN IF NOT EXISTS sms_consent_source TEXT,
            ADD COLUMN IF NOT EXISTS sms_consent_version TEXT;
          CREATE TABLE IF NOT EXISTS sms_preferences (
            id SERIAL PRIMARY KEY,
            phone TEXT NOT NULL UNIQUE,
            consent_status TEXT NOT NULL DEFAULT 'unknown',
            consented_at TIMESTAMPTZ,
            consent_source TEXT,
            consent_version TEXT,
            opted_out_at TIMESTAMPTZ,
            opted_out_source TEXT,
            language TEXT NOT NULL DEFAULT 'en',
            last_inbound_at TIMESTAMPTZ,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          );
          CREATE TABLE IF NOT EXISTS sms_messages (
            id SERIAL PRIMARY KEY,
            dedupe_key TEXT UNIQUE,
            message_sid TEXT,
            to_phone TEXT NOT NULL,
            from_phone TEXT,
            category TEXT NOT NULL DEFAULT 'transactional',
            event_type TEXT,
            body TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'queued',
            error TEXT,
            attempt_count INTEGER NOT NULL DEFAULT 0,
            last_attempt_at TIMESTAMPTZ,
            sent_at TIMESTAMPTZ,
            delivered_at TIMESTAMPTZ,
            failed_at TIMESTAMPTZ,
            scheduled_for TIMESTAMPTZ,
            metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          );
          CREATE INDEX IF NOT EXISTS sms_messages_sid_idx ON sms_messages(message_sid);
          CREATE INDEX IF NOT EXISTS sms_messages_phone_created_idx ON sms_messages(to_phone, created_at);
          INSERT INTO system_settings (key, label, category, is_secret, value)
            VALUES
              ('sms_quiet_hours_enabled', 'Enable SMS quiet hours', 'twilio', FALSE, 'true'),
              ('sms_quiet_hours_start', 'SMS quiet hours start', 'twilio', FALSE, '21'),
              ('sms_quiet_hours_end', 'SMS quiet hours end', 'twilio', FALSE, '8'),
              ('sms_max_per_phone_per_day', 'SMS daily limit per phone', 'twilio', FALSE, '5'),
              ('sms_max_attempts', 'SMS maximum attempts', 'twilio', FALSE, '3')
            ON CONFLICT (key) DO NOTHING;`,
  },
  {
    name: "add_manual_review_sms_campaigns",
    sql: `ALTER TABLE review_requests
            ALTER COLUMN order_id DROP NOT NULL,
            ALTER COLUMN customer_email DROP NOT NULL,
            ADD COLUMN IF NOT EXISTS campaign_source TEXT NOT NULL DEFAULT 'order',
            ADD COLUMN IF NOT EXISTS reminder_count INTEGER NOT NULL DEFAULT 0,
            ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ;`,
  },
  {
    name: "add_admin_notifications_and_email_opens",
    sql: `
      ALTER TABLE marketing_campaign_recipients
        ADD COLUMN IF NOT EXISTS opened_at TIMESTAMPTZ,
        ADD COLUMN IF NOT EXISTS open_count INTEGER NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS last_opened_at TIMESTAMPTZ;
      CREATE TABLE IF NOT EXISTS admin_notifications (
        id SERIAL PRIMARY KEY,
        type TEXT NOT NULL,
        title TEXT NOT NULL,
        body TEXT NOT NULL,
        severity TEXT NOT NULL DEFAULT 'info',
        href TEXT,
        entity_type TEXT,
        entity_id INTEGER,
        metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
        dedupe_key TEXT,
        read_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE UNIQUE INDEX IF NOT EXISTS admin_notifications_dedupe_unique
        ON admin_notifications (dedupe_key);
      CREATE INDEX IF NOT EXISTS admin_notifications_created_at_idx
        ON admin_notifications (created_at DESC);
      CREATE INDEX IF NOT EXISTS admin_notifications_unread_idx
        ON admin_notifications (read_at, created_at DESC);
    `,
  },
  {
    name: "add_marketing_automation_runs",
    sql: `
      CREATE TABLE IF NOT EXISTS marketing_automation_runs (
        id SERIAL PRIMARY KEY,
        run_key TEXT NOT NULL UNIQUE,
        status TEXT NOT NULL DEFAULT 'running',
        campaign_id INTEGER,
        scheduled_for TIMESTAMPTZ NOT NULL,
        started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        completed_at TIMESTAMPTZ,
        selected_contact_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
        selected_count INTEGER NOT NULL DEFAULT 0,
        sent_count INTEGER NOT NULL DEFAULT 0,
        failed_count INTEGER NOT NULL DEFAULT 0,
        error TEXT
      );
      CREATE INDEX IF NOT EXISTS marketing_automation_runs_started_at_idx
        ON marketing_automation_runs (started_at DESC);
    `,
  },
  {
    name: "add_marketing_contact_research_group",
    sql: `ALTER TABLE marketing_contacts
            ADD COLUMN IF NOT EXISTS research_group TEXT NOT NULL DEFAULT 'other';`,
  },
  {
    name: "add_portfolio_gallery_images",
    sql: `ALTER TABLE portfolio_projects
            ADD COLUMN IF NOT EXISTS gallery_images JSONB;
          UPDATE portfolio_projects
            SET gallery_images = after_images
            WHERE gallery_images IS NULL
              AND jsonb_array_length(after_images) > 0;`,
  },
  {
    name: "finalize_portfolio_gallery_images",
    sql: `ALTER TABLE portfolio_projects
            ALTER COLUMN gallery_images SET DEFAULT '[]'::jsonb;
          UPDATE portfolio_projects
            SET gallery_images = '[]'::jsonb
            WHERE gallery_images IS NULL;
          ALTER TABLE portfolio_projects
            ALTER COLUMN gallery_images SET NOT NULL;`,
  },
  {
    name: "backfill_portfolio_gallery_images_once",
    sql: `CREATE TABLE IF NOT EXISTS startup_migration_markers (
            name TEXT PRIMARY KEY,
            applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          );
          WITH inserted AS (
            INSERT INTO startup_migration_markers (name)
              VALUES ('backfill_portfolio_gallery_images_once')
              ON CONFLICT (name) DO NOTHING
              RETURNING name
          )
          UPDATE portfolio_projects
            SET gallery_images = after_images
            WHERE gallery_images = '[]'::jsonb
              AND jsonb_array_length(COALESCE(after_images, '[]'::jsonb)) > 0
              AND EXISTS (SELECT 1 FROM inserted);`,
  },
  {
    name: "add_home_marketing_posts",
    sql: `CREATE TABLE IF NOT EXISTS home_marketing_posts (
            id SERIAL PRIMARY KEY,
            image_url TEXT NOT NULL,
            alt_text TEXT NOT NULL,
            language TEXT NOT NULL DEFAULT 'both',
            label_en TEXT,
            label_es TEXT,
            title_en TEXT,
            title_es TEXT,
            description_en TEXT,
            description_es TEXT,
            cta_en TEXT,
            cta_es TEXT,
            href TEXT,
            sort_order INTEGER NOT NULL DEFAULT 0,
            is_active BOOLEAN NOT NULL DEFAULT TRUE,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          );
          CREATE INDEX IF NOT EXISTS home_marketing_posts_public_order_idx
            ON home_marketing_posts (is_active, sort_order, id);`,
  },
  {
    name: "add_chat_conversations_and_messages",
    sql: `CREATE TABLE IF NOT EXISTS chat_conversations (
            id SERIAL PRIMARY KEY,
            public_id TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'open',
            language TEXT NOT NULL DEFAULT 'en',
            admin_unread BOOLEAN NOT NULL DEFAULT TRUE,
            quote_id INTEGER,
            customer_name TEXT,
            customer_email TEXT,
            customer_phone TEXT,
            city TEXT,
            last_message_preview TEXT,
            last_message_at TIMESTAMPTZ,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          );
          CREATE UNIQUE INDEX IF NOT EXISTS chat_conversations_public_id_unique
            ON chat_conversations(public_id);
          CREATE INDEX IF NOT EXISTS chat_conversations_unread_idx
            ON chat_conversations(admin_unread, last_message_at);
          CREATE INDEX IF NOT EXISTS chat_conversations_last_message_idx
            ON chat_conversations(last_message_at);
          CREATE TABLE IF NOT EXISTS chat_messages (
            id SERIAL PRIMARY KEY,
            conversation_id INTEGER NOT NULL,
            role TEXT NOT NULL,
            source TEXT NOT NULL DEFAULT 'visitor',
            content TEXT NOT NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          );
          CREATE INDEX IF NOT EXISTS chat_messages_conversation_idx
            ON chat_messages(conversation_id, created_at);`,
  },
  {
    name: "add_push_subscriptions",
    sql: `CREATE TABLE IF NOT EXISTS push_subscriptions (
            id SERIAL PRIMARY KEY,
            endpoint TEXT NOT NULL,
            p256dh TEXT NOT NULL,
            auth TEXT NOT NULL,
            audience TEXT NOT NULL,
            conversation_public_id TEXT,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          );
          CREATE UNIQUE INDEX IF NOT EXISTS push_subscriptions_endpoint_audience_unique
            ON push_subscriptions(endpoint, audience);
          CREATE INDEX IF NOT EXISTS push_subscriptions_audience_conversation_idx
            ON push_subscriptions(audience, conversation_public_id);`,
  },
  {
    name: "add_visitor_presence",
    sql: `CREATE TABLE IF NOT EXISTS visitor_presence (
             session_id TEXT PRIMARY KEY,
             current_path TEXT NOT NULL,
             location_area TEXT NOT NULL DEFAULT 'unknown',
             last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
             created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
           );
           CREATE INDEX IF NOT EXISTS visitor_presence_last_seen_at_idx
             ON visitor_presence(last_seen_at);
           CREATE INDEX IF NOT EXISTS visitor_presence_current_path_idx
             ON visitor_presence(current_path);
           CREATE INDEX IF NOT EXISTS visitor_presence_location_area_idx
             ON visitor_presence(location_area);`,
  },
  {
    name: "add_lead_radar",
    sql: `ALTER TABLE marketing_contacts
            ADD COLUMN IF NOT EXISTS radar_status TEXT NOT NULL DEFAULT 'pending',
            ADD COLUMN IF NOT EXISTS deliverability_status TEXT NOT NULL DEFAULT 'unknown',
            ADD COLUMN IF NOT EXISTS approved_at TIMESTAMPTZ,
            ADD COLUMN IF NOT EXISTS last_verified_at TIMESTAMPTZ,
            ADD COLUMN IF NOT EXISTS last_contacted_at TIMESTAMPTZ,
            ADD COLUMN IF NOT EXISTS bounced_at TIMESTAMPTZ;
          CREATE INDEX IF NOT EXISTS marketing_contacts_radar_status_idx
            ON marketing_contacts(radar_status);
          CREATE TABLE IF NOT EXISTS marketing_lead_radar_queue (
            id SERIAL PRIMARY KEY,
            queue_date TEXT NOT NULL,
            contact_id INTEGER NOT NULL UNIQUE,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          );
          CREATE INDEX IF NOT EXISTS marketing_lead_radar_queue_date_idx
            ON marketing_lead_radar_queue(queue_date, created_at);
          CREATE TABLE IF NOT EXISTS marketing_lead_radar_events (
            id SERIAL PRIMARY KEY,
            contact_id INTEGER NOT NULL,
            event_type TEXT NOT NULL,
            from_status TEXT,
            to_status TEXT,
            note TEXT,
            subject TEXT,
            provider_message_id TEXT,
            error TEXT,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          );
          CREATE INDEX IF NOT EXISTS marketing_lead_radar_events_contact_created_idx
            ON marketing_lead_radar_events(contact_id, created_at);
          CREATE INDEX IF NOT EXISTS marketing_lead_radar_events_created_idx
            ON marketing_lead_radar_events(created_at);`,
  },
  {
    name: "add_quote_review_tracking",
    sql: `ALTER TABLE quotes
            ADD COLUMN IF NOT EXISTS admin_notes TEXT,
            ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ,
            ADD COLUMN IF NOT EXISTS reviewed_by TEXT;`,
  },
  {
    name: "unify_quote_and_order_records",
    sql: `
      ALTER TABLE orders
        ADD COLUMN IF NOT EXISTS order_number TEXT,
        ADD COLUMN IF NOT EXISTS quote_id INTEGER;
      ALTER TABLE quotes
        ADD COLUMN IF NOT EXISTS order_id INTEGER;

      UPDATE orders
        SET order_number = CONCAT('ORD-', LPAD(id::text, 6, '0'))
        WHERE order_number IS NULL OR order_number = '';

      WITH created_orders AS (
        INSERT INTO orders (
          order_number,
          quote_id,
          customer_name,
          customer_email,
          customer_phone,
          address,
          city,
          zip,
          order_notes,
          total,
          subtotal,
          tax,
          balance_due,
          status,
          payment_status,
          order_type,
          items,
          shipping_status,
          created_at,
          updated_at
        )
        SELECT
          CONCAT('ORD-Q-', LPAD(q.id::text, 6, '0')),
          q.id,
          q.customer_name,
          q.customer_email,
          q.customer_phone,
          NULL,
          q.city,
          q.zip_code,
          q.notes,
          0,
          0,
          0,
          0,
          'quoted',
          'not_applicable',
          'project',
          jsonb_build_array(jsonb_build_object(
            'name', q.project_type,
            'quantity', 1,
            'unitPrice', 0
          )),
          'not_applicable',
          q.created_at,
          q.updated_at
        FROM quotes q
        WHERE q.order_id IS NULL
        RETURNING id, quote_id
      )
      UPDATE quotes q
        SET order_id = created_orders.id,
            updated_at = NOW()
        FROM created_orders
        WHERE q.id = created_orders.quote_id;

      CREATE UNIQUE INDEX IF NOT EXISTS orders_order_number_unique
        ON orders(order_number);
      CREATE UNIQUE INDEX IF NOT EXISTS orders_quote_id_unique
        ON orders(quote_id)
        WHERE quote_id IS NOT NULL;
      ALTER TABLE orders
        ALTER COLUMN order_number SET NOT NULL;
    `,
  },
  {
    name: "add_google_business_posts",
    sql: `
      CREATE TABLE IF NOT EXISTS google_business_posts (
        id SERIAL PRIMARY KEY,
        project_id INTEGER NOT NULL,
        location_name TEXT NOT NULL,
        remote_post_name TEXT,
        status TEXT NOT NULL DEFAULT 'pending',
        error TEXT,
        attempted_at TIMESTAMPTZ,
        published_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE UNIQUE INDEX IF NOT EXISTS google_business_posts_project_location_unique
        ON google_business_posts(project_id, location_name);
    `,
  },
];

export async function runStartupMigrations(): Promise<void> {
  const client = await pool.connect();
  try {
    for (const migration of MIGRATIONS) {
      try {
        await client.query(migration.sql);
        logger.debug({ migration: migration.name }, "Startup migration applied");
      } catch (err: unknown) {
        // Log but do not crash — the column may already exist in a form
        // that conflicts (e.g. a type mismatch). Let the server start and
        // surface the problem at query time with a clear error.
        logger.warn({ err, migration: migration.name }, "Startup migration warning");
      }
    }
  } finally {
    client.release();
  }
}
