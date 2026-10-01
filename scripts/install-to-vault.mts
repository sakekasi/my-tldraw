import path from "path"
import fs from "fs"
import { execFileSync } from "child_process"

const defaultVault = '/Users/sakekasi/second-brain/the-system'

const vaultArg = process.argv.find(arg => arg.startsWith('--vault='))?.split('=')[1]
const vault = path.resolve(vaultArg || process.env.OBSIDIAN_VAULT || defaultVault)
const obsidianDirectory = path.join(vault, '.obsidian')

if (!fs.existsSync(obsidianDirectory)) {
  console.error(`Not an Obsidian vault (missing ${obsidianDirectory})`)
  console.error('Pass --vault=<path> or set OBSIDIAN_VAULT')
  process.exit(1)
}

const pluginDirectory = path.join(obsidianDirectory, 'plugins', 'my-tldraw')

execFileSync(
  'tsx',
  [path.join(import.meta.dirname, 'package.mts'), `--out-dir=${pluginDirectory}`],
  { stdio: 'inherit' }
)

console.log(`Installed to ${pluginDirectory}. Reload the plugin in Obsidian; other devices pick it up after sync.`)
