import fs from 'node:fs'
import path from 'node:path'
import ts from 'typescript'

const root = path.resolve('src')
const files = fs.readdirSync(root).filter(name => /\.tsx?$/.test(name))
const errors = []

for (const name of files) {
  const file = path.join(root, name)
  const source = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, name.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
  const visit = (node) => {
    if (ts.isDebuggerStatement(node)) errors.push(`${name}: debugger statement`)
    if (node.kind === ts.SyntaxKind.AnyKeyword) errors.push(`${name}: explicit any type`)
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) && ts.isIdentifier(node.expression.expression) && node.expression.expression.text === 'console') errors.push(`${name}: console call`)
    ts.forEachChild(node, visit)
  }
  visit(source)
}

if (errors.length) {
  console.error(errors.join('\n'))
  process.exit(1)
}
console.log(`Linted ${files.length} source files (debugger, explicit any, console calls).`)
