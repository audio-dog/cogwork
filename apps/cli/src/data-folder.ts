import * as os from "node:os";

import { resolveDataFolder } from "@cogwork/contracts";

export const dataFolder = resolveDataFolder(os.homedir());
