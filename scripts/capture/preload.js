// Node's synchronous render() has no browser worker to decode built-ins.
// Use this once at process startup for CPU checks of fresh catalog graphs.
import { stocks } from "./stock121.js";
await stocks();
