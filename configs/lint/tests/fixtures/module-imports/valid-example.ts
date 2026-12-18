import { store } from "../sqlite/store";
import { thread } from "../threads/thread";
import { local } from "./local";

export const chain = [thread, store, local];
