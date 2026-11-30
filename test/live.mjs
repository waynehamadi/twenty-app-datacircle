// The app installed on a Twenty server, each function called live by every path Twenty has: its own run
// (executeOneLogicFunction), the MCP server's execute_tool, a workflow with each function a step, and the AI chat on a model.
// Run after `twenty app install`: TWENTY_API_URL, TWENTY_API_KEY (a member's token), TWENTY_AI_MODEL (none: no chat).
import { randomUUID } from 'node:crypto';

const BASE = process.env.TWENTY_API_URL;
const TOKEN = process.env.TWENTY_API_KEY;
const MODEL = process.env.TWENTY_AI_MODEL;

const PAYLOADS = {
  'datacircle-list-apis': { query: 'email finder', limit: 3 },
  'datacircle-best-plans': { slug: 'email-finder', limit: 3 },
  'datacircle-search-plans': { query: 'bright data', sort: 'price', limit: 3 },
  'datacircle-get-provider': { slug: 'Bright Data' },
};

// What each answer must hold, whichever path gave it.
const CHECKS = {
  'datacircle-list-apis': (a) => a.apis?.some((api) => api.slug === 'email-finder'),
  'datacircle-best-plans': (a) => a.slug === 'email-finder' && a.plans?.length === 3 && a.plans[0].rank === 1,
  'datacircle-search-plans': (a) => a.total > 0 && /bright data/i.test(a.plans?.[0]?.provider ?? ''),
  'datacircle-get-provider': (a) => a.slug === 'bright-data' && a.total > 0,
};

let failed = 0;
const check = (ok, what, detail) => {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${detail ? `: ${detail}` : ''}`);
  if (!ok) failed++;
};
const short = (value) => JSON.stringify(value).slice(0, 300);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function gql(path, query, variables) {
  const response = await fetch(BASE + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${TOKEN}` },
    body: JSON.stringify({ query, variables }),
  });
  const body = await response.json();
  if (body.errors) throw new Error(`${path}: ${JSON.stringify(body.errors).slice(0, 800)}`);
  return body.data;
}

async function functionIds() {
  const { findManyLogicFunctions } = await gql('/metadata', 'query { findManyLogicFunctions { id name } }');
  const ids = {};
  for (const fn of findManyLogicFunctions) if (fn.name in PAYLOADS) ids[fn.name] = fn.id;
  check(Object.keys(ids).length === 4, 'the four functions are installed', Object.keys(ids).join(', '));
  return ids;
}

async function ownRuns(ids) {
  const run = (id, payload) =>
    gql(
      '/metadata',
      'mutation($input: ExecuteOneLogicFunctionInput!) { executeOneLogicFunction(input: $input) { data status error duration } }',
      { input: { id, payload } },
    ).then((data) => data.executeOneLogicFunction);
  for (const [name, payload] of Object.entries(PAYLOADS)) {
    const result = await run(ids[name], payload);
    check(result.status === 'SUCCESS' && CHECKS[name](result.data ?? {}), `executeOneLogicFunction ${name}`, short(result.data ?? result.error));
  }
  const refused = await run(ids['datacircle-best-plans'], { slug: 'no-such-api-at-all' });
  check(
    refused.status === 'ERROR' && /app_datacircle_list_apis/.test(refused.error?.errorMessage ?? ''),
    'executeOneLogicFunction on an unknown slug fails in the API words',
    short(refused.error?.errorMessage),
  );
}

async function mcpCalls() {
  for (const [name, payload] of Object.entries(PAYLOADS)) {
    const toolName = `app_${name.replace(/[^a-z0-9]+/g, '_')}`;
    const response = await fetch(`${BASE}/mcp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', Authorization: `Bearer ${TOKEN}` },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: randomUUID(),
        method: 'tools/call',
        params: { name: 'execute_tool', arguments: { toolName, arguments: payload } },
      }),
    });
    const raw = await response.text();
    let output;
    try {
      const body = JSON.parse(raw.startsWith('event:') || raw.startsWith('data:') ? raw.split('\n').find((l) => l.startsWith('data:')).slice(5) : raw);
      output = JSON.parse(body.result.content[0].text);
    } catch {
      output = { raw: raw.slice(0, 300) };
    }
    const answer = output.result ?? output.data ?? output;
    check(output.success !== false && CHECKS[name](answer ?? {}), `MCP execute_tool ${toolName}`, short(output));
  }
}

async function workflow(ids) {
  const { createCoreWorkflow } = await gql(
    '/graphql',
    'mutation($input: CreateCoreWorkflowInput!) { createCoreWorkflow(input: $input) { id } }',
    { input: { name: `Datacircle live test ${new Date().toISOString()}` } },
  );
  const { coreWorkflowVersionsByCoreWorkflowId: versions } = await gql(
    '/graphql',
    'query($id: UUID!) { coreWorkflowVersionsByCoreWorkflowId(coreWorkflowId: $id) { id } }',
    { id: createCoreWorkflow.id },
  );
  const versionId = versions[0].id;
  await gql(
    '/graphql',
    'mutation($input: UpdateCoreWorkflowVersionTriggerInput!) { updateCoreWorkflowVersionTrigger(input: $input) { trigger } }',
    {
      input: {
        coreWorkflowVersionId: versionId,
        trigger: { name: 'Manual Trigger', type: 'MANUAL', settings: { outputSchema: {} }, nextStepIds: [], position: { x: 0, y: 0 } },
      },
    },
  );
  let parentStepId = 'trigger';
  const stepIds = {};
  for (const [i, [name, payload]] of Object.entries(PAYLOADS).entries()) {
    const id = randomUUID();
    await gql(
      '/graphql',
      'mutation($input: CreateCoreWorkflowVersionStepInput!) { createCoreWorkflowVersionStep(input: $input) { stepsDiff } }',
      {
        input: {
          coreWorkflowVersionId: versionId,
          stepType: 'LOGIC_FUNCTION',
          parentStepId,
          id,
          position: { x: 200 * (i + 1), y: 0 },
          defaultSettings: { input: { logicFunctionId: ids[name], logicFunctionInput: payload } },
        },
      },
    );
    stepIds[name] = id;
    parentStepId = id;
  }
  const { coreWorkflowVersionById: version } = await gql(
    '/graphql',
    'query($id: UUID!) { coreWorkflowVersionById(coreWorkflowVersionId: $id) { steps } }',
    { id: versionId },
  );
  check(
    version.steps.filter((step) => step.type === 'LOGIC_FUNCTION').length === 4,
    'a workflow with each function a step',
    version.steps.map((step) => step.name).join(' > '),
  );
  const { runCoreWorkflowVersion } = await gql(
    '/graphql',
    'mutation($input: RunCoreWorkflowVersionInput!) { runCoreWorkflowVersion(input: $input) { workflowRunId } }',
    { input: { coreWorkflowVersionId: versionId, payload: {} } },
  );
  let run;
  for (let attempt = 0; attempt < 120; attempt++) {
    const data = await gql('/graphql', 'query($id: UUID!) { workflowRun(filter: { id: { eq: $id } }) { status state } }', {
      id: runCoreWorkflowVersion.workflowRunId,
    });
    run = data.workflowRun;
    if (run && !['ENQUEUED', 'RUNNING', 'NOT_STARTED'].includes(run.status)) break;
    await sleep(1000);
  }
  check(run?.status === 'COMPLETED', 'the workflow run completes', run?.status);
  for (const [name, stepId] of Object.entries(stepIds)) {
    const info = run?.state?.stepInfos?.[stepId];
    check(info?.status === 'SUCCESS' && CHECKS[name](info.result ?? {}), `workflow step ${name}`, short(info?.result ?? info));
  }
}

// The chat calls a tool by its own name, or by execute_tool with the tool's name in its input (after learn_tools).
const toolOf = (part) => (part.toolName === 'execute_tool' ? part.toolInput?.toolName : part.toolName);
const ourTool = (part) => toolOf(part)?.startsWith('app_datacircle_') ?? false;

async function chat() {
  const { createChatThread } = await gql('/metadata', 'mutation { createChatThread { id } }');
  const threadId = createChatThread.id;
  const text =
    'Who is best for email finder APIs? Use the Datacircle tools and give the top 3 with what 1,000 emails cost with each.';
  const { sendChatMessage } = await gql(
    '/metadata',
    'mutation($threadId: UUID!, $text: String!, $messageId: UUID!, $modelId: String) { sendChatMessage(threadId: $threadId, text: $text, messageId: $messageId, modelId: $modelId) { messageId streamId queued } }',
    { threadId, text, messageId: randomUUID(), modelId: MODEL },
  );
  console.log('chat message sent', short(sendChatMessage));
  let messages = [];
  for (let attempt = 0; attempt < 90; attempt++) {
    await sleep(2000);
    const data = await gql(
      '/metadata',
      'query($threadId: UUID) { chatMessages(threadId: $threadId) { role turnId parts { type textContent toolName toolInput toolOutput state errorMessage } } }',
      { threadId },
    );
    messages = data.chatMessages;
    const parts = messages.filter((m) => m.role === 'assistant').flatMap((m) => m.parts);
    const used = parts.some((p) => ourTool(p) && p.toolOutput);
    const last = parts.at(-1);
    if (used && last?.type === 'text' && last.textContent) break;
    if (parts.some((p) => p.errorMessage)) break;
  }
  const parts = messages.filter((m) => m.role === 'assistant').flatMap((m) => m.parts);
  for (const part of parts.filter((p) => p.toolName)) {
    console.log(`  tool ${part.toolName} ${part.state ?? ''} input ${short(part.toolInput)} output ${short(part.toolOutput)}`);
  }
  const ours = parts.filter(ourTool);
  check(
    ours.some((p) => p.toolOutput && p.toolOutput.success !== false && !p.errorMessage),
    `the AI chat on ${MODEL} calls the Datacircle tools`,
    ours.map((p) => toolOf(p)).join(', '),
  );
  const answer = parts.filter((p) => p.type === 'text').map((p) => p.textContent).join('\n');
  console.log(`  answer: ${answer.slice(0, 1500)}`);
  check(answer.length > 0, 'the AI chat answers', parts.find((p) => p.errorMessage)?.errorMessage);
}

const ids = await functionIds();
await ownRuns(ids);
await mcpCalls();
await workflow(ids);
if (MODEL) await chat();
else console.log('SKIP the AI chat: no TWENTY_AI_MODEL');
console.log(failed === 0 ? 'ALL PASSED' : `${failed} FAILED`);
process.exit(failed === 0 ? 0 : 1);
