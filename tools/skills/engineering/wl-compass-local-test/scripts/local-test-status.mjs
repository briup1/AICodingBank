#!/usr/bin/env node
/**
 * Machine-readable Compass local environment inventory.
 * Read-only: never stops, starts, or mutates a process.
 */
import { execFileSync } from 'node:child_process'
import process from 'node:process'

const args = process.argv.slice(2)
const getArg = name => {
  const i = args.indexOf(name)
  return i >= 0 ? args[i + 1] : undefined
}
const worktree = getArg('--worktree') || process.cwd()
const stateDir = getArg('--state') || process.env.COMPASS_LOCAL_TEST_HOME || ''
const ports = [
  { port: 18080, role: 'backend', required: true },
  { port: 18081, role: 'auth-proxy', required: true },
  { port: 9967, role: 'agents-web', required: true },
  { port: 8010, role: 'assist-bot', required: false }
]

const run = (command, commandArgs) => {
  try {
    return execFileSync(command, commandArgs, { encoding: 'utf8', timeout: 5000 }).trim()
  } catch {
    return ''
  }
}
const listeners = port => {
  const raw = run('lsof', ['-nP', '-iTCP:' + port, '-sTCP:LISTEN', '-Fpctn'])
  const rows = []
  let current = null
  for (const line of raw.split('\n')) {
    if (line.startsWith('p')) {
      current = { pid: Number(line.slice(1)), command: '', address: '' }
      rows.push(current)
    } else if (current && line.startsWith('c')) current.command = line.slice(1)
    else if (current && line.startsWith('n')) current.address = line.slice(1)
  }
  return rows.map(row => {
    const commandLine = run('ps', ['-p', String(row.pid), '-o', 'command='])
    const cwdRaw = run('lsof', ['-a', '-p', String(row.pid), '-d', 'cwd', '-Fn'])
    const cwd = cwdRaw.split('\n').find(line => line.startsWith('n'))?.slice(1) || ''
    const fullCommand = commandLine || row.command
    const inferredRole = /compass-backend-service\.jar/.test(fullCommand)
      ? 'backend'
      : /local-auth-proxy\.mjs/.test(fullCommand)
        ? 'auth-proxy'
        : /vite/.test(fullCommand) || /wl-local/.test(fullCommand)
          ? 'agents-web'
          : /assist-bot|main:app/.test(fullCommand)
            ? 'assist-bot'
            : 'unknown'
    const pathOwned = value => value === worktree || value.startsWith(worktree + '/')
    const stateProxyPid = stateDir
      ? run('cat', [stateDir + '/_auth-proxy/local-auth-proxy.pid'])
      : ''
    const ownedByWorktree = pathOwned(cwd) || pathOwned(fullCommand) || (
      inferredRole === 'auth-proxy' && stateProxyPid === String(row.pid)
    )
    return {
      pid: row.pid,
      command: fullCommand.slice(0, 240),
      cwd,
      inferredRole,
      ownedByWorktree
    }
  })
}

const httpCheck = async (url, checkBody = null) => {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(2500) })
    let body = null
    if (checkBody) {
      body = await response.json()
      if (!checkBody(body)) return { http: response.status, ready: false }
    }
    return { http: response.status, ready: response.ok }
  } catch {
    return { http: null, ready: false }
  }
}

const main = async () => {
  const inventory = ports.map(item => ({
    ...item,
    listeners: listeners(item.port)
  }))
  const checks = {
    backend: await httpCheck('http://127.0.0.1:18080/actuator/health'),
    authProxy: await httpCheck(
      'http://127.0.0.1:18081/api/v1/agreement/gate-status?lang=zh-CN',
      body => body?.code === 200 && body?.data && typeof body.data === 'object'
    ),
    agentsWeb: await httpCheck('http://127.0.0.1:9967/query')
  }
  const required = inventory.filter(item => item.required)
  const foreign = required.flatMap(item => item.listeners.filter(listener => !listener.ownedByWorktree))
  const missing = required.filter(item => item.listeners.length === 0)
  const broken = required.filter(item => item.listeners.length > 0 && !checks[item.role === 'auth-proxy' ? 'authProxy' : item.role === 'agents-web' ? 'agentsWeb' : 'backend'].ready)
  const allOwned = required.every(item => item.listeners.every(listener => listener.ownedByWorktree))
  let action = 'start'
  let reason = 'required Compass ports are free'
  if (foreign.length) {
    action = 'stop-and-report'
    reason = 'a required port is owned by another or unknown process'
  } else if (broken.length) {
    action = 'inspect'
    reason = 'a required listener exists but its readiness check failed'
  } else if (missing.length && required.some(item => item.listeners.length > 0)) {
    action = 'repair-missing'
    reason = 'the current worktree has a partial environment'
  } else if (!missing.length && allOwned) {
    action = 'reuse'
    reason = 'all required listeners belong to this worktree and readiness checks pass'
  }
  const result = {
    schema: 'compass-local-status/v1',
    readOnly: true,
    worktree,
    action,
    reason,
    checks,
    ports: inventory
  }
  console.log(JSON.stringify(result, null, 2))
  process.exitCode = action === 'stop-and-report' ? 2 : 0
}

main().catch(error => {
  console.error(JSON.stringify({ schema: 'compass-local-status/v1', readOnly: true, action: 'inspect', reason: error.message }))
  process.exitCode = 1
})
