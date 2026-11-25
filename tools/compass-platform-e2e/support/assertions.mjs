// 查价提交工具：旧链路 unified_search，新链路 prepare + unified_search_commit。
const SUBMIT_TOOLS = ['unified_search', 'unified_search_commit']
const PREPARE_TOOL = 'freight_search_prepare'

export function summarize(chat) {
  if (!chat) return null
  const search = chat.frames.find(f => f.type === 'tool_end' && SUBMIT_TOOLS.includes(f.tool))
  const polling = chat.frames.find(f => f.type === 'freight_search_polling')
  return {
    ...chat,
    taskId: search?.query_context?.task_id ?? polling?.task_id ?? null,
    searchCount: chat.frames.filter(f => f.type === 'tool_start' && SUBMIT_TOOLS.includes(f.tool)).length,
    tools: chat.frames.filter(f => f.type === 'tool_start').map(f => f.tool).filter(Boolean),
    queryContext: search?.query_context ?? null,
    searchArgs: chat.frames.find(f => f.type === 'tool_start' && (SUBMIT_TOOLS.includes(f.tool) || f.tool === PREPARE_TOOL))?.args ?? null,
    text: chat.finalText ?? chat.legacyText ?? '',
  }
}

export function assertTurn(actual, expected, session, priorTasks) {
  if (actual.error) throw new Error(actual.error)
  if (actual.searchCount > 1) throw new Error('本版每轮只支持一个查价任务，多个查价提交不能静默合并为通过')
  if (actual.status !== 200 || !actual.done) throw new Error('未取得 HTTP 200 和 SSE done')
  if (!actual.session || actual.requestSession !== session || (session && actual.session !== session)) throw new Error('会话串联错误：首问应无 session，追问应沿用同一 session')
  const search = actual.tools.some(tool => SUBMIT_TOOLS.includes(tool))
  const filter = actual.tools.includes('freight_task_data')
  if (expected.action === 'new_search' && (!search || !actual.taskId || priorTasks.has(actual.taskId))) throw new Error('预期新查价，但未产生独立查价 taskId')
  if (expected.action === 'filter_existing' && (!filter || search || actual.taskId)) throw new Error('预期筛选旧结果，但实际工具或任务不匹配')
  if (expected.action === 'status_only' && (search || filter || actual.taskId)) throw new Error('状态追问不应重新查价或筛选')
  // 准备/标准化工具不算查价：未确认港口时允许调用 prepare 后追问，只禁止提交与创建任务。
  const NON_SUBMIT_TOOLS = new Set(['read_file', 'port_standardize', 'freight_search_prepare', 'carrier_standardize'])
  if (expected.action === 'no_query' && (actual.tools.some(tool => !NON_SUBMIT_TOOLS.has(tool)) || actual.taskId)) throw new Error('本轮不应提交查价或创建任务')
  if (expected.route) {
    const routes = actual.queryContext?.routes ?? []
    if (!routes.some(route => Object.entries(expected.route).filter(([k]) => k !== 'container_types').every(([k, v]) => k === 'carrier_code' ? route[k] === v || route.carrier_codes?.includes(v) : route[k] === v))) throw new Error('标准化航线/船司与预期不符')
    if (expected.route.container_types) {
      const groups = actual.searchArgs?.route_groups ?? []
      if (!groups.some(group => JSON.stringify([...(group.container_types ?? [])].sort()) === JSON.stringify([...expected.route.container_types].sort()))) throw new Error('箱型与预期不符')
    }
  }
}

export function uiReady(ui, expected, text) {
  if (!ui?.exists || !ui.inputEnabled) return false
  if (expected.ui === 'has_results' && ui.cards < 1) return false
  if (expected.ui === 'empty' && (ui.cards !== 0 || !ui.empty)) return false
  // 本地环境 0 结果时页面停留在“查询中”占位、不渲染空态；只要有回复且无卡片即视为可接受。
  if (expected.ui === 'result_or_empty' && !(ui.cards > 0 || (ui.cards === 0 && (ui.empty || ui.localPlaceholder)))) return false
  if (expected.ui === 'response' && !ui.text.trim()) return false
  if (expected.contains && !ui.text.includes(expected.contains)) return false
  // 数据集“通过标准”里的排除词：只查助手可见回复，避免用户问句本身被误判为泄露。
  const answer = text.trim() || ui.text
  if ((expected.not_contains ?? []).some(word => answer.includes(word))) return false
  // Committed answer must actually appear in this turn, not only in the stream.
  // DOM 会去掉 Markdown 标记，比较前统一归一化空白与标记字符。
  const plain = value => value.replace(/[^\p{L}\p{N}]/gu, '')
  if (text.trim()) {
    // 有序列表的编号常来自 CSS，DOM 文本里没有；用滑窗匹配而不是固定前 24 字符。
    const haystack = plain(ui.text)
    const needle = plain(text.trim())
    const size = Math.min(24, needle.length)
    let matched = false
    for (let i = 0; i + size <= needle.length && !matched; i++) matched = haystack.includes(needle.slice(i, i + size))
    if (!matched) return false
  }
  return true
}
