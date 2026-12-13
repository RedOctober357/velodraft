// Exercise browser-side geometry without needing a display.
import {build} from 'esbuild'
import {pathToFileURL} from 'node:url'
import path from 'node:path'
const out='.test-output/measurements.mjs'
await build({entryPoints:['tests/measurements.ts'],platform:'node',target:'node22',bundle:true,format:'esm',loader:{'.woff':'binary'},outfile:out,banner:{js:'import {createRequire as mk} from "node:module";const require=mk(import.meta.url)'}})
await import(pathToFileURL(path.resolve(out)).href)

