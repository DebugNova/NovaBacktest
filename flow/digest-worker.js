// Calculates the short form of a day in its own thread, so the recorder is never held up.
import { parentPort, workerData } from 'node:worker_threads';
import { readDay } from './tradelog.js';
import { digest } from '../public/js/flow/calc/digest.js';
const out = digest(readDay(workerData.symbol, workerData.day)); parentPort.postMessage(out, [out.buffer]);
