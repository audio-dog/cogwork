import * as NodeRuntime from "@effect/platform-node/NodeRuntime";
import * as NodeServices from "@effect/platform-node/NodeServices";
import * as Layer from "effect/Layer";

import { installProcessProfileIpc } from "../process-profile-ipc";

NodeRuntime.runMain(
  Layer.launch(Layer.effectDiscard(installProcessProfileIpc()).pipe(Layer.provide(NodeServices.layer))),
);
