type PluckWindow = Window & { pluckDisposers?: Map<string, () => void> };

/**
 * Page scripts can be injected more than once into the same world. This runs `install`,
 * first undoing what an earlier copy installed under the same name.
 */
export function replaceListener(name: string, install: () => () => void): void {
  const disposers = ((window as PluckWindow).pluckDisposers ??= new Map());
  try {
    disposers.get(name)?.();
  } catch {
    // The earlier copy belonged to an extension instance that has since been reloaded.
  }
  disposers.set(name, install());
}
