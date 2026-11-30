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
import { constructionRadarMigration, radarAutomationMigration, radarOutreachMigration } from "./constructionRadarMigration";
import { wholesaleMigration } from "./wholesaleMigration";

const MIGRATIONS: { name: string; sql: string }[] = [
  {
    name: "create_admin_gate_designer_designs",
    sql: `CREATE TABLE IF NOT EXISTS gate_designer_designs (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      model_version INTEGER NOT NULL DEFAULT 1,
      model JSONB NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );`,
  },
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
    name: "seed_quote_workshop_origin_from_public_footer",
    sql: `INSERT INTO system_settings (key, value, label, category, is_secret)
          VALUES
            ('shipping_origin_name', 'Iron Transformation', 'Shipping origin name', 'shipping', false),
            ('shipping_origin_address', '4477 122nd Ave N', 'Shipping origin street', 'shipping', false),
            ('shipping_origin_city', 'Clearwater', 'Shipping origin city', 'shipping', false),
            ('shipping_origin_state', 'FL', 'Shipping origin state', 'shipping', false),
            ('shipping_origin_zip', '33762', 'Shipping origin ZIP', 'shipping', false)
          ON CONFLICT (key) DO UPDATE
            SET value = EXCLUDED.value,
                label = EXCLUDED.label,
                category = EXCLUDED.category,
                is_secret = EXCLUDED.is_secret
            WHERE system_settings.value IS NULL OR system_settings.value = '';`,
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
    name: "add_quote_appointments",
    sql: `CREATE TABLE IF NOT EXISTS quote_appointments (
            id SERIAL PRIMARY KEY,
            quote_id INTEGER NOT NULL UNIQUE,
            booking_token_hash TEXT NOT NULL UNIQUE,
            invite_scheduled_at TIMESTAMPTZ NOT NULL,
            invite_sent_at TIMESTAMPTZ,
            invite_message_id TEXT,
            status TEXT NOT NULL DEFAULT 'queued',
            timezone TEXT NOT NULL DEFAULT 'America/New_York',
            duration_minutes INTEGER NOT NULL DEFAULT 90,
            calendar_id TEXT NOT NULL DEFAULT 'primary',
            appointment_start TIMESTAMPTZ,
            appointment_end TIMESTAMPTZ,
            calendar_event_id TEXT,
            calendar_event_url TEXT,
            booked_at TIMESTAMPTZ,
            failure_reason TEXT,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          );
          CREATE INDEX IF NOT EXISTS quote_appointments_status_scheduled_idx
            ON quote_appointments(status, invite_scheduled_at);
          CREATE INDEX IF NOT EXISTS quote_appointments_booked_start_idx
            ON quote_appointments(status, appointment_start);`,
  },
  {
    name: "add_product_technical_specs",
    sql: `ALTER TABLE products
            ADD COLUMN IF NOT EXISTS technical_specs JSONB;`,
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
    name: "add_manual_review_campaigns",
    sql: `ALTER TABLE review_requests
            ALTER COLUMN order_id DROP NOT NULL,
            ALTER COLUMN customer_email DROP NOT NULL,
            ADD COLUMN IF NOT EXISTS campaign_source TEXT NOT NULL DEFAULT 'order',
            ADD COLUMN IF NOT EXISTS reminder_count INTEGER NOT NULL DEFAULT 0,
            ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ;`,
  },
  {
    name: "remove_legacy_phone_communications",
    sql: `
      DROP TABLE IF EXISTS sms_messages CASCADE;
      DROP TABLE IF EXISTS sms_preferences CASCADE;
      DROP TABLE IF EXISTS call_leads CASCADE;
      ALTER TABLE quotes
        DROP COLUMN IF EXISTS sms_consent,
        DROP COLUMN IF EXISTS sms_consent_at,
        DROP COLUMN IF EXISTS sms_consent_source,
        DROP COLUMN IF EXISTS sms_consent_version;
      ALTER TABLE orders
        DROP COLUMN IF EXISTS sms_consent,
        DROP COLUMN IF EXISTS sms_consent_at,
        DROP COLUMN IF EXISTS sms_consent_source,
        DROP COLUMN IF EXISTS sms_consent_version;
      DELETE FROM system_settings
        WHERE lower(key) LIKE '%twilio%'
           OR lower(key) LIKE '%sms%'
           OR lower(key) LIKE '%call_tracking%'
           OR lower(category) IN ('twilio', 'sms', 'call_tracking');
    `,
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
          AND q.status = 'accepted'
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
  {
    name: "create_ornament_technical_sheets",
    sql: `
      CREATE TABLE IF NOT EXISTS ornament_technical_sheets (
        id SERIAL PRIMARY KEY,
        name TEXT NOT NULL,
        piece_type TEXT NOT NULL DEFAULT 'Ornamento',
        units TEXT NOT NULL DEFAULT 'in',
        dimensions JSONB NOT NULL DEFAULT '{}'::jsonb,
        additional_measurements JSONB NOT NULL DEFAULT '[]'::jsonb,
        weight REAL,
        tolerances TEXT,
        technical_description TEXT,
        materials JSONB NOT NULL DEFAULT '[]'::jsonb,
        finishes JSONB NOT NULL DEFAULT '[]'::jsonb,
        processes JSONB NOT NULL DEFAULT '[]'::jsonb,
        hardware JSONB NOT NULL DEFAULT '[]'::jsonb,
        fabrication_notes TEXT,
        installation_notes TEXT,
        internal_notes TEXT,
        image_urls JSONB NOT NULL DEFAULT '[]'::jsonb,
        related_product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
        is_active BOOLEAN NOT NULL DEFAULT TRUE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      INSERT INTO ornament_technical_sheets (
        name, piece_type, units, dimensions, additional_measurements, weight,
        tolerances, technical_description, materials, finishes, processes,
        hardware, fabrication_notes, installation_notes, internal_notes,
        image_urls, related_product_id, is_active
      )
      SELECT
        p.name || ' — Ficha técnica',
        COALESCE(NULLIF(p.technical_specs->>'pieceType', ''), 'Ornamento'),
        COALESCE(NULLIF(p.technical_specs->>'units', ''), 'in'),
        COALESCE(p.technical_specs->'dimensions', '{}'::jsonb),
        COALESCE(p.technical_specs->'additionalMeasurements', '[]'::jsonb),
        NULLIF(p.technical_specs->>'weight', '')::real,
        p.technical_specs->>'tolerances',
        p.technical_specs->>'technicalDescription',
        COALESCE(p.technical_specs->'materials', '[]'::jsonb),
        COALESCE(p.technical_specs->'finishes', '[]'::jsonb),
        COALESCE(p.technical_specs->'processes', '[]'::jsonb),
        COALESCE(p.technical_specs->'hardware', '[]'::jsonb),
        p.technical_specs->>'fabricationNotes',
        p.technical_specs->>'installationNotes',
        p.technical_specs->>'internalNotes',
        COALESCE(to_jsonb(p.image_urls), '[]'::jsonb),
        p.id,
        p.is_active
      FROM products p
      WHERE p.technical_specs IS NOT NULL
        AND p.technical_specs <> '{}'::jsonb
        AND NOT EXISTS (
          SELECT 1 FROM ornament_technical_sheets s
          WHERE s.related_product_id = p.id
        );
    `,
  },
  {
    name: "add_internal_code_to_ornament_technical_sheets",
    sql: `
      ALTER TABLE ornament_technical_sheets ADD COLUMN IF NOT EXISTS internal_code TEXT;
      UPDATE ornament_technical_sheets SET internal_code = 'ORN-' || LPAD(id::text, 6, '0') WHERE internal_code IS NULL;
      ALTER TABLE ornament_technical_sheets ALTER COLUMN internal_code SET NOT NULL;
      CREATE UNIQUE INDEX IF NOT EXISTS ornament_technical_sheets_internal_code_unique ON ornament_technical_sheets (internal_code);
    `,
  },
  {
    name: "add_outline_svg_path_to_ornament_technical_sheets",
    sql: `
      ALTER TABLE ornament_technical_sheets
      ADD COLUMN IF NOT EXISTS outline_svg_path TEXT;
    `,
  },
  {
    name: "create_ornament_technical_sheet_code_sequence",
    sql: `
      CREATE SEQUENCE IF NOT EXISTS ornament_technical_sheet_code_seq START WITH 1;
      DO $$
      DECLARE
        highest_saved_code BIGINT;
        current_sequence_value BIGINT;
      BEGIN
        SELECT COALESCE(
          MAX((regexp_match(internal_code, '^ORN-([0-9]{6})$'))[1]::BIGINT),
          0
        )
        INTO highest_saved_code
        FROM ornament_technical_sheets
        WHERE internal_code ~ '^ORN-[0-9]{6}$';

        SELECT last_value
        INTO current_sequence_value
        FROM ornament_technical_sheet_code_seq;

        IF highest_saved_code >= current_sequence_value THEN
          PERFORM setval(
            'ornament_technical_sheet_code_seq',
            highest_saved_code,
            true
          );
        END IF;
      END $$;
    `,
  },
  {
    name: "create_client_uploads_tables",
    sql: `
      CREATE TABLE IF NOT EXISTS client_upload_links (
        id SERIAL PRIMARY KEY,
        token TEXT NOT NULL UNIQUE,
        label TEXT NOT NULL,
        notes TEXT,
        expires_at TIMESTAMPTZ NOT NULL,
        is_revoked BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS client_upload_links_created_at_idx ON client_upload_links (created_at);

      CREATE TABLE IF NOT EXISTS client_uploaded_files (
        id SERIAL PRIMARY KEY,
        link_id INTEGER NOT NULL REFERENCES client_upload_links(id) ON DELETE CASCADE,
        original_filename TEXT NOT NULL,
        content_type TEXT NOT NULL,
        size INTEGER NOT NULL,
        object_path TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'confirmed',
        confirmation_token_hash TEXT,
        confirmed_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS client_uploaded_files_link_id_idx ON client_uploaded_files (link_id);
      CREATE UNIQUE INDEX IF NOT EXISTS client_uploaded_files_object_path_idx ON client_uploaded_files (object_path);
      ALTER TABLE client_uploaded_files
        ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'confirmed',
        ADD COLUMN IF NOT EXISTS confirmation_token_hash TEXT,
        ADD COLUMN IF NOT EXISTS confirmed_at TIMESTAMPTZ;
    `,
  },
  {
    name: "create_welder_applications_table",
    sql: `
      CREATE TABLE IF NOT EXISTS welder_applications (
        id SERIAL PRIMARY KEY,
        name TEXT NOT NULL,
        email TEXT NOT NULL,
        phone TEXT NOT NULL,
        city TEXT NOT NULL,
        years_experience INTEGER NOT NULL,
        mig_experience BOOLEAN NOT NULL DEFAULT FALSE,
        electrostatic_experience BOOLEAN NOT NULL DEFAULT FALSE,
        gates_and_railings_experience BOOLEAN NOT NULL DEFAULT FALSE,
        availability TEXT NOT NULL,
        message TEXT,
        status TEXT NOT NULL DEFAULT 'new',
        admin_notes TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS welder_applications_status_idx ON welder_applications (status);
      CREATE INDEX IF NOT EXISTS welder_applications_created_at_idx ON welder_applications (created_at);
    `,
  },
  {
    name: "add_manual_project_dossiers",
    sql: `
      CREATE SEQUENCE IF NOT EXISTS project_dossier_number_seq START WITH 1;
      ALTER TABLE project_dossiers
        ALTER COLUMN quote_id DROP NOT NULL,
        ADD COLUMN IF NOT EXISTS customer_id INTEGER REFERENCES customers(id) ON DELETE SET NULL,
        ADD COLUMN IF NOT EXISTS source TEXT NOT NULL DEFAULT 'quote',
        ADD COLUMN IF NOT EXISTS customer_name TEXT,
        ADD COLUMN IF NOT EXISTS customer_email TEXT,
        ADD COLUMN IF NOT EXISTS customer_phone TEXT,
        ADD COLUMN IF NOT EXISTS city TEXT,
        ADD COLUMN IF NOT EXISTS project_title TEXT,
        ADD COLUMN IF NOT EXISTS project_description TEXT;
      UPDATE project_dossiers
        SET source = 'quote'
        WHERE source IS NULL OR source = '';
      CREATE INDEX IF NOT EXISTS project_dossiers_customer_id_idx
        ON project_dossiers(customer_id);
      SELECT setval(
        'project_dossier_number_seq',
        GREATEST(
          1,
          COALESCE((
            SELECT MAX((regexp_match(project_number, '^PRJ-([0-9]+)$'))[1]::BIGINT)
            FROM project_dossiers
            WHERE project_number ~ '^PRJ-[0-9]+$'
          ), 0),
          COALESCE((SELECT MAX(id)::BIGINT FROM quotes), 0)
        ),
        true
      );
    `,
  },
  {
    name: "add_project_dossier_action_type",
    sql: `ALTER TABLE project_dossiers
            ADD COLUMN IF NOT EXISTS action_type TEXT NOT NULL DEFAULT 'call';`,
  },
  {
    name: "add_project_dossier_production_fields",
    sql: `
      ALTER TABLE project_dossiers
        ADD COLUMN IF NOT EXISTS received_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        ADD COLUMN IF NOT EXISTS work_order TEXT,
        ADD COLUMN IF NOT EXISTS final_date TIMESTAMPTZ,
        ADD COLUMN IF NOT EXISTS plan_number TEXT,
        ADD COLUMN IF NOT EXISTS welder TEXT,
        ADD COLUMN IF NOT EXISTS price REAL,
        ADD COLUMN IF NOT EXISTS quantity REAL,
        ADD COLUMN IF NOT EXISTS total REAL,
        ADD COLUMN IF NOT EXISTS measurement_status TEXT NOT NULL DEFAULT 'pending',
        ADD COLUMN IF NOT EXISTS priority TEXT NOT NULL DEFAULT 'normal',
        ADD COLUMN IF NOT EXISTS production_owner TEXT,
        ADD COLUMN IF NOT EXISTS material TEXT,
        ADD COLUMN IF NOT EXISTS finish TEXT,
        ADD COLUMN IF NOT EXISTS planned_install_date TIMESTAMPTZ,
        ADD COLUMN IF NOT EXISTS completion_percent INTEGER NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS blocker TEXT,
        ADD COLUMN IF NOT EXISTS production_notes TEXT;
      UPDATE project_dossiers
      SET received_date = COALESCE(received_date, created_at),
          project_title = COALESCE(project_title, 'Project dossier'),
          completion_percent = GREATEST(0, LEAST(100, COALESCE(completion_percent, 0))),
          measurement_status = COALESCE(NULLIF(measurement_status, ''), 'pending'),
          priority = COALESCE(NULLIF(priority, ''), 'normal')
      WHERE received_date IS NULL
         OR completion_percent IS NULL
         OR measurement_status IS NULL
         OR priority IS NULL;
    `,
  },
  {
    name: "add_project_dossier_google_sheet_sync",
    sql: `
      CREATE TABLE IF NOT EXISTS project_dossier_production_lines (
        id SERIAL PRIMARY KEY,
        project_dossier_id INTEGER NOT NULL REFERENCES project_dossiers(id) ON DELETE CASCADE,
        spreadsheet_id TEXT NOT NULL,
        sheet_name TEXT NOT NULL,
        source_row_number INTEGER NOT NULL,
        source_key TEXT NOT NULL,
        source_hash TEXT NOT NULL,
        nom TEXT,
        started_date TIMESTAMPTZ,
        work_order TEXT,
        final_date TIMESTAMPTZ,
        customer_name TEXT,
        plan_number TEXT,
        item_name TEXT,
        welder TEXT,
        price REAL,
        quantity REAL,
        total REAL,
        process TEXT,
        extra_data JSONB NOT NULL DEFAULT '{}'::jsonb,
        last_synced_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS project_dossier_production_lines_dossier_idx
        ON project_dossier_production_lines(project_dossier_id);
      CREATE INDEX IF NOT EXISTS project_dossier_production_lines_source_hash_idx
        ON project_dossier_production_lines(source_hash);
      CREATE UNIQUE INDEX IF NOT EXISTS project_dossier_production_lines_source_key_unique
        ON project_dossier_production_lines(source_key);

      CREATE TABLE IF NOT EXISTS project_dossier_sheet_links (
        id SERIAL PRIMARY KEY,
        project_dossier_id INTEGER NOT NULL REFERENCES project_dossiers(id) ON DELETE CASCADE,
        spreadsheet_id TEXT NOT NULL,
        sheet_name TEXT NOT NULL,
        external_key TEXT NOT NULL,
        last_remote_hash TEXT,
        last_synced_at TIMESTAMPTZ,
        last_error TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS project_dossier_sheet_links_dossier_idx
        ON project_dossier_sheet_links(project_dossier_id);
      CREATE UNIQUE INDEX IF NOT EXISTS project_dossier_sheet_links_external_key_unique
        ON project_dossier_sheet_links(spreadsheet_id, sheet_name, external_key);

      CREATE TABLE IF NOT EXISTS google_sheet_sync_settings (
        id SERIAL PRIMARY KEY,
        spreadsheet_id TEXT NOT NULL,
        spreadsheet_url TEXT NOT NULL,
        sheet_name TEXT NOT NULL,
        enabled BOOLEAN NOT NULL DEFAULT TRUE,
        poll_interval_seconds INTEGER NOT NULL DEFAULT 300,
        last_preview_at TIMESTAMPTZ,
        last_sync_at TIMESTAMPTZ,
        last_sync_status TEXT,
        last_sync_summary JSONB,
        last_error TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE UNIQUE INDEX IF NOT EXISTS google_sheet_sync_settings_spreadsheet_unique
        ON google_sheet_sync_settings(spreadsheet_id, sheet_name);
    `,
  },
  {
    name: "add_door_catalog",
    sql: `
      CREATE TABLE IF NOT EXISTS door_models (
        id SERIAL PRIMARY KEY,
        name TEXT NOT NULL,
        slug TEXT NOT NULL,
        door_type TEXT NOT NULL DEFAULT 'double',
        description_en TEXT,
        description_es TEXT,
        image_urls JSONB NOT NULL DEFAULT '[]'::jsonb,
        base_price REAL,
        is_active BOOLEAN NOT NULL DEFAULT TRUE,
        is_featured BOOLEAN NOT NULL DEFAULT FALSE,
        sort_order INTEGER NOT NULL DEFAULT 0,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE UNIQUE INDEX IF NOT EXISTS door_models_slug_unique ON door_models(slug);
      CREATE TABLE IF NOT EXISTS door_options (
        id SERIAL PRIMARY KEY,
        option_type TEXT NOT NULL DEFAULT 'glass',
        name TEXT NOT NULL,
        slug TEXT NOT NULL,
        description_en TEXT,
        description_es TEXT,
        thickness TEXT,
        price_adjustment REAL,
        image_url TEXT,
        is_active BOOLEAN NOT NULL DEFAULT TRUE,
        sort_order INTEGER NOT NULL DEFAULT 0,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE UNIQUE INDEX IF NOT EXISTS door_options_slug_unique ON door_options(slug);
      INSERT INTO door_models
        (name, slug, door_type, description_en, description_es, image_urls, base_price, is_active, is_featured, sort_order)
      VALUES
        ('Classic Ornamental Double', 'classic-ornamental-double', 'double',
         'A double steel entry door with scrollwork, a strong frame, and a composed architectural presence.',
         'Puerta doble de entrada en acero con volutas, marco reforzado y una presencia arquitectónica definida.',
         '["/images/door-catalog/door-01.jpg", "/images/door-catalog/door-01-details.png"]'::jsonb,
         NULL, TRUE, TRUE, 1),
        ('Ornamental Double Entry', 'ornamental-double-entry', 'double',
         'A traditional double entry composition with ornamental iron details and a matching closed-door view.',
         'Composición tradicional doble con detalles ornamentales de hierro y una vista cerrada a juego.',
         '["/images/door-catalog/door-02.jpg", "/images/door-catalog/door-02-closed.jpeg", "/images/door-catalog/door-02-details.png"]'::jsonb,
         NULL, TRUE, TRUE, 2),
        ('Arched Scrollwork Entry', 'arched-scrollwork-entry', 'double',
         'An arched steel entry door with hand-finished scrollwork and a configurable glass package.',
         'Puerta de entrada arqueada en acero con volutas terminadas a mano y paquete de vidrio configurable.',
         '["/images/door-catalog/door-03.jpg", "/images/door-catalog/door-03-glass-options.png", "/images/door-catalog/door-03-details.png"]'::jsonb,
         NULL, TRUE, TRUE, 3),
        ('Modern Steel Single', 'modern-steel-single', 'single',
         'A clean single steel door with a quiet frame, large glass openings, and a straightforward handle set.',
         'Puerta individual de acero de líneas limpias, marco sobrio, grandes paños de vidrio y herraje funcional.',
         '["/images/door-catalog/door-04.jpg"]'::jsonb,
         NULL, TRUE, TRUE, 4)
      ON CONFLICT (slug) DO NOTHING;

      INSERT INTO door_options
        (option_type, name, slug, description_en, description_es, thickness, price_adjustment, is_active, sort_order)
      VALUES
        ('glass', 'Clear — 5/16"', 'clear-5-16', 'Transparent glazing for maximum natural light.', 'Vidrio transparente para máxima entrada de luz natural.', '5/16"', 0, TRUE, 1),
        ('glass', 'Clear — 7/16"', 'clear-7-16', 'A thicker clear glazing option for a more substantial specification.', 'Una opción clara de mayor espesor para una especificación más robusta.', '7/16"', 0, TRUE, 2),
        ('glass', 'Clear — 9/16"', 'clear-9-16', 'The thickest clear glazing option in this starting catalog.', 'La opción de vidrio claro de mayor espesor de este catálogo inicial.', '9/16"', 0, TRUE, 3),
        ('glass', 'Frosted — 5/16"', 'frosted-5-16', 'Softened light and more privacy while keeping the ironwork visible.', 'Luz tamizada y más privacidad sin ocultar la herrería.', '5/16"', 0, TRUE, 4),
        ('glass', 'Frosted — 7/16"', 'frosted-7-16', 'A thicker frosted glazing option for privacy-focused entrances.', 'Una opción esmerilada de mayor espesor para entradas con más privacidad.', '7/16"', 0, TRUE, 5),
        ('glass', 'Frosted — 9/16"', 'frosted-9-16', 'The thickest frosted glazing option in this starting catalog.', 'La opción esmerilada de mayor espesor de este catálogo inicial.', '9/16"', 0, TRUE, 6),
        ('glass', 'Mirrow — 5/16"', 'mirrow-5-16', 'Reflective glass that changes the balance of light and privacy at the entrance.', 'Vidrio reflectivo que cambia el balance de luz y privacidad en la entrada.', '5/16"', 0, TRUE, 7),
        ('glass', 'Mirrow — 7/16"', 'mirrow-7-16', 'A thicker reflective glazing option for a more substantial specification.', 'Una opción reflectiva de mayor espesor para una especificación más robusta.', '7/16"', 0, TRUE, 8),
        ('glass', 'Mirrow — 9/16"', 'mirrow-9-16', 'The thickest reflective glazing option in this starting catalog.', 'La opción reflectiva de mayor espesor de este catálogo inicial.', '9/16"', 0, TRUE, 9)
      ON CONFLICT (slug) DO NOTHING;
    `,
  },
  {
    name: "add_admin_user_roles",
    sql: `ALTER TABLE admin_users
            ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'admin';`,
  },
  {
    name: "add_gate_catalog",
    sql: `CREATE TABLE IF NOT EXISTS gate_catalog (
            id SERIAL PRIMARY KEY,
            code TEXT NOT NULL,
            name TEXT NOT NULL,
            slug TEXT NOT NULL,
            description_en TEXT,
            description_es TEXT,
            material TEXT,
            image_url TEXT NOT NULL,
            detail_image_urls JSONB NOT NULL DEFAULT '[]'::jsonb,
            is_active BOOLEAN NOT NULL DEFAULT TRUE,
            is_featured BOOLEAN NOT NULL DEFAULT FALSE,
            sort_order INTEGER NOT NULL DEFAULT 0,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          );
          CREATE UNIQUE INDEX IF NOT EXISTS gate_catalog_code_unique ON gate_catalog (code);
          CREATE UNIQUE INDEX IF NOT EXISTS gate_catalog_slug_unique ON gate_catalog (slug);
          ALTER TABLE quotes
            ADD COLUMN IF NOT EXISTS gate_catalog_code TEXT,
            ADD COLUMN IF NOT EXISTS gate_catalog_name TEXT;
          INSERT INTO gate_catalog
            (code, name, slug, description_en, description_es, material, image_url, detail_image_urls, is_active, is_featured, sort_order)
          VALUES
            ('Gate 0012001', 'Driveway Gate · Spear & Rings', 'gate-0012001',
             'A refined double driveway gate with spear tops, circular rings, and a clean aluminum rhythm.',
             'Portón doble para driveway con remates en punta, círculos de aluminio y un ritmo limpio.',
             'Aluminum', '/images/gate-catalog/gate-0012001.png',
             '["/images/gate-catalog/gate-0012001-detail-1.png", "/images/gate-catalog/gate-0012001-detail-2.png"]'::jsonb, TRUE, TRUE, 1),
            ('Gate 0012002', 'Classic Scroll Driveway Gate', 'gate-0012002',
             'A classic double gate with hand-shaped scrollwork and a balanced ornamental frame.',
             'Portón doble clásico con volutas ornamentales y un marco equilibrado.',
             'Aluminum', '/images/gate-catalog/gate-0012002.png',
             '["/images/gate-catalog/gate-0012002-detail-1.png", "/images/gate-catalog/gate-0012002-detail-2.png"]'::jsonb, TRUE, TRUE, 2),
            ('Gate 0012003', 'Arched Scroll & Panel Gate', 'gate-0012003',
             'An arched ornamental gate with scroll accents, vertical rhythm, and a solid lower panel.',
             'Portón ornamental arqueado con volutas, ritmo vertical y panel inferior sólido.',
             'Aluminum', '/images/gate-catalog/gate-0012003.png',
             '["/images/gate-catalog/gate-0012003-detail-1.png"]'::jsonb, TRUE, TRUE, 3),
            ('Gate 0012004', 'Hand-Forged Estate Gate', 'gate-0012004',
             'A hand-forged double driveway gate with scroll crest, twisted details, and decorative bands.',
             'Portón doble forjado a mano con cresta de volutas, detalles torcidos y bandas decorativas.',
             'Steel', '/images/gate-catalog/gate-0012004.png',
             '["/images/gate-catalog/gate-0012004-detail-1.png", "/images/gate-catalog/gate-0012004-detail-2.png"]'::jsonb, TRUE, TRUE, 4),
            ('Gate 0012005', 'Ornamental Rosette Gate', 'gate-0012005',
             'A formal gate with rosette center detail, scroll panels, and a circular rolled border.',
             'Portón formal con roseta central, paneles de volutas y borde circular.',
             'Steel', '/images/gate-catalog/gate-0012005.png',
             '[]'::jsonb, TRUE, FALSE, 5),
            ('Gate 0012006', 'Measured Hand-Forged Gate', 'gate-0012006',
             'A measured ornamental design showing custom sizing, scrollwork, rosette details, and automation readiness.',
             'Diseño ornamental con medidas personalizadas, volutas, roseta y preparación para automatización.',
             'Steel', '/images/gate-catalog/gate-0012006.png',
             '[]'::jsonb, TRUE, FALSE, 6),
            ('Gate 0012007', 'Decorative Estate Entry Gate', 'gate-0012007',
             'A decorative estate gate with a sculptural crest, twisted pickets, and a strong ceremonial presence.',
             'Portón decorativo de entrada con cresta escultórica, barrotes torcidos y presencia señorial.',
             'Steel', '/images/gate-catalog/gate-0012007.png',
             '["/images/gate-catalog/gate-0012007-detail-1.png"]'::jsonb, TRUE, FALSE, 7),
            ('Gate 0012008', 'Classic Scrollwork Driveway Gate', 'gate-0012008',
             'A balanced driveway gate with curved scrollwork, strong rails, and an elegant residential profile.',
             'Portón para driveway con volutas curvas, travesaños fuertes y un perfil residencial elegante.',
             'Steel', '/images/gate-catalog/gate-0012008.png',
             '["/images/gate-catalog/gate-0012008-detail-1.png"]'::jsonb, TRUE, FALSE, 8)
          ON CONFLICT (code) DO NOTHING;`,
  },
  {
    name: "repair_gate_catalog_from_numbered_assets",
    sql: `ALTER TABLE gate_catalog
            ADD COLUMN IF NOT EXISTS details_en TEXT,
            ADD COLUMN IF NOT EXISTS details_es TEXT;
          UPDATE gate_catalog SET
            slug = 'porton-1',
            name = 'Portón 1 · Remates y círculos',
            description_en = 'A custom double driveway gate with spear finials, circular rings, and a measured vertical rhythm.',
            description_es = 'Portón doble para entrada con remates en punta, círculos ornamentales y un ritmo vertical proporcionado.',
            details_en = 'The images show the spear finials, repeated circular rings, vertical pickets, and the hand-finished ornamental composition.',
            details_es = 'Las imágenes muestran los remates en punta, los círculos repetidos, los barrotes verticales y la composición ornamental terminada a mano.',
            material = 'Steel / ironwork',
            image_url = '/images/gate-catalog/real/porton-1-main.png',
            detail_image_urls = '["/images/gate-catalog/real/porton-1-detail-1.png", "/images/gate-catalog/real/porton-1-detail-2.png", "/images/gate-catalog/real/porton-1-white-variant.jpg"]'::jsonb
          WHERE code = 'Gate 0012001' AND image_url = '/images/gate-catalog/gate-0012001.png';
          UPDATE gate_catalog SET
            slug = 'porton-2',
            name = 'Portón 2 · Volutas clásicas',
            description_en = 'A classic double gate with a curved crest, scrollwork panels, and a strong ornamental frame.',
            description_es = 'Portón doble clásico con cresta curva, paneles de volutas y un marco ornamental de presencia fuerte.',
            details_en = 'The detail views show the curved crest, scrollwork in each panel, vertical bars, and the same design presented on a white background.',
            details_es = 'Las vistas de detalle muestran la cresta curva, las volutas de cada panel, los barrotes verticales y el mismo diseño sobre fondo blanco.',
            material = 'Steel / ironwork',
            image_url = '/images/gate-catalog/real/porton-2-main.png',
            detail_image_urls = '["/images/gate-catalog/real/porton-2-white-variant.png", "/images/gate-catalog/real/porton-2-detail-1.png"]'::jsonb
          WHERE code = 'Gate 0012002' AND image_url = '/images/gate-catalog/gate-0012002.png';
          UPDATE gate_catalog SET
            slug = 'porton-3',
            name = 'Portón 3 · Arco ornamental',
            description_en = 'An arched gate with scroll accents, vertical pickets, and a solid lower panel.',
            description_es = 'Portón arqueado con acentos de volutas, barrotes verticales y un panel inferior sólido.',
            details_en = 'The gallery shows the arched upper line, scroll details, the lower privacy panel, and a white-background presentation of the same numbered design.',
            details_es = 'La galería muestra la línea superior arqueada, los detalles de volutas, el panel inferior para privacidad y una presentación sobre fondo blanco del mismo diseño numerado.',
            material = 'Steel / ironwork',
            image_url = '/images/gate-catalog/real/porton-3-main.png',
            detail_image_urls = '["/images/gate-catalog/real/porton-3-detail-1.png", "/images/gate-catalog/real/porton-3-white-variant.jpg"]'::jsonb
          WHERE code = 'Gate 0012003' AND image_url = '/images/gate-catalog/gate-0012003.png';
          UPDATE gate_catalog SET
            slug = 'porton-4',
            name = 'Portón 4 · Forja señorial',
            description_en = 'A formal double gate with a scroll crest, twisted details, strong rails, and decorative bands.',
            description_es = 'Portón doble señorial con cresta de volutas, detalles torcidos, travesaños fuertes y bandas decorativas.',
            details_en = 'The images make the crest, twisted pickets, scroll panels, horizontal rails, and the white-background design view easy to inspect.',
            details_es = 'Las imágenes permiten revisar la cresta, los barrotes torcidos, los paneles de volutas, los travesaños horizontales y la vista del diseño sobre fondo blanco.',
            material = 'Steel / ironwork',
            image_url = '/images/gate-catalog/real/porton-4-main.png',
            detail_image_urls = '["/images/gate-catalog/real/porton-4-detail-1.png", "/images/gate-catalog/real/porton-4-white-variant.png"]'::jsonb
          WHERE code = 'Gate 0012004' AND image_url = '/images/gate-catalog/gate-0012004.png';
          UPDATE gate_catalog SET
            slug = 'porton-5',
            name = 'Portón 5 · Roseta central',
            description_en = 'A formal ornamental gate centered on a rosette, curved scroll panels, and a rolled circular border.',
            description_es = 'Portón ornamental formal centrado en una roseta, paneles curvos de volutas y un borde circular enrollado.',
            details_en = 'The primary view highlights the rosette, scrollwork, curved border, and the balance of the ornamental frame. Final dimensions and finish are confirmed for the property.',
            details_es = 'La vista principal destaca la roseta, las volutas, el borde curvo y el equilibrio del marco ornamental. Las medidas y el acabado final se confirman para la propiedad.',
            material = 'Steel / ironwork',
            image_url = '/images/gate-catalog/real/porton-5-main.png',
            detail_image_urls = '[]'::jsonb
          WHERE code = 'Gate 0012005' AND image_url = '/images/gate-catalog/gate-0012005.png';
          UPDATE gate_catalog SET
            slug = 'porton-6',
            name = 'Portón 6 · Forja medida',
            description_en = 'A measured ornamental gate with scrollwork, rosette details, and a strong hand-forged profile.',
            description_es = 'Portón ornamental de medidas personalizadas con volutas, detalles de roseta y un perfil de forja marcado.',
            details_en = 'The primary view is the design reference for its scrollwork, rosette, vertical bars, and overall proportions. Site measurements determine the final build.',
            details_es = 'La vista principal funciona como referencia de sus volutas, roseta, barrotes verticales y proporciones. Las medidas del sitio determinan la fabricación final.',
            material = 'Steel / ironwork',
            image_url = '/images/gate-catalog/real/porton-6-main.png',
            detail_image_urls = '[]'::jsonb
          WHERE code = 'Gate 0012006' AND image_url = '/images/gate-catalog/gate-0012006.png';
          UPDATE gate_catalog SET
            slug = 'porton-7',
            name = 'Portón 7 · Entrada decorativa',
            description_en = 'A decorative estate gate with a sculptural crest, twisted pickets, and a ceremonial presence.',
            description_es = 'Portón decorativo señorial con cresta escultórica, barrotes torcidos y una presencia de entrada ceremonial.',
            details_en = 'The gallery shows the sculptural crest, twisted pickets, ornamental center, and the strong lower rail that anchors the composition.',
            details_es = 'La galería muestra la cresta escultórica, los barrotes torcidos, el centro ornamental y el travesaño inferior que sostiene la composición.',
            material = 'Steel / ironwork',
            image_url = '/images/gate-catalog/real/porton-7-main.png',
            detail_image_urls = '["/images/gate-catalog/real/porton-7-detail-1.png"]'::jsonb
          WHERE code = 'Gate 0012007' AND image_url = '/images/gate-catalog/gate-0012007.png';
          UPDATE gate_catalog SET
            slug = 'porton-8',
            name = 'Portón 8 · Voluta residencial',
            description_en = 'A balanced residential driveway gate with curved scrollwork, strong rails, and a classic profile.',
            description_es = 'Portón residencial para entrada con volutas curvas, travesaños fuertes y un perfil clásico equilibrado.',
            details_en = 'The design view shows the curved scrollwork, repeated vertical pickets, horizontal rails, and the proportions that define the gate.',
            details_es = 'La vista del diseño muestra las volutas curvas, los barrotes verticales repetidos, los travesaños horizontales y las proporciones del portón.',
            material = 'Steel / ironwork',
            image_url = '/images/gate-catalog/real/porton-8-main.png',
            detail_image_urls = '["/images/gate-catalog/real/porton-8-detail-1.png"]'::jsonb
          WHERE code = 'Gate 0012008' AND image_url = '/images/gate-catalog/gate-0012008.png';`,
  },
  {
    name: "name_gate_catalog_designs_for_seo",
    sql: `ALTER TABLE gate_catalog
            ADD COLUMN IF NOT EXISTS name_en TEXT,
            ADD COLUMN IF NOT EXISTS name_es TEXT;
          UPDATE gate_catalog SET
            name = 'Spear & Ring Arched Driveway Gate',
            name_en = 'Spear & Ring Arched Driveway Gate',
            name_es = 'Portón de Entrada con Arco, Lanzas y Aros',
            slug = 'spear-ring-arched-driveway-gate'
          WHERE slug = 'porton-1';
          UPDATE gate_catalog SET
            name = 'Classic Scrollwork Estate Gate',
            name_en = 'Classic Scrollwork Estate Gate',
            name_es = 'Portón Señorial de Volutas Clásicas',
            slug = 'classic-scrollwork-estate-gate'
          WHERE slug = 'porton-2';
          UPDATE gate_catalog SET
            name = 'Arched Scroll Panel Gate',
            name_en = 'Arched Scroll Panel Gate',
            name_es = 'Portón Arqueado de Volutas y Panel',
            slug = 'arched-scroll-panel-gate'
          WHERE slug = 'porton-3';
          UPDATE gate_catalog SET
            name = 'Forged Crest Estate Gate',
            name_en = 'Forged Crest Estate Gate',
            name_es = 'Portón Señorial de Forja con Cresta',
            slug = 'forged-crest-estate-gate'
          WHERE slug = 'porton-4';
          UPDATE gate_catalog SET
            name = 'Circular Rosette Scrollwork Gate',
            name_en = 'Circular Rosette Scrollwork Gate',
            name_es = 'Portón de Volutas con Roseta Circular',
            slug = 'circular-rosette-scrollwork-gate'
          WHERE slug = 'porton-5';
          UPDATE gate_catalog SET
            name = 'Hand-Forged Scrollwork Gate',
            name_en = 'Hand-Forged Scrollwork Gate',
            name_es = 'Portón de Volutas de Hierro Forjado',
            slug = 'hand-forged-scrollwork-gate'
          WHERE slug = 'porton-6';
          UPDATE gate_catalog SET
            name = 'Twisted Picket Estate Gate',
            name_en = 'Twisted Picket Estate Gate',
            name_es = 'Portón Señorial de Barrotes Torcidos',
            slug = 'twisted-picket-estate-gate'
          WHERE slug = 'porton-7';
          UPDATE gate_catalog SET
            name = 'Classic Residential Scrollwork Gate',
            name_en = 'Classic Residential Scrollwork Gate',
            name_es = 'Portón Residencial de Volutas Clásicas',
            slug = 'classic-residential-scrollwork-gate'
          WHERE slug = 'porton-8';`,
  },
  {
    name: "merge_gate_0012006_detail_into_0012005",
    sql: `UPDATE gate_catalog
          SET detail_image_urls = detail_image_urls || '["/images/gate-catalog/real/porton-6-main.png"]'::jsonb,
              updated_at = NOW()
          WHERE code = 'Gate 0012005'
            AND NOT (detail_image_urls @> '["/images/gate-catalog/real/porton-6-main.png"]'::jsonb);
          UPDATE gate_catalog
          SET is_active = FALSE,
              is_featured = FALSE,
              updated_at = NOW()
          WHERE code = 'Gate 0012006';`,
  },
  {
    name: "add_gate_catalog_detail_facts",
    sql: `UPDATE gate_catalog SET
            details_en = 'Premium aluminum construction with corrosion-resistant powder-coat finish, solid aluminum rings, decorative spear tops, aluminum pickets, heavy-duty hinges, reinforced ground supports, and optional swing, underground, or slide operators with remotes, keypads, and access control.',
            details_es = 'Construcción de aluminio premium con acabado de pintura en polvo resistente a la corrosión, aros sólidos de aluminio, remates decorativos en punta, barrotes de aluminio, bisagras reforzadas, soportes de suelo y operadores opcionales abatibles, subterráneos o corredizos con controles, teclados y control de acceso.'
          WHERE code = 'Gate 0012001';
          UPDATE gate_catalog SET
            details_en = 'The reference sheet identifies a 12 ft gate width and 6 ft gate height. It shows premium aluminum construction, durable powder-coat finish, spear-top details, continuous ornamental scrolls, a clean lower section, heavy-duty hinges, reinforced ground supports, and optional remote, keypad, smartphone, or vehicle-sensor automation.',
            details_es = 'La lámina de referencia indica 12 pies de ancho y 6 pies de alto para el portón. Muestra construcción de aluminio premium, acabado de pintura en polvo, remates en punta, volutas ornamentales continuas, sección inferior limpia, bisagras reforzadas, soportes de suelo y automatización opcional con control remoto, teclado, teléfono o sensores vehiculares.'
          WHERE code = 'Gate 0012002';
          UPDATE gate_catalog SET
            details_en = 'The detail sheet shows a curved aluminum crest with continuous scrolls, ornamental scroll panels, reinforced vertical bars, a solid lower privacy panel, heavy-duty hinges, and optional remote, keypad, smartphone, or vehicle-sensor automation.',
            details_es = 'La lámina de detalle muestra una cresta curva de aluminio con volutas continuas, paneles ornamentales de volutas, barrotes verticales reforzados, un panel inferior sólido para privacidad, bisagras reforzadas y automatización opcional con control remoto, teclado, teléfono o sensores vehiculares.'
          WHERE code = 'Gate 0012003';
          UPDATE gate_catalog SET
            details_en = 'Hand-forged steel double-gate construction with forged post tops, twisted vertical-picket details, an ornamental scroll crest, continuous decorative scroll bands, custom ornamental frames, heavy-duty hinges, a center latch, reinforced double-leaf framing, and optional automatic opening.',
            details_es = 'Construcción de portón doble de acero forjado a mano con remates forjados en los postes, detalles torcidos en los barrotes verticales, cresta ornamental de volutas, bandas decorativas continuas, marcos ornamentales a medida, bisagras reforzadas, cierre central, marco doble reforzado y apertura automática opcional.'
          WHERE code = 'Gate 0012004';
          UPDATE gate_catalog SET
            details_en = 'The companion technical sheet identifies a 94.50 in gate width, 79.08 in gate height, and 87.50 in overall height. It shows a forged top crest, vertical S-scroll ornaments, a circular rolled-scroll border, a central rosette, welded steel construction, powder-coated finish, custom sizing, and optional motor, remote control, and safety accessories.',
            details_es = 'La lámina técnica del mismo diseño indica 94.50 pulgadas de ancho, 79.08 pulgadas de alto de portón y 87.50 pulgadas de altura total. Muestra una cresta forjada, ornamentos verticales en forma de S, un borde circular de volutas enrolladas, una roseta central, construcción de acero soldado, acabado de pintura en polvo, medidas personalizadas y motor, controles y accesorios de seguridad opcionales.'
          WHERE code = 'Gate 0012005';
          UPDATE gate_catalog SET
            details_en = 'The sheet identifies an 89 in gate width and 72 in gate height. It shows upper and lower scroll bands, a center scroll motif, forged curl details, welded steel construction, powder-coated finish, custom sizing, and an optional automatic opening system.',
            details_es = 'La lámina indica 89 pulgadas de ancho y 72 pulgadas de alto para el portón. Muestra bandas superiores e inferiores de volutas, un motivo central de volutas, detalles de rizos forjados, construcción de acero soldado, acabado de pintura en polvo, medidas personalizadas y sistema de apertura automática opcional.'
          WHERE code = 'Gate 0012007';
          UPDATE gate_catalog SET
            details_en = 'The sheet identifies a 91 in gate width, 77.68 in overall height, and 54.94 in gate height. It shows an ornamental center panel, forged center boss, twisted picket details, a decorative center latch, welded steel construction, powder-coated finish, custom sizing, and optional linear actuator motor, remote controls, and safety photocells.',
            details_es = 'La lámina indica 91 pulgadas de ancho, 77.68 pulgadas de altura total y 54.94 pulgadas de altura del portón. Muestra un panel central ornamental, un resalte central forjado, detalles de barrotes torcidos, un cierre central decorativo, construcción de acero soldado, acabado de pintura en polvo, medidas personalizadas y motor lineal, controles remotos y fotocélulas de seguridad opcionales.'
          WHERE code = 'Gate 0012008';`,
  },
  {
    name: "normalize_gate_catalog_materials_to_aluminum",
    sql: `UPDATE gate_catalog
          SET material = 'Aluminum',
              details_en = REPLACE(REPLACE(REPLACE(REPLACE(COALESCE(details_en, ''), 'steel', 'aluminum'), 'Steel', 'Aluminum'), 'ironwork', 'aluminum work'), 'iron', 'aluminum'),
              details_es = REPLACE(REPLACE(REPLACE(REPLACE(COALESCE(details_es, ''), 'acero', 'aluminio'), 'Acero', 'Aluminio'), 'hierro', 'aluminio'), 'Hierro', 'Aluminio'),
              updated_at = NOW()
          WHERE code LIKE 'Gate %';`,
  },
  {
    name: "rewrite_gate_catalog_details_as_product_descriptions",
    sql: `UPDATE gate_catalog SET
            details_en = 'A premium aluminum driveway gate with a symmetrical double-leaf design, solid ring ornaments, decorative spear tops, aluminum pickets, reinforced hinges, ground supports, powder-coat finish, and optional swing, underground, or slide automation with remotes, keypads, and access control.',
            details_es = 'Portón vehicular de aluminio premium con diseño simétrico de dos hojas, aros sólidos ornamentales, remates decorativos en punta, barrotes de aluminio, bisagras reforzadas, soportes de suelo, acabado de pintura en polvo y automatización opcional abatible, subterránea o corrediza con controles, teclados y control de acceso.'
          WHERE code = 'Gate 0012001';
          UPDATE gate_catalog SET
            details_en = 'A 12 ft wide by 6 ft high aluminum driveway gate with spear-top details, continuous ornamental scrolls, a clean lower section, durable powder-coat finish, reinforced hinges and supports, and optional remote, keypad, smartphone, or vehicle-sensor automation.',
            details_es = 'Portón vehicular de aluminio de 12 pies de ancho por 6 pies de alto, con remates en punta, volutas ornamentales continuas, sección inferior limpia, acabado de pintura en polvo, bisagras y soportes reforzados y automatización opcional con control remoto, teclado, teléfono o sensores vehiculares.'
          WHERE code = 'Gate 0012002';
          UPDATE gate_catalog SET
            details_en = 'An aluminum gate with a curved crest, continuous scrollwork, ornamental scroll panels, reinforced vertical bars, a solid lower privacy panel, heavy-duty hinges, powder-coat finish, and optional remote, keypad, smartphone, or vehicle-sensor automation.',
            details_es = 'Portón de aluminio con cresta curva, volutas continuas, paneles ornamentales de volutas, barrotes verticales reforzados, panel inferior sólido para privacidad, bisagras reforzadas, acabado de pintura en polvo y automatización opcional con control remoto, teclado, teléfono o sensores vehiculares.'
          WHERE code = 'Gate 0012003';
          UPDATE gate_catalog SET
            details_en = 'A hand-finished aluminum double gate with decorative post tops, twisted vertical pickets, an ornamental scroll crest, continuous scroll bands, custom ornamental frames, reinforced hinges, a center latch, reinforced double-leaf framing, and optional automatic opening.',
            details_es = 'Portón doble de aluminio terminado a mano con remates decorativos en los postes, barrotes verticales torcidos, cresta ornamental de volutas, bandas continuas de volutas, marcos ornamentales a medida, bisagras reforzadas, cierre central, marco doble reforzado y apertura automática opcional.'
          WHERE code = 'Gate 0012004';
          UPDATE gate_catalog SET
            details_en = 'A formal double aluminum gate measuring 94.50 in wide, 79.08 in high at the gate, and 87.50 in overall height. Its design combines a decorative top crest, vertical S-scroll ornaments, a circular rolled-scroll border, a central rosette, powder-coat finish, custom sizing, and optional motor, remote control, and safety accessories.',
            details_es = 'Portón doble formal de aluminio de 94.50 pulgadas de ancho, 79.08 pulgadas de alto en el portón y 87.50 pulgadas de altura total. Su diseño combina una cresta decorativa, ornamentos verticales en forma de S, un borde circular de volutas enrolladas, una roseta central, acabado de pintura en polvo, medidas personalizadas y motor, controles y accesorios de seguridad opcionales.'
          WHERE code = 'Gate 0012005';
          UPDATE gate_catalog SET
            details_en = 'An aluminum gate measuring 89 in wide by 72 in high, with upper and lower scroll bands, a central scroll motif, curled ornamental details, powder-coat finish, custom sizing, and an optional automatic opening system.',
            details_es = 'Portón de aluminio de 89 pulgadas de ancho por 72 pulgadas de alto, con bandas superiores e inferiores de volutas, motivo central de volutas, detalles ornamentales curvos, acabado de pintura en polvo, medidas personalizadas y sistema de apertura automática opcional.'
          WHERE code = 'Gate 0012007';
          UPDATE gate_catalog SET
            details_en = 'An aluminum gate measuring 91 in wide, 77.68 in overall height, and 54.94 in gate height. It has an ornamental center panel, a raised center boss, twisted picket details, a decorative center latch, powder-coat finish, custom sizing, and optional linear actuator motor, remote controls, and safety photocells.',
            details_es = 'Portón de aluminio de 91 pulgadas de ancho, 77.68 pulgadas de altura total y 54.94 pulgadas de altura del portón. Tiene un panel central ornamental, un resalte central, detalles de barrotes torcidos, un cierre central decorativo, acabado de pintura en polvo, medidas personalizadas y motor lineal, controles remotos y fotocélulas de seguridad opcionales.'
          WHERE code = 'Gate 0012008';`,
  },
  {
    name: "add_porton_5_detail_asset",
    sql: `WITH inserted AS (
            INSERT INTO startup_migration_markers (name)
              VALUES ('add_porton_5_detail_asset')
              ON CONFLICT (name) DO NOTHING
              RETURNING name
          )
          UPDATE gate_catalog
          SET detail_image_urls = '["/images/gate-catalog/real/porton-5-detail-1.png"]'::jsonb,
              updated_at = NOW()
          WHERE code = 'Gate 0012005'
            AND EXISTS (SELECT 1 FROM inserted);`,
  },
  {
    name: "replace_gate_details_with_specification_sheets",
    sql: `WITH inserted AS (
            INSERT INTO startup_migration_markers (name)
              VALUES ('replace_gate_details_with_specification_sheets')
              ON CONFLICT (name) DO NOTHING
              RETURNING name
          )
          UPDATE gate_catalog
          SET detail_image_urls = CASE code
            WHEN 'Gate 0012001' THEN '["/images/gate-catalog/real/porton-1-spec-sheet.png"]'::jsonb
            WHEN 'Gate 0012002' THEN '["/images/gate-catalog/real/porton-2-spec-sheet.png"]'::jsonb
            WHEN 'Gate 0012003' THEN '["/images/gate-catalog/real/porton-3-spec-sheet.png"]'::jsonb
            WHEN 'Gate 0012004' THEN '["/images/gate-catalog/real/porton-4-spec-sheet.png"]'::jsonb
            WHEN 'Gate 0012005' THEN '["/images/gate-catalog/real/porton-5-spec-sheet.png"]'::jsonb
            WHEN 'Gate 0012007' THEN '["/images/gate-catalog/real/porton-7-spec-sheet.png"]'::jsonb
            WHEN 'Gate 0012008' THEN '["/images/gate-catalog/real/porton-8-spec-sheet.png"]'::jsonb
            ELSE detail_image_urls
          END,
          updated_at = NOW()
          WHERE code IN (
            'Gate 0012001', 'Gate 0012002', 'Gate 0012003', 'Gate 0012004',
            'Gate 0012005', 'Gate 0012007', 'Gate 0012008'
          )
            AND EXISTS (SELECT 1 FROM inserted);`,
  },
  {
    name: "add_gate_development_image_urls",
    sql: `ALTER TABLE gate_catalog
            ADD COLUMN IF NOT EXISTS development_image_urls JSONB NOT NULL DEFAULT '[]'::jsonb;`,
  },
  {
    name: "add_google_business_reviews",
    sql: `CREATE TABLE IF NOT EXISTS google_business_reviews (
            id SERIAL PRIMARY KEY,
            remote_name TEXT NOT NULL UNIQUE,
            location_name TEXT NOT NULL,
            reviewer_name TEXT,
            reviewer_profile_photo_url TEXT,
            star_rating INTEGER NOT NULL,
            comment TEXT,
            review_created_at TIMESTAMPTZ,
            review_updated_at TIMESTAMPTZ,
            moderation_status TEXT NOT NULL DEFAULT 'pending',
            approved_at TIMESTAMPTZ,
            synced_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          );
          CREATE INDEX IF NOT EXISTS google_business_reviews_location_status_idx
            ON google_business_reviews (location_name, moderation_status, review_updated_at DESC);`,
  },
  {
    name: "add_quote_service_area_details",
    sql: `ALTER TABLE quotes
            ADD COLUMN IF NOT EXISTS site_address TEXT,
            ADD COLUMN IF NOT EXISTS site_state TEXT,
            ADD COLUMN IF NOT EXISTS fulfillment_option TEXT NOT NULL DEFAULT 'installation',
            ADD COLUMN IF NOT EXISTS service_zone TEXT,
            ADD COLUMN IF NOT EXISTS travel_miles REAL,
            ADD COLUMN IF NOT EXISTS travel_minutes INTEGER,
            ADD COLUMN IF NOT EXISTS planned_visits INTEGER,
            ADD COLUMN IF NOT EXISTS travel_charge REAL;`,
  },
  {
    name: "add_marketing_provider_events",
    sql: `
      ALTER TABLE marketing_campaign_recipients
        ADD COLUMN IF NOT EXISTS delivered_at TIMESTAMPTZ,
        ADD COLUMN IF NOT EXISTS bounced_at TIMESTAMPTZ;
      CREATE TABLE IF NOT EXISTS marketing_email_provider_events (
        id SERIAL PRIMARY KEY,
        provider_event_id TEXT NOT NULL UNIQUE,
        event_type TEXT NOT NULL,
        provider_message_id TEXT,
        processed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS marketing_email_provider_events_message_idx
        ON marketing_email_provider_events(provider_message_id);
    `,
  },
  {
    name: "add_marketing_campaign_recipient_followup",
    sql: `ALTER TABLE marketing_campaign_recipients
            ADD COLUMN IF NOT EXISTS response_status TEXT NOT NULL DEFAULT 'no_response',
            ADD COLUMN IF NOT EXISTS response_note TEXT,
            ADD COLUMN IF NOT EXISTS responded_at TIMESTAMPTZ,
            ADD COLUMN IF NOT EXISTS follow_up_date DATE;`,
  },
  {
    name: "add_fence_catalog",
    sql: `CREATE TABLE IF NOT EXISTS fence_catalog (
            id SERIAL PRIMARY KEY,
            code TEXT NOT NULL,
            name TEXT NOT NULL,
            name_en TEXT,
            name_es TEXT,
            slug TEXT NOT NULL,
            description_en TEXT,
            description_es TEXT,
            details_en TEXT,
            details_es TEXT,
            material TEXT,
            image_url TEXT NOT NULL,
            detail_image_urls JSONB NOT NULL DEFAULT '[]'::jsonb,
            construction_plan_object_path TEXT,
            construction_plan_original_name TEXT,
            construction_plan_content_type TEXT,
            construction_plan_size INTEGER,
            is_active BOOLEAN NOT NULL DEFAULT TRUE,
            is_featured BOOLEAN NOT NULL DEFAULT FALSE,
            sort_order INTEGER NOT NULL DEFAULT 0,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          );
          CREATE UNIQUE INDEX IF NOT EXISTS fence_catalog_code_unique ON fence_catalog (code);
          CREATE UNIQUE INDEX IF NOT EXISTS fence_catalog_slug_unique ON fence_catalog (slug);
          ALTER TABLE quotes
            ADD COLUMN IF NOT EXISTS fence_catalog_code TEXT,
            ADD COLUMN IF NOT EXISTS fence_catalog_name TEXT;`,
  },
  {
    name: "add_stair_railing_catalog",
    sql: `CREATE TABLE IF NOT EXISTS stair_railing_catalog (
            id SERIAL PRIMARY KEY,
            code TEXT NOT NULL,
            name TEXT NOT NULL,
            name_en TEXT,
            name_es TEXT,
            slug TEXT NOT NULL,
            description_en TEXT,
            description_es TEXT,
            details_en TEXT,
            details_es TEXT,
            material TEXT,
            image_url TEXT NOT NULL,
            detail_image_urls JSONB NOT NULL DEFAULT '[]'::jsonb,
            construction_plan_object_path TEXT,
            construction_plan_original_name TEXT,
            construction_plan_content_type TEXT,
            construction_plan_size INTEGER,
            is_active BOOLEAN NOT NULL DEFAULT TRUE,
            is_featured BOOLEAN NOT NULL DEFAULT FALSE,
            sort_order INTEGER NOT NULL DEFAULT 0,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          );
          CREATE UNIQUE INDEX IF NOT EXISTS stair_railing_catalog_code_unique ON stair_railing_catalog (code);
          CREATE UNIQUE INDEX IF NOT EXISTS stair_railing_catalog_slug_unique ON stair_railing_catalog (slug);
          ALTER TABLE quotes
            ADD COLUMN IF NOT EXISTS stair_railing_catalog_code TEXT,
            ADD COLUMN IF NOT EXISTS stair_railing_catalog_name TEXT;`,
  },
  {
    name: "add_quote_finish_color_hex",
    sql: `ALTER TABLE quotes ADD COLUMN IF NOT EXISTS finish_color_hex TEXT;`,
  },
  {
    name: "add_quote_automated_contact_consents",
    sql: `ALTER TABLE quotes
      ADD COLUMN IF NOT EXISTS automated_voice_call_consent BOOLEAN,
      ADD COLUMN IF NOT EXISTS automated_voice_call_consent_at TIMESTAMPTZ,
      ADD COLUMN IF NOT EXISTS transactional_sms_consent BOOLEAN,
      ADD COLUMN IF NOT EXISTS transactional_sms_consent_at TIMESTAMPTZ;`,
  },
  {
    name: "create_laura_voice_calls",
    sql: `CREATE TABLE IF NOT EXISTS laura_voice_calls (
      id SERIAL PRIMARY KEY,
      idempotency_key TEXT NOT NULL UNIQUE,
      provider_call_id TEXT UNIQUE,
      quote_id INTEGER REFERENCES quotes(id) ON DELETE SET NULL,
      direction TEXT NOT NULL,
      phone TEXT NOT NULL,
      status TEXT NOT NULL,
      language TEXT NOT NULL DEFAULT 'en',
      messages JSONB NOT NULL DEFAULT '[]'::jsonb,
      summary TEXT,
      outcome TEXT,
      attempts INTEGER NOT NULL DEFAULT 0,
      next_attempt_at TIMESTAMPTZ,
      started_at TIMESTAMPTZ,
      ended_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS laura_voice_calls_status_next_attempt_idx
      ON laura_voice_calls(status, next_attempt_at);
    CREATE INDEX IF NOT EXISTS laura_voice_calls_created_at_idx
      ON laura_voice_calls(created_at);`,
  },
  {
    name: "rename_laura_voice_calls_provider_id",
    sql: `DO $$ BEGIN
      IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'laura_voice_calls' AND column_name = 'call_sid'
      ) AND NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'laura_voice_calls' AND column_name = 'provider_call_id'
      ) THEN
        ALTER TABLE laura_voice_calls RENAME COLUMN call_sid TO provider_call_id;
      END IF;
    END $$;
    CREATE UNIQUE INDEX IF NOT EXISTS laura_voice_calls_provider_call_id_unique
      ON laura_voice_calls(provider_call_id);
    DROP INDEX IF EXISTS laura_voice_calls_call_sid_unique;`,
  },
  {
    name: "add_laura_voice_transcript_and_duration",
    sql: `ALTER TABLE laura_voice_calls
      ADD COLUMN IF NOT EXISTS transcript TEXT,
      ADD COLUMN IF NOT EXISTS duration_seconds INTEGER;`,
  },
  {
    name: "add_laura_voice_proposed_appointment",
    sql: `ALTER TABLE laura_voice_calls
      ADD COLUMN IF NOT EXISTS proposed_appointment_date DATE,
      ADD COLUMN IF NOT EXISTS proposed_appointment_start_time TEXT,
      ADD COLUMN IF NOT EXISTS proposed_appointment_timezone TEXT;`,
  },
  {
    name: "add_laura_voice_admin_fields",
    sql: `ALTER TABLE laura_voice_calls
      ADD COLUMN IF NOT EXISTS summary_es TEXT,
      ADD COLUMN IF NOT EXISTS lead_draft JSONB,
      ADD COLUMN IF NOT EXISTS is_important BOOLEAN NOT NULL DEFAULT FALSE,
      ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;`,
  },
  {
    name: "add_laura_voice_review_and_follow_up",
    sql: `ALTER TABLE laura_voice_calls
      ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ,
      ADD COLUMN IF NOT EXISTS follow_up_due_at TIMESTAMPTZ,
      ADD COLUMN IF NOT EXISTS follow_up_completed_at TIMESTAMPTZ;
    CREATE INDEX IF NOT EXISTS laura_voice_calls_follow_up_idx
      ON laura_voice_calls(follow_up_completed_at, follow_up_due_at);
    CREATE TABLE IF NOT EXISTS startup_migration_markers (
      name TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    WITH first_run AS (
      INSERT INTO startup_migration_markers (name)
      VALUES ('backfill_laura_voice_calls_reviewed_at')
      ON CONFLICT (name) DO NOTHING
      RETURNING name
    )
    UPDATE laura_voice_calls
      SET reviewed_at = COALESCE(ended_at, created_at)
      WHERE reviewed_at IS NULL
        AND deleted_at IS NULL
        AND status IN ('ended', 'failed', 'cancelled', 'canceled', 'complete', 'completed')
        AND EXISTS (SELECT 1 FROM first_run);`,
  },
  {
    name: "add_quote_follow_up_tracking",
    sql: `ALTER TABLE quotes
            ADD COLUMN IF NOT EXISTS follow_up_status TEXT,
            ADD COLUMN IF NOT EXISTS follow_up_visit_at TIMESTAMPTZ;
          UPDATE quotes
            SET follow_up_status = CASE
              WHEN status IN ('accepted', 'rejected') THEN 'closed'
              WHEN status = 'reviewed' THEN 'follow_up'
              ELSE 'needs_review'
            END
            WHERE follow_up_status IS NULL;
          ALTER TABLE quotes
            ALTER COLUMN follow_up_status SET DEFAULT 'needs_review',
            ALTER COLUMN follow_up_status SET NOT NULL;
          CREATE TABLE IF NOT EXISTS quote_follow_up_updates (
            id SERIAL PRIMARY KEY,
            quote_id INTEGER NOT NULL REFERENCES quotes(id) ON DELETE CASCADE,
            previous_follow_up_status TEXT,
            follow_up_status TEXT NOT NULL,
            visit_at TIMESTAMPTZ,
            note TEXT,
            recorded_by TEXT,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          );
          CREATE INDEX IF NOT EXISTS quote_follow_up_updates_quote_created_idx
            ON quote_follow_up_updates(quote_id, created_at);`,
  },
  {
    name: "add_quote_customer_type",
    sql: `ALTER TABLE quotes ADD COLUMN IF NOT EXISTS customer_type TEXT;`,
  },
  {
    name: "add_twilio_messaging_and_global_sms_opt_out",
    sql: `CREATE TABLE IF NOT EXISTS twilio_sms_preferences (
            id SERIAL PRIMARY KEY,
            phone_digits TEXT NOT NULL UNIQUE,
            opted_out_at TIMESTAMPTZ NOT NULL,
            source TEXT NOT NULL,
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          );
          CREATE TABLE IF NOT EXISTS twilio_messages (
            id SERIAL PRIMARY KEY,
            quote_id INTEGER,
            appointment_id INTEGER,
            to_phone TEXT NOT NULL,
            channel TEXT NOT NULL,
            body TEXT NOT NULL,
            media_url TEXT,
            status TEXT NOT NULL DEFAULT 'queued',
            scheduled_at TIMESTAMPTZ,
            sent_at TIMESTAMPTZ,
            provider_message_id TEXT,
            failure_reason TEXT,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          );
          CREATE INDEX IF NOT EXISTS twilio_messages_status_schedule_idx
            ON twilio_messages(status, scheduled_at);`,
  },
  {
    name: "cancel_queued_twilio_whatsapp_messages",
    sql: `UPDATE twilio_messages
          SET status='cancelled',
              failure_reason=COALESCE(failure_reason,'Canal WhatsApp retirado.')
          WHERE channel='whatsapp' AND status='queued';`,
  },
  {
    name: "add_seo_content_draft_versions",
    sql: `CREATE TABLE IF NOT EXISTS seo_content_draft_versions (
            id SERIAL PRIMARY KEY,
            page_slug TEXT NOT NULL,
            version INTEGER NOT NULL,
            status TEXT NOT NULL DEFAULT 'draft',
            title TEXT NOT NULL,
            content JSONB NOT NULL DEFAULT '{}'::jsonb,
            seo_title_en TEXT,
            seo_title_es TEXT,
            seo_description_en TEXT,
            seo_description_es TEXT,
            evidence JSONB NOT NULL DEFAULT '[]'::jsonb,
            base_snapshot JSONB NOT NULL,
            base_hash TEXT NOT NULL,
            content_hash TEXT NOT NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            approved_at TIMESTAMPTZ,
            published_at TIMESTAMPTZ,
            rolled_back_at TIMESTAMPTZ,
            CONSTRAINT seo_content_draft_versions_page_version_unique UNIQUE (page_slug, version)
          );
          CREATE INDEX IF NOT EXISTS seo_content_draft_versions_page_created_idx
            ON seo_content_draft_versions(page_slug, created_at DESC);`,
  },
  {
    name: "add_installer_module",
    sql: `CREATE TABLE IF NOT EXISTS admin_password_setup_tokens (
            id SERIAL PRIMARY KEY,
            admin_user_id INTEGER NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
            token_hash TEXT NOT NULL UNIQUE,
            expires_at TIMESTAMPTZ NOT NULL,
            used_at TIMESTAMPTZ,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          );
          CREATE UNIQUE INDEX IF NOT EXISTS admin_password_setup_tokens_user_idx
            ON admin_password_setup_tokens(admin_user_id);
          CREATE TABLE IF NOT EXISTS installation_jobs (
            id SERIAL PRIMARY KEY,
            job_number TEXT NOT NULL UNIQUE,
            project_dossier_id INTEGER REFERENCES project_dossiers(id) ON DELETE SET NULL,
            project_title TEXT NOT NULL,
            customer_name TEXT,
            site_address TEXT,
            scheduled_at TIMESTAMPTZ,
            status TEXT NOT NULL DEFAULT 'scheduled',
            checklist JSONB NOT NULL DEFAULT '[]'::jsonb,
            created_by_admin_id INTEGER REFERENCES admin_users(id) ON DELETE SET NULL,
            created_by_name TEXT NOT NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          );
          CREATE INDEX IF NOT EXISTS installation_jobs_dossier_idx ON installation_jobs(project_dossier_id);
          CREATE INDEX IF NOT EXISTS installation_jobs_status_idx ON installation_jobs(status);
          CREATE TABLE IF NOT EXISTS installation_events (
            id SERIAL PRIMARY KEY,
            installation_job_id INTEGER NOT NULL REFERENCES installation_jobs(id) ON DELETE CASCADE,
            event_type TEXT NOT NULL,
            status TEXT NOT NULL,
            notes TEXT,
            event_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            created_by_admin_id INTEGER REFERENCES admin_users(id) ON DELETE SET NULL,
            created_by_name TEXT NOT NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          );
          CREATE INDEX IF NOT EXISTS installation_events_job_idx ON installation_events(installation_job_id, event_at);
          CREATE TABLE IF NOT EXISTS installation_event_media (
            id SERIAL PRIMARY KEY,
            installation_event_id INTEGER NOT NULL REFERENCES installation_events(id) ON DELETE CASCADE,
            original_filename TEXT NOT NULL,
            content_type TEXT NOT NULL,
            size INTEGER NOT NULL,
            object_path TEXT NOT NULL,
            uploaded_by_admin_id INTEGER REFERENCES admin_users(id) ON DELETE SET NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          );
          CREATE INDEX IF NOT EXISTS installation_event_media_event_idx ON installation_event_media(installation_event_id);`,
  },
  {
    name: "seed_orlando_installer_access",
    sql: `INSERT INTO admin_users (name, email, password_hash, role, is_active)
          SELECT 'Orlando', 'orlando@irontransformation.com', 'pending-one-time-setup', 'installer', false
          WHERE NOT EXISTS (
            SELECT 1 FROM admin_users WHERE lower(email) = 'orlando@irontransformation.com'
          );`,
  },
  { name: "create_construction_radar", sql: constructionRadarMigration },
  { name: "automate_iron_radar_opportunities", sql: radarAutomationMigration },
  { name: "radar_outreach_idempotency", sql: radarOutreachMigration },
  { name: "shop_wholesale_first_launch", sql: wholesaleMigration },
  { name: "shop_wholesale_checkout_creation_lease",
    sql: "ALTER TABLE shop_wholesale_orders ADD COLUMN IF NOT EXISTS checkout_expires_at TIMESTAMPTZ;" },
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
