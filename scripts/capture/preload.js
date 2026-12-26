// Node's synchronous render() has no browser worker to decode built-ins.
// Use this once at process startup for CPU checks of fresh catalog graphs.
import { stocks, decodeStock } from "./stock121.js";
import { prepareRiso } from "../../app/src/risoStock.js";
import { layer } from "../../app/src/graph.js";
await stocks();
await prepareRiso([layer(58)], decodeStock);
import { prepareMix } from "../../app/src/mixStock.js";
import { decodeMix } from "./mixStock.js";
await prepareMix(decodeMix);
