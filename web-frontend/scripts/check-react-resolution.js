/**
 * Fails the build early if Next.js (or styled-jsx, which it renders /404 with)
 * would load a different React than this app.
 *
 * Why: this is an npm workspace. The mobile app (React Native) and legacy backend
 * pin React 18, so the repo root holds React 18 while web-frontend uses React 19.
 * If npm hoists web-frontend's `next` or `styled-jsx` to the root, they pick up
 * React 18 and the build dies prerendering /404 with "Minified React error #31"
 * or "Cannot read properties of null (reading 'useContext')".
 *
 * Fix when this fails: make sure package-lock.json keeps
 * `web-frontend/node_modules/next` and `web-frontend/node_modules/styled-jsx`
 * (nested), with the backend's `next` and the root `react` 18 left at the root.
 */
const path = require('path');

const appDir = path.resolve(__dirname, '..');
const resolveFrom = (dir, id) => require.resolve(id, { paths: [dir] });

const appReact = resolveFrom(appDir, 'react/package.json');
const nextDir = path.dirname(resolveFrom(appDir, 'next/package.json'));
const styledJsxDir = path.dirname(resolveFrom(nextDir, 'styled-jsx/package.json'));

const problems = [];
for (const [name, dir] of [['next', nextDir], ['styled-jsx', styledJsxDir]]) {
  const r = resolveFrom(dir, 'react/package.json');
  if (r !== appReact) {
    problems.push(`${name} (${dir}) resolves react from ${path.dirname(r)} (v${require(r).version})`);
  }
}

if (problems.length) {
  console.error(
    `\n✖ React mismatch: web-frontend uses react ${require(appReact).version} from ${path.dirname(appReact)}, but\n  - ` +
      problems.join('\n  - ') +
      '\nThe /404 prerender will fail. Keep next and styled-jsx nested under web-frontend/node_modules (see scripts/check-react-resolution.js).\n'
  );
  process.exit(1);
}
console.log(`✓ next, styled-jsx and the app share react ${require(appReact).version}`);
