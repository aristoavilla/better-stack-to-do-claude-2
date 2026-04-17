import { trace, context, propagation, SpanStatusCode } from '@opentelemetry/api'
import type { QueueMessage } from '@traceable/shared'

type Logger = { info: Function; error: Function; warn: Function }

/**
 * Processes a single queue message with restored trace context.
 *
 * How async trace linkage works:
 * 1. When a task is created, the HTTP handler serializes the active trace
 *    context into the queue message body (via propagation.inject)
 * 2. Here, we extract that context and restore it (propagation.extract),
 *    then pass it explicitly to startActiveSpan as the parent context
 * 3. The resulting span is a child of the original HTTP request span —
 *    giving you a full waterfall in Better Stack that spans the async boundary
 *
 * Why the explicit forceFlush:
 * @microlabs/otel-cf-workers only auto-flushes the current handler's own
 * traceId (queueHandler's traceId). Spans that belong to the originating
 * HTTP traceId live in a separate TraceState bucket and are never flushed
 * by the queue handler's waitUntil. We flush them explicitly here after
 * span.end() so they are exported before the Worker exits.
 */
export async function processQueueMessage(
  msg: QueueMessage,
  logger: Logger
): Promise<void> {
  // Must be obtained inside the function (not module-level) so it resolves
  // to the WorkerTracer set up by @microlabs/otel-cf-workers at invocation time.
  const tracer = trace.getTracer('queue-consumer')

  const parentContext = propagation.extract(context.active(), msg.traceContext)
  const remoteSpanCtx = trace.getSpanContext(parentContext)

  await tracer.startActiveSpan(`queue.consume ${msg.action}`, {}, parentContext, async (span) => {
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
      // Flush the originating HTTP trace's spans before the Worker exits.
      // endSpan() fires flush() without await (fire-and-forget), so without
      // this explicit await the Worker can terminate before export completes.
      if (remoteSpanCtx?.traceId) {
        await (tracer as any).forceFlush?.(remoteSpanCtx.traceId)
      }
    }
  })
}
