import { queue } from "../chat-queue/queue";
import { client } from "../github/client";
import { runOf } from "../runs/run";
import { rootHelper } from "../source-root";
import { thread } from "../threads/thread-fixtures";

export const chain = [runOf, rootHelper, queue, client, thread];
