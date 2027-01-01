import { execFileSync, execSync, type ExecSyncOptions } from 'node:child_process'

/**
 * Runs npm or pnpm. On Windows they are .cmd files, which Node only starts through a shell, and
 * there a path with a space needs quotes.
 */
export function run(command: 'npm' | 'pnpm', args: string[], options: ExecSyncOptions) {
  if (process.platform !== 'win32') return execFileSync(command, args, options)
  return execSync([command, ...args.map((arg) => `"${arg}"`)].join(' '), options)
}
