import { boolean, index, integer, pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";

export const welderApplications = pgTable(
  "welder_applications",
  {
    id: serial("id").primaryKey(),
    name: text("name").notNull(),
    email: text("email").notNull(),
    phone: text("phone").notNull(),
    city: text("city").notNull(),
    yearsExperience: integer("years_experience").notNull(),
    migExperience: boolean("mig_experience").notNull().default(false),
    electrostaticExperience: boolean("electrostatic_experience").notNull().default(false),
    gatesAndRailingsExperience: boolean("gates_and_railings_experience").notNull().default(false),
    availability: text("availability").notNull(),
    message: text("message"),
    status: text("status").notNull().default("new"),
    adminNotes: text("admin_notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    statusIdx: index("welder_applications_status_idx").on(table.status),
    createdIdx: index("welder_applications_created_at_idx").on(table.createdAt),
  }),
);