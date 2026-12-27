import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import test from 'node:test';
import { listen, runCli, scriptedModel, type ScriptedStep } from './scripted-model.js';

/** Notes kept on the server, each on its own numbered page, for one user whose session ends when they sign out. */
function notesApplication() {
  const notes = new Map<number, string>();
  const sessions = new Set<string>();
  let nextId = 1;
  const escape = (text: string) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;');
  const server = createServer((req, res) => {
    let body = '';
    req.on('data', (chunk) => (body += chunk));
    req.on('end', () => {
      const form = new URLSearchParams(body);
      const go = (to: string, cookie?: string) => {
        res.writeHead(303, { location: to, ...(cookie ? { 'set-cookie': cookie } : {}) });
        res.end();
      };
      const page = (html: string) => {
        res.setHeader('content-type', 'text/html');
        res.end(`<main>${html}</main>`);
      };
      const session = /session=(\w+)/.exec(req.headers.cookie ?? '')?.[1];
      if (req.url === '/login') {
        if (req.method !== 'POST')
          return page(
            '<form method="post"><label>Username<input name="u"></label><label>Password<input name="p" type="password"></label><button>Log in</button></form>',
          );
        const id = `s${sessions.size}${Date.now()}`;
        sessions.add(id);
        return go('/', `session=${id}; Path=/`);
      }
      if (!session || !sessions.has(session)) return go('/login');
      if (req.url === '/logout') {
        sessions.delete(session);
        return go('/login');
      }
      if (req.url === '/notes') {
        notes.set(nextId, form.get('title') ?? '');
        nextId += 1;
        return go('/');
      }
      const id = Number(/^\/notes\/(\d+)/.exec(req.url ?? '')?.[1]);
      if (req.url?.endsWith('/delete')) {
        notes.delete(id);
        return go('/');
      }
      if (id) {
        if (!notes.has(id)) return page('<h1>Not found</h1>');
        return page(
          `<h1>${escape(notes.get(id)!)}</h1><form method="post" action="/notes/${id}/delete"><button>Delete</button></form>`,
        );
      }
      return page(
        `<h1>Notes</h1><form method="post" action="/notes"><input name="title" aria-label="Title"><button>Add</button></form><ul>${[
          ...notes,
        ]
          .map(([key, title]) => `<li class="note"><a href="/notes/${key}">${escape(title)}</a></li>`)
          .join('')}</ul><form method="post" action="/logout"><button>Sign out</button></form>`,
      );
    });
  });
  return { server, notes };
}

const call = (name: string, input: Record<string, unknown>): ScriptedStep => ({ type: 'tool_use', name, input });
const done = (title: string) => call('flowComplete', { title, summary: title, outcome: 'as_expected' });
const addNote = (title: string) => [
  call('fill', { locator: 'role=textbox[name="Title"]', value: title }),
  call('click', { locator: 'role=button[name="Add"]' }),
];

test('flows replay, and their tests run again and again, over the records earlier runs left', async () => {
  // Below the repository so the generated suite resolves `playwright/test`.
  const directory = mkdtempSync(join(process.cwd(), '.appwalk-generated-run-'));
  const { server, notes } = notesApplication();
  const base = `http://127.0.0.1:${await listen(server)}`;
  const model = scriptedModel([
    // The record is named by its link, by its own address, and by an element every record has.
    ...addNote('Water the plants'),
    call('verifyExpectation', {
      expectationIndex: 1,
      assertion: 'visible',
      locator: 'role=link[name="Water the plants"]',
    }),
    call('verifyExpectation', { expectationIndex: 1, assertion: 'visible', locator: 'li[class~="note"]' }),
    call('click', { locator: 'a[href="/notes/1"]' }),
    call('verifyExpectation', {
      expectationIndex: 1,
      assertion: 'containsText',
      locator: 'h1',
      value: 'Water the plants',
    }),
    done('Open a new note'),
    // What it creates it deletes, so on the next run the record it had then is gone.
    ...addNote('Temporary'),
    call('click', { locator: 'a[href="/notes/2"]' }),
    call('click', { locator: 'role=button[name="Delete"]' }),
    call('verifyExpectation', { expectationIndex: 1, assertion: 'visible', locator: 'role=textbox[name="Title"]' }),
    done('Delete a new note'),
    call('click', { locator: 'role=button[name="Sign out"]' }),
    call('verifyExpectation', { expectationIndex: 1, assertion: 'visible', locator: 'role=button[name="Log in"]' }),
    done('Sign out'),
  ]);
  try {
    const { log } = await runCli(
      [
        ...['run', `${base}/`, '--provider', 'anthropic', '--model', 'test-model', '--persona', 'noah'],
        ...['--output', join(directory, 'out'), '--max-steps', '13', '--allow-destructive'],
        ...['-e', 'qa_owner_7f', '-p', 'secret-pass-42'],
      ],
      { cwd: directory, modelPort: await listen(model) },
    );
    const execution = join(directory, 'out', readdirSync(join(directory, 'out'))[0]!);
    const report = JSON.parse(readFileSync(join(execution, 'report.json'), 'utf8'));
    assert.deepEqual(
      report.runs[0].flows.map((flow: { title: string; replayConfirmed: boolean }) => [
        flow.title,
        flow.replayConfirmed,
      ]),
      [
        ['Open a new note', true],
        ['Delete a new note', true],
        ['Sign out', true],
      ],
      log,
    );
    assert.equal(notes.size, 2, 'exploration and replay each left the one note that is not deleted');

    writeFileSync(join(execution, 'package.json'), '{"type":"module"}');
    for (const run of ['first', 'second']) {
      const child = spawn(
        process.execPath,
        [join(process.cwd(), 'node_modules/playwright/cli.js'), 'test', '--reporter=line', '--workers=1'],
        { cwd: execution, env: process.env },
      );
      let output = '';
      child.stdout.on('data', (chunk) => (output += chunk));
      child.stderr.on('data', (chunk) => (output += chunk));
      const status = await new Promise((resolve) => child.on('close', resolve));
      assert.equal(status, 0, `${run} run\n${output}`);
    }
    assert.equal(new Set(notes.values()).size, 4, 'every run named its note anew');
  } finally {
    server.closeAllConnections();
    model.closeAllConnections();
    server.close();
    model.close();
    rmSync(directory, { recursive: true, force: true });
  }
});
