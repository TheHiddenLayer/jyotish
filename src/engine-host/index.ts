/**
 * Entry of an engine host, a utility process forked by src/main/engineHost.ts (built to out/main/engine-host/index.js,
 * electron.vite.config.ts). The logic is in ./utility.ts.
 */
import { runUtilityHost } from './utility'

runUtilityHost(__dirname)
