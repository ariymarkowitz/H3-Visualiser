import { writeFile } from 'node:fs/promises'
import { defineConfig, type Plugin } from 'vite'
import { svelte } from '@sveltejs/vite-plugin-svelte'

// Saves what each open tab is showing, as sent by src/lib/debug.ts. Only runs in the dev server.
function viewState(): Plugin {
  const file = new URL('./.claude/view-state.json', import.meta.url)
  let tabs: { tab: string; time: string; view: unknown }[] = []
  let writing = Promise.resolve()
  return {
    name: 'view-state',
    apply: 'serve',
    configureServer(server) {
      server.ws.on('view-state', ({ tab, view }: { tab: string; view: unknown }) => {
        // The last one to change comes first.
        tabs = [{ tab, time: new Date().toISOString(), view }, ...tabs.filter(t => t.tab !== tab)].slice(0, 5)
        const text = JSON.stringify(tabs, null, 1)
        // The folder isn't in the repository, so it might not exist.
        writing = writing.then(() => writeFile(file, text)).catch(() => {})
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [svelte(), viewState()],
  base: './',
})
