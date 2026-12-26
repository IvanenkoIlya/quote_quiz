// Runs Vitest from the project folder's real path.
// VS Code can open terminals in `c:\` instead of `C:\`. Vitest then loads itself twice, once under
// each spelling, and every test fails with "Cannot read properties of undefined (reading 'config')".
import { realpathSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

process.chdir(realpathSync.native('.'))
await import(pathToFileURL(resolve('node_modules/vitest/vitest.mjs')).href)
