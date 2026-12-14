# Prior art: Dead-letter queues

Part of [Work items that waited with no Run: prior art](./work-items-that-waited-with-no-run-prior-art.md).

Read date: 2026-12-14. This file records facts. It is not a design for Cogwork. Each claim has a label
(`read in docs`, `read in source`, or `inference`) and its source. The classes C1 to C9 are in the
[prior art index](./work-items-that-waited-with-no-run-prior-art.md).

**What it is.** A dead-letter queue (DLQ) is a second queue for messages that the consumers did not process after a set number of deliveries. The broker moves the message there, so a failed message has one known location. A person or a program examines the messages and can move them back (redrive).

**Facts**

- SQS: when a consumer receives a message, the message stays in the queue but is not visible to other consumers for the visibility timeout (default 30 seconds). If the consumer does not delete the message before the timeout ends, "the message becomes visible again" and a consumer can get it again. `read in docs` https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-visibility-timeout.html
- SQS: a consumer can extend the visibility timeout with `ChangeMessageVisibility` (a "heartbeat mechanism"). The maximum is 12 hours from the first receive. `read in docs` https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-visibility-timeout.html
- SQS delivery is at-least-once. A consumer can get a message more than one time. "Design your applications to be idempotent". `read in docs` https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/standard-queues-at-least-once-delivery.html
- SQS: the redrive policy sets `maxReceiveCount`, "the number of times a consumer can receive a message from a source queue before it is moved to a dead-letter queue". `read in docs` https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-dead-letter-queues.html
- SQS: DLQ redrive moves messages from the DLQ to the source queue or to a different queue (`StartMessageMoveTask`). Redriven messages are new messages with a new `messageID` and `enqueueTime`. SQS cannot filter or change messages during a redrive. `read in docs` https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-configure-dead-letter-queue-redrive.html
- SQS: `ApproximateAgeOfOldestMessage` is "The age of the oldest unprocessed message in the queue". `ApproximateNumberOfMessagesNotVisible` is the number of in-flight messages; AWS says to use it "to track message processing delays or stuck consumers". `read in docs` https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-available-cloudwatch-metrics.html
- SQS FIFO: `NumberOfDeduplicatedSentMessages` counts the sent messages "that were deduplicated and not added to the queue". `read in docs` https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-available-cloudwatch-metrics.html
- Google Pub/Sub: the dead-letter topic is a property of the subscription. After approximately the configured number of delivery attempts (5 to 100), Pub/Sub forwards the message, in a wrapper with attributes that identify the source subscription. `read in docs` https://cloud.google.com/pubsub/docs/handling-failures
- Google Pub/Sub: the maximum number of delivery attempts "is approximate because Pub/Sub forwards undeliverable messages on a best-effort basis". `read in docs` https://cloud.google.com/pubsub/docs/handling-failures
- RabbitMQ: a queue dead-letters a message (publishes it again to a dead letter exchange) in four cases: the consumer rejects it with `requeue` false; its TTL expires; the queue is longer than its length limit; a quorum queue returns it more times than the delivery limit. `read in docs` https://www.rabbitmq.com/docs/dlx

**How a person finds a stuck unit of work**

- SQS: use the `ApproximateNumberOfMessagesVisible` metric on the DLQ, and set a CloudWatch alarm for messages that move to the DLQ. `read in docs` https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-available-cloudwatch-metrics.html and https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-dead-letter-queues.html
- SQS: in the DLQ a person can "Examine logs for exceptions", "Analyze the contents of messages", and "Determine whether you have given your consumer sufficient time to process messages". `read in docs` https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-dead-letter-queues.html
- Google Pub/Sub: the `subscription/dead_letter_message_count` metric counts the forwarded messages. A second subscription on the dead-letter topic receives them for analysis. `read in docs` https://cloud.google.com/pubsub/docs/handling-failures
- For a message that waits but did not fail, the queue metric `ApproximateAgeOfOldestMessage` (not the DLQ) is the indicator. `read in docs` https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-available-cloudwatch-metrics.html

**Limits**

- SQS standard queues move a message that is received three or more times and not deleted to the back of the queue. `ApproximateAgeOfOldestMessage` then shows the age of the next message. Poison-pill messages "are excluded from this metric until successfully processed". `read in docs` https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-available-cloudwatch-metrics.html
- SQS: when a message moves to a DLQ, its age in the DLQ metric starts again. For standard queues the retention period still counts from the first enqueue, so the DLQ can delete the message early. `read in docs` https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-dead-letter-queues.html
- SQS: a DLQ on a FIFO queue breaks the message sequence. `read in docs` https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-dead-letter-queues.html
- RabbitMQ: if the dead letter exchange does not exist when a message must be dead-lettered, "the messages are silently dropped". By default dead-lettering has no publisher confirms, so it "is not guaranteed to be safe" in a cluster. `read in docs` https://www.rabbitmq.com/docs/dlx
- A DLQ holds the message. It does not hold the reason for the failure. The person must find the reason in logs. `inference` (from the SQS list of actions above)
- A DLQ cannot contain a message that the producer did not enqueue. `inference`
- A DLQ cannot contain a message that a consumer deleted or acknowledged before the work was complete. The broker has no signal other than the delete or the acknowledgment. `inference`

**Map to the classes** (`inference`)

| Class | Result       | Reason                                                                                                                                       |
| ----- | ------------ | -------------------------------------------------------------------------------------------------------------------------------------------- |
| C1    | finds        | A defect that makes the consumer fail on a message each time moves that message to the DLQ; a defect that acknowledges the message does not. |
| C2    | cannot touch | A message that the producer did not enqueue is in no queue.                                                                                  |
| C3    | finds        | A message that fails `maxReceiveCount` times because of the environment goes to one known location with a count metric.                      |
| C4    | cannot touch | The consumer acknowledged the message, so the broker counts the work as complete.                                                            |
| C5    | finds        | A consumer that fails each time on a branch conflict sends the message to the DLQ, but the DLQ does not record the cause.                    |
| C6    | cannot touch | The broker does not know that the content of a message is out of date.                                                                       |
| C7    | prevents     | The visibility timeout is a lease that ends without the holder, so the message becomes visible to a different consumer.                      |
| C8    | cannot touch | The dedupe decision stops the message before the queue; SQS FIFO only counts such messages.                                                  |
| C9    | cannot touch | A poll that does not run sends no message and causes no failure; only a queue-age metric shows a slow consumer.                              |
