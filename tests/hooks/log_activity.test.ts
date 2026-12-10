import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

// T-026: hook ghi nhật ký (repo public) phải che bí mật, email, đường dẫn máy.
const HOOK = join(process.cwd(), '.claude', 'hooks', 'log_activity.py');
const hasPython = spawnSync('python3', ['--version']).status === 0;

let base = '';
let project = '';
let home = '';
const FAKE_USER = 'fakeuser';

function run(stdin: string) {
  const res = spawnSync('python3', [HOOK], {
    input: stdin,
    encoding: 'utf8',
    env: { PATH: process.env.PATH ?? '', HOME: home, CLAUDE_PROJECT_DIR: project },
  });
  const dir = join(project, 'docs', 'dashboard', 'activity');
  const files = existsSync(dir) ? readdirSync(dir) : [];
  const lines = files.flatMap((f) => readFileSync(join(dir, f), 'utf8').split('\n').filter(Boolean));
  return { status: res.status, lines };
}

function lastRec(lines: string[]) {
  return JSON.parse(lines.at(-1) ?? '{}') as Record<string, string>;
}

function post(tool: string, tool_input: Record<string, unknown>) {
  return JSON.stringify({ hook_event_name: 'PostToolUse', tool_name: tool, tool_input, session_id: 'abcdef123456' });
}

function bashRec(command: string) {
  const { status, lines } = run(post('Bash', { command }));
  expect(status).toBe(0);
  return lastRec(lines);
}

describe.skipIf(!hasPython)('hook log_activity', () => {
  beforeAll(() => {
    base = mkdtempSync(join(tmpdir(), 'dcvg-hook-'));
    project = join(base, 'repo');
    home = join(base, 'Users', FAKE_USER);
    mkdirSync(project, { recursive: true });
    mkdirSync(home, { recursive: true });
  });
  afterAll(() => rmSync(base, { recursive: true, force: true }));

  const secrets: Array<[string, string, string]> = [
    ['x-api-key header', 'curl -H "x-api-key: FAKEKEYVALUE12345" https://example.invalid', 'FAKEKEYVALUE12345'],
    ['Authorization Basic', 'curl -H "Authorization: Basic ZmFrZXVzZXI6ZmFrZXBhc3M=" https://example.invalid', 'ZmFrZXVzZXI6ZmFrZXBhc3M'],
    ['curl -u user:pass', 'curl -u someone:FAKEPASSWORD99 https://example.invalid', 'FAKEPASSWORD99'],
    ['curl --user', 'curl --user someone:FAKEPASSWORD98 https://example.invalid', 'FAKEPASSWORD98'],
    ['sk_live', 'echo sk_live_FAKE1234567890abcd', 'FAKE1234567890abcd'],
    ['sk_test', 'echo sk_test_FAKE1234567890abcd', 'FAKE1234567890abcd'],
    ['rk_live', 'echo rk_live_FAKE1234567890abcd', 'FAKE1234567890abcd'],
    ['AIza', 'echo AIzaFAKE0123456789abcdefghijklmnopqrs', 'FAKE0123456789abcdefghijklmnopqrs'],
    ['xoxb', 'echo xoxb-0000-FAKE-slacktoken', 'FAKE-slacktoken'],
    ['xoxp', 'echo xoxp-0000-FAKE-slacktoken', 'FAKE-slacktoken'],
    ['npm_', 'echo npm_FAKE0123456789abcdefghij', 'FAKE0123456789abcdefghij'],
    ['JSON api_key', `echo '{"api_key": "FAKEJSONSECRET1"}'`, 'FAKEJSONSECRET1'],
    ['JSON token', `echo '{"token":"FAKEJSONSECRET2"}'`, 'FAKEJSONSECRET2'],
    ['JSON password', `echo '{"password": "FAKEJSONSECRET3"}'`, 'FAKEJSONSECRET3'],
  ];

  it.each(secrets)('che %s', (_name, command, leak) => {
    const rec = bashRec(command);
    expect(rec.cmd).not.toContain(leak);
    expect(rec.cmd).toContain('***');
  });

  it('không cắt đôi token chứa tên người dùng (che bí mật trước đường dẫn)', () => {
    const rec = bashRec(`echo sk_live_${FAKE_USER}TAIL1234567`);
    expect(rec.cmd).not.toContain('TAIL1234567');
    expect(rec.cmd).not.toContain(FAKE_USER);
  });

  it('che email', () => {
    const rec = bashRec('git config user.email someone@example.com');
    expect(rec.cmd).not.toContain('someone@example.com');
    expect(rec.cmd).toContain('<email>');
  });

  it('che HOME và tên người dùng trong lệnh', () => {
    const rec = bashRec(`ls ${home}/docs ${project}/src`);
    expect(rec.cmd).not.toContain(FAKE_USER);
    expect(rec.cmd).not.toContain(base);
    expect(rec.cmd).toContain('~/docs');
    expect(rec.cmd).toContain('./src');
  });

  it('Write ngoài repo không còn tên người dùng', () => {
    const { status, lines } = run(post('Write', { file_path: `${home}/.claude/x.md` }));
    expect(status).toBe(0);
    const rec = lastRec(lines);
    expect(rec.file).toBe('~/.claude/x.md');
    expect(JSON.stringify(rec)).not.toContain(FAKE_USER);
  });

  it('Write trong repo ghi đường dẫn tương đối', () => {
    const { lines } = run(post('Edit', { file_path: `${project}/src/a.ts` }));
    const rec = lastRec(lines);
    expect(rec.file).toBe('src/a.ts');
  });

  it('mọi dòng ghi ra là JSON hợp lệ', () => {
    const { lines } = run(post('Agent', { subagent_type: 'dev', description: 'x', prompt: `mail a@b.com token=FAKESECRETXYZ` }));
    expect(lines.length).toBeGreaterThan(0);
    for (const l of lines) expect(() => JSON.parse(l)).not.toThrow();
    const rec = lastRec(lines);
    expect(rec.task).not.toContain('FAKESECRETXYZ');
    expect(rec.task).not.toContain('a@b.com');
  });

  it('stdin hỏng vẫn exit 0', () => {
    expect(run('{không phải json').status).toBe(0);
    expect(run('').status).toBe(0);
  });
});
