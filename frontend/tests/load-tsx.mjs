/**
 * Loads the app's .ts/.tsx modules in plain Node, using the TypeScript compiler
 * that is already a devDependency. Supports the `@/` alias and relative imports.
 */
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const nodeRequire = createRequire(import.meta.url)
const cache = new Map()

function resolveLocal(base) {
  const candidates = [base, `${base}.ts`, `${base}.tsx`, `${base}/index.ts`, `${base}/index.tsx`]
  const file = candidates.find((candidate) => /\.tsx?$/.test(candidate) && existsSync(candidate))
  if (!file) throw new Error(`Cannot resolve ${base}`)
  return file
}

function loadFile(file) {
  if (cache.has(file)) return cache.get(file).exports

  const { outputText } = ts.transpileModule(readFileSync(file, 'utf8'), {
    fileName: file,
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX,
      esModuleInterop: true,
    },
  })
  const localRequire = (id) => {
    if (id.startsWith('@/')) return loadFile(resolveLocal(path.join(ROOT, id.slice(2))))
    if (id.startsWith('.')) return loadFile(resolveLocal(path.resolve(path.dirname(file), id)))
    return nodeRequire(id)
  }

  const module = { exports: {} }
  cache.set(file, module)
  new Function('require', 'module', 'exports', outputText)(localRequire, module, module.exports)
  return module.exports
}

/** `load('@/components/ui/button')` returns that module's exports. */
export function load(id) {
  return loadFile(resolveLocal(path.join(ROOT, id.replace(/^@\//, ''))))
}
