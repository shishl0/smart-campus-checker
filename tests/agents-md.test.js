// Documentation drift guard: AGENTS.md must describe the real project.
import { existsSync, readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';

const url = (f) => new URL('../' + f, import.meta.url);
const read = (f) => readFileSync(url(f), 'utf8');
const agents = read('AGENTS.md');
const pkg = JSON.parse(read('package.json'));

describe('AGENTS.md matches the project files', () => {
  it('Structure lists the real files, no stale wording', () => {
    for (const f of ['app.js', 'availability.js', 'scripts/ui_check.mjs']) {
      expect(existsSync(url(f)), f).toBe(true);
      expect(agents, f).toContain('`' + f + '`');
    }
    expect(agents).not.toMatch(/before the refactoring/);
  });

  it('npm scripts exist; dev server start/stop is explained', () => {
    for (const [, s] of agents.matchAll(/npm run ([\w:-]+)/g)) expect(pkg.scripts, s).toHaveProperty(s);
    expect(agents).toMatch(/long-running|never exits/i);
    expect(agents).toMatch(/stop/i);
  });

  // Numbering of the contract: AC3 = overlap, AC4 = blocked room.
  it('AC numbering in AGENTS.md follows docs/contract.md (AC3 overlap, AC4 blocked room)', () => {
    const line = (n) => agents.split('\n').find((l) => l.trim().startsWith('- AC' + n)) ?? '';
    expect(line(3), 'AC3').toMatch(/overlap/i);
    expect(line(4), 'AC4').toMatch(/blocked/i);
    expect(line(3)).not.toMatch(/blocked/i);
    expect(line(4)).not.toMatch(/overlap/i);
  });

  it('title agrees in AGENTS.md, README.md and the page', () => {
    for (const f of ['AGENTS.md', 'README.md']) expect(read(f).split('\n')[0], f).toContain('Smart Campus');
    expect(read('index.html')).not.toMatch(/<title>[^<]*\(v\d+\)/);
  });
});
