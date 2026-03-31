import { pgTable, uuid, text, timestamp, integer, jsonb } from 'drizzle-orm/pg-core'

export const users = pgTable('users', {
  id:        uuid('id').primaryKey().defaultRandom(),
  email:     text('email').unique().notNull(),
  password:  text('password').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
})

export const tasks = pgTable('tasks', {
  id:          uuid('id').primaryKey().defaultRandom(),
  userId:      uuid('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  title:       text('title').notNull(),
  description: text('description'),
  status:      text('status').notNull().default('pending'),
  priority:    text('priority').notNull().default('medium'),
  dueDate:     timestamp('due_date'),
  tags:        jsonb('tags').$type<string[]>().default([]),
  orderIndex:  integer('order_index').default(0).notNull(),
  createdAt:   timestamp('created_at').defaultNow().notNull(),
  updatedAt:   timestamp('updated_at').defaultNow().notNull(),
})

export type UserRow  = typeof users.$inferSelect
export type TaskRow  = typeof tasks.$inferSelect
export type NewTask  = typeof tasks.$inferInsert
export type NewUser  = typeof users.$inferInsert
