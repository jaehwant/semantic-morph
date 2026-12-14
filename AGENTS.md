# For AI coding agents

- **Using the library in another project:** read [docs/agent-guide.md](docs/agent-guide.md). It has the install line, the four integration steps and the mistakes to avoid.
- **Changing this repository:** no build step; plain ES modules. Run `npm test`, `npm run typecheck` and, for anything the browser shows, `npm run test:browser`. Public API lives in `packages/core/src/index.js` and `packages/react/src/index.js`; keep the hand-written `.d.ts` files and `types-test/` in step with it. Comments and test names are in English. Record user-visible changes in `CHANGELOG.md`.
