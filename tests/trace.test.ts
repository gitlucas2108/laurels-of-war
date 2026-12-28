import { it } from 'vitest';
declare const process: { env: Record<string, string | undefined> };
import { trace } from './trace';
it.runIf(process.env.TRACE)('acompanhamento', () => {
  trace('equites', 'hastati', 40, false, 32); trace('equites', 'hastati', 40, true, 32); trace('gauls', 'hastati', 40, false, 80, 8); trace('hastati', 'libyans', 40, false, 120, 12);
});
