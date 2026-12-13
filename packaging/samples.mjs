import {build} from 'esbuild'
import path from 'node:path'
import {pathToFileURL} from 'node:url'
const target=path.resolve('.test-output/drawings.cjs')
await build({entryPoints:['packaging/drawings.ts'],bundle:true,platform:'node',format:'cjs',target:'node22',outfile:target,loader:{'.woff':'binary','.woff2':'binary','.svg':'text','.css':'empty'}})
await import(pathToFileURL(target).href)