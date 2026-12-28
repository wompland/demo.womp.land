import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

/** Builds this starter's code with its own two posts, so editing `content/` can't change the result. */
function buildFixture(t) {
  const site = mkdtempSync(join(tmpdir(), 'mdweb-unlisted-'));
  t.after(() => rmSync(site, { recursive: true, force: true }));
  for (const name of ['_includes', 'assets', 'lib', 'eleventy.config.js', 'package.json']) {
    cpSync(join(ROOT, name), join(site, name), { recursive: true });
  }
  symlinkSync(join(ROOT, 'node_modules'), join(site, 'node_modules'), 'junction');

  mkdirSync(join(site, 'content/_data'), { recursive: true });
  mkdirSync(join(site, 'content/posts'));
  writeFileSync(join(site, 'content/_data/site.json'), JSON.stringify({ title: 'Fixture', url: 'https://fixture.example' }));
  const post = (name, frontMatter) =>
    writeFileSync(join(site, `content/posts/${name}.md`), `---\ntitle: ${name}\ndate: '2026-01-02T10:00:00Z'\ntags: [markdown]\n${frontMatter}---\n\nWords.\n`);
  post('listed-post', '');
  post('unlisted-post', 'visibility: unlisted\n');

  execFileSync(process.execPath, [join(ROOT, 'node_modules/@11ty/eleventy/cmd.cjs'), '--quiet'], { cwd: site, timeout: 60_000 });
  return join(site, '_site');
}

test('an unlisted post has its pages but is listed nowhere', (t) => {
  const site = buildFixture(t);
  const read = (path) => readFileSync(join(site, path), 'utf8');
  assert.ok(existsSync(join(site, '2026/01/unlisted-post/index.md')));
  assert.match(read('2026/01/unlisted-post/index.html'), /<meta name="robots" content="noindex">/);
  for (const listing of ['index.md', 'feed/index.xml', 'sitemap.xml', 'llms.txt', 'tag/markdown/index.md']) {
    assert.match(read(listing), /\/listed-post/, listing);
    assert.doesNotMatch(read(listing), /unlisted-post/, listing);
  }
});
