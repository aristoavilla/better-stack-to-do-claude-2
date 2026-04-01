import { trace, context, propagation, SpanStatusCode } from '@opentelemetry/api'
import type { QueueMessage } from '@traceable/shared'

const tracer = trace.getTracer('queue-consumer')

type Logger = { info: Function; error: Function; warn: Function }

/**
 * Processes a single queue message with restored trace context.
 *
 * How async trace linkage works:
 * 1. When a task is created, the HTTP handler serializes the active trace
 *    context into the queue message body (via propagation.inject)
 * 2. Here, we extract that context and restore it (propagation.extract)
 * 3. Any spans created inside context.with(...) appear as children of the
 *    original HTTP request span in Better Stack — giving you a full waterfall
 *    that spans the async boundary
 */
export async function processQueueMessage(
  msg: QueueMessage,
  logger: Logger
): Promise<void> {
  const parentContext = propagation.extract(context.active(), msg.traceContext)

  await context.with(parentContext, async () => {
    const span = tracer.startSpan(`queue.consume ${msg.action}`)

    try {
      span.setAttribute('queue.taskId', msg.taskId)
      span.setAttribute('queue.userId', msg.userId)
      span.setAttribute('queue.action', msg.action)

      // Processing work goes here (tag normalization, notifications, etc.)
      await new Promise(resolve => setTimeout(resolve, 10))

      logger.info({
        message: 'Queue message processed',
        taskId:  msg.taskId,
        userId:  msg.userId,
        action:  msg.action,
      })

      span.setStatus({ code: SpanStatusCode.OK })
    } catch (err) {
      span.setStatus({ code: SpanStatusCode.ERROR, message: String(err) })
      logger.error({ message: 'Queue processing failed', error: String(err), taskId: msg.taskId })
      throw err
    } finally {
      span.end()
    }
  })
}
