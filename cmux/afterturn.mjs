import { createServer } from "node:http"
import { readFile } from "node:fs/promises"
import { fileURLToPath } from "node:url"
import { execFile } from "node:child_process"
import { promisify } from "node:util"
import { randomUUID } from "node:crypto"
import { setTimeout as delay } from "node:timers/promises"
import { changes, selectTab, snapshot } from "./source.mjs"
import preview from "./web/preview.cjs"

const command = process.argv[2] ?? "preview"
const isolated = command === "preview"
const port = Number(process.env.AFTERTURN_PORT || (isolated ? 47933 : 47932))
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw Error("Invalid AFTERTURN_PORT")
const host = "127.0.0.1"
const address = host + ":" + port
const origin = "http://" + address
const run = promisify(execFile)
const cli = process.env.AFTERTURN_CMUX || "cmux"
const root = fileURLToPath(new URL("../", import.meta.url))
const files = new Map([
  ["/", ["index.html", "text/html"]],
  ["/board.js", ["board.js", "text/javascript"]],
  ["/preview.cjs", ["preview.cjs", "text/javascript"]],
  ["/style.css", ["style.css", "text/css"]]
])

async function status() {
  const live = await snapshot()
  const agents = live.entries.filter(e => e.type === "agent")
  console.log(JSON.stringify({
    workspaces: live.workspaces, agents: agents.length, terminals: live.entries.length - agents.length,
    running: agents.filter(e => e.status === "running" && !e.pending && !e.paused).length,
    pending: agents.filter(e => e.pending || e.paused).length,
    unknown: agents.filter(e => e.status === "unknown").length, issues: live.issues
  }, null, 2))
}

async function open() {
  const { stdout } = await run(cli, ["agents", "snapshot"], { maxBuffer: 12 * 1024 * 1024 })
  const tree = JSON.parse(stdout)
  const existing = tree.browsers.find(b => b.url === origin + "/" && b.tab_id)
  const available = async () => {
    try {
      const res = await fetch(origin + "/health", { signal: AbortSignal.timeout(700), redirect: "error" })
      if (res.headers.get("x-afterturn") !== "cmux-v1") throw Error("Port in use")
      return true
    } catch (err) {
      if (err.cause?.code === "ECONNREFUSED") return false
      throw err
    }
  }
  const alive = await available()
  if (existing && alive) {
    await selectTab(existing.tab_id)
    console.log("Afterturn · " + origin)
    return
  }
  const args = ["--json", "workspace", "create", "--name", "Afterturn"]
  if (alive) args.push("--empty")
  else args.push("--cwd", root, "--", process.execPath, fileURLToPath(import.meta.url), "serve")
  const created = JSON.parse((await run(cli, args)).stdout)
  const result = created.result ?? created.value ?? created
  let workspace = result.workspace?.id ?? result.workspace_id ?? result.created?.workspace?.id
  if (!workspace) {
    const updated = JSON.parse((await run(cli, ["agents", "snapshot"], { maxBuffer: 12 * 1024 * 1024 })).stdout)
    const known = new Set(tree.workspaces.map(w => w.id))
    const added = updated.workspaces.filter(w => w.name === "Afterturn" && !known.has(w.id))
    if (added.length === 1) workspace = added[0].id
  }
  if (!workspace) throw Error("Could not resolve the new workspace")
  for (let i = 0; i < 40 && !await available(); i++) await delay(250)
  if (!await available()) throw Error("Check the Afterturn terminal in cmux")
  await run(cli, ["browser", "open", origin + "/", "--workspace", workspace, "--name", "Afterturn"])
  console.log("Afterturn · " + origin + " · cmux://workspace/" + workspace)
}

function serve() {
  const listeners = new Set()
  let controller, last, loading
  async function watch() {
    if (controller) return
    controller = new AbortController()
    let cursor
    try {
      while (listeners.size) {
        const result = await changes(cursor, controller.signal)
        cursor = result.next_after
        if (result.events?.length) {
          last = null
          for (const stream of listeners) stream.write("data: refresh\n\n")
        } else {
          for (const stream of listeners) stream.write(": heartbeat\n\n")
        }
        await delay(900)
      }
    } catch {
      if (!controller.signal.aborted) {
        for (const stream of listeners) stream.write("data: polling\n\n")
        await delay(20000)
      }
    } finally {
      controller = null
      if (listeners.size) void watch()
    }
  }
  async function read() {
    if (isolated) return preview()
    if (last && Date.now() - last.time < 900) return last
    if (!loading) loading = snapshot().then(s => last = s).finally(() => { loading = null })
    return loading
  }
  const nonce = randomUUID()
  const server = createServer(async (req, res) => {
    res.setHeader("Cache-Control", "no-store")
    res.setHeader("Content-Security-Policy", "default-src 'none'; connect-src 'self'; script-src 'self'; style-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'")
    res.setHeader("X-Content-Type-Options", "nosniff")
    res.setHeader("Referrer-Policy", "no-referrer")
    res.setHeader("Cross-Origin-Resource-Policy", "same-origin")
    const fail = code => res.writeHead(code).end()
    if (req.headers.host !== address || (req.headers.origin && req.headers.origin !== origin)) return fail(403)
    if (req.headers["sec-fetch-site"] === "cross-site" && req.url !== "/") return fail(403)
    try {
      if (["GET", "HEAD"].includes(req.method) && req.url === "/health") {
        return res.writeHead(200, { "X-Afterturn": isolated ? "preview" : "cmux-v1" }).end("ok")
      }
      if (req.method === "GET" && files.has(req.url)) {
        const [file, mime] = files.get(req.url)
        const data = await readFile(new URL("web/" + file, import.meta.url), "utf8")
        return res.writeHead(200, { "Content-Type": mime + "; charset=utf-8" }).end(data.replace("AFTERTURN_NONCE", nonce))
      }
      if (!isolated && req.method === "GET" && req.url === "/events") {
        if (req.headers["sec-fetch-site"] !== "same-origin") return fail(403)
        res.writeHead(200, { "Content-Type": "text/event-stream", Connection: "keep-alive" })
        res.write(": ready\n\n")
        listeners.add(res)
        res.on("close", () => {
          listeners.delete(res)
          if (!listeners.size) controller?.abort()
        })
        void watch()
        return
      }
      if (req.headers["x-afterturn"] !== nonce) return fail(403)
      if (req.method === "GET" && req.url === "/snapshot") {
        const data = await read()
        return res.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify(data))
      }
      if (!isolated && req.method === "POST" && req.url === "/select" && req.headers.origin === origin) {
        const target = req.headers["x-afterturn-tab"]
        if (!(await read()).entries.some(e => e.tab === target)) return fail(404)
        await selectTab(target)
        return res.writeHead(204).end()
      }
      return fail(404)
    } catch {
      return fail(503)
    }
  })
  server.once("error", () => {
    console.error("Cannot listen on " + address + ". Set AFTERTURN_PORT to a free local port.")
    process.exitCode = 1
  })
  server.listen(port, host, () => console.log("Afterturn · " + (isolated ? "preview" : "cmux") + " · " + origin + " · Ctrl+C to stop"))
}

try {
  switch (command) {
    case "preview": serve(); break
    case "serve": serve(); break
    case "open": await open(); break
    case "status": await status(); break
    default: throw Error()
  }
} catch (error) {
  console.error(error.cmd ? "cmux unavailable or command failed" : error.message || "Usage: node cmux/afterturn.mjs [preview|open|serve|status]")
  process.exitCode = 1
}
