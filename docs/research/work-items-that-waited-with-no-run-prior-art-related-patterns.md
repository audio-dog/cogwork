# Prior art: two related patterns

Part of [Work items that waited with no Run: prior art](./work-items-that-waited-with-no-run-prior-art.md).

Read date: 2026-12-14. This file records facts. It is not a design for Cogwork. Each claim has a label
(`read in docs`, `read in source`, or `inference`) and its source. The classes C1 to C9 are in the
[prior art index](./work-items-that-waited-with-no-run-prior-art.md).

**Transactional outbox, and at-least-once delivery with idempotent consumers**

- Problem: a service must update its database and send a message as one atomic operation, and a distributed transaction (2PC) is not an option. Solution: the service writes the message into an outbox table in the same database transaction, and a separate message relay sends the outbox messages to the broker. `read in docs` https://microservices.io/patterns/data/transactional-outbox.html
- "The Message relay might publish a message more than once", so "a message consumer must be idempotent, perhaps by tracking the IDs of the messages that it has already processed". `read in docs` https://microservices.io/patterns/data/transactional-outbox.html
- Idempotent consumer: the handler inserts the message ID into a `PROCESSED_MESSAGES` table in its transaction. The primary key makes the insert fail for a message that was processed. `read in docs` https://microservices.io/patterns/communication-style/idempotent-consumer.html
- The outbox makes sure that a recorded decision becomes a message. It does not help when the decision itself was not made. `inference`
- A processed-ID table is correct for a message that is delivered again. It is not correct as the only test for a condition that occurs again with an equal ID (class C8). `inference`

**Lease with fencing token and heartbeat**

- Chubby: a session has a lease that the master extends when it answers a KeepAlive RPC (default extension 12 s). The handles and locks of the client stay valid while the session is valid. `read in docs` (paper, OSDI 2006) https://static.googleusercontent.com/media/research.google.com/en//archive/chubby-osdi06.pdf
- Chubby: a process that holds a lock can send a request and then fail; a different process can take the lock before the request arrives. A lock holder can request a sequencer: a byte string with the lock name, the mode, and the lock generation number. The server that receives it must check that it is still valid and reject the request if not. `read in docs` (paper) https://static.googleusercontent.com/media/research.google.com/en//archive/chubby-osdi06.pdf
- Chubby: if a lock becomes free because the holder failed, the lock server prevents other clients from taking it for the lock-delay (maximum one minute). The paper calls this "imperfect". `read in docs` (paper) https://static.googleusercontent.com/media/research.google.com/en//archive/chubby-osdi06.pdf
- Kleppmann: a lock must have a timeout (a lease), or "a crashed client could end up holding a lock forever". But a client can pause for longer than the lease and then write. The correction is a fencing token: a number that increases each time a client gets the lock. The storage server rejects a write with a token lower than one it has seen. `read in docs` (article by Martin Kleppmann) https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html
- Kleppmann: fencing "requires the storage server to take an active role in checking tokens". `read in docs` https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html
- The Kubernetes leader election library has a lease with renewal and has no fencing (see item 1). `read in source` https://github.com/kubernetes/client-go/blob/master/tools/leaderelection/leaderelection.go
- SQS visibility timeout with `ChangeMessageVisibility` and the Temporal Heartbeat Timeout are the same idea: a lease that ends unless the holder renews it (see items 2 and 3). `inference`
