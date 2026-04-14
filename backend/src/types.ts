import type { QueueMessage, EmailQueueMessage } from '@traceable/shared'

export interface Env {
  DATABASE_URL: string
  JWT_SECRET: string
  BETTER_STACK_SOURCE_TOKEN: string
  OTEL_EXPORTER_OTLP_ENDPOINT: string
  OTEL_SERVICE_NAME: string
  TASK_QUEUE: Queue<QueueMessage>
  EMAIL_QUEUE: Queue<EmailQueueMessage>
  OTP_STORE: KVNamespace
  RESEND_API_KEY: string
  RESEND_FROM_EMAIL: string
}
