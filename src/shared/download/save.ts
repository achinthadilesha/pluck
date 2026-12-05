/** Resolves when Chrome has finished writing the file; cancels it if asked to. */
function waitForDownload(id: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const finish = (error?: Error) => {
      chrome.downloads.onChanged.removeListener(onChanged);
      signal.removeEventListener('abort', onAbort);
      if (error) reject(error);
      else resolve();
    };
    const settle = (state: string | undefined) => {
      if (state === 'complete') finish();
      if (state === 'interrupted') finish(new Error('Chrome interrupted the download'));
    };
    const onChanged = (delta: chrome.downloads.DownloadDelta) => {
      if (delta.id === id) settle(delta.state?.current);
    };
    const onAbort = () => {
      void chrome.downloads.cancel(id);
      finish(new Error('Cancelled'));
    };

    chrome.downloads.onChanged.addListener(onChanged);
    signal.addEventListener('abort', onAbort);
    if (signal.aborted) onAbort();
    // It may have finished before the listener was added.
    void chrome.downloads.search({ id }).then(([item]) => settle(item?.state));
  });
}

/** Downloads a URL below the Downloads folder, numbering the file if the name is taken. */
export async function saveUrl(url: string, path: string, signal: AbortSignal): Promise<number> {
  signal.throwIfAborted();
  const id = await chrome.downloads.download({
    url,
    filename: path,
    conflictAction: 'uniquify',
    saveAs: false,
  });
  await waitForDownload(id, signal);
  return id;
}

/** Writes a blob to disk, releasing its URL once Chrome has finished with it. */
export async function saveFile(blob: Blob, path: string, signal: AbortSignal): Promise<number> {
  signal.throwIfAborted();
  const url = URL.createObjectURL(blob);
  try {
    return await saveUrl(url, path, signal);
  } finally {
    URL.revokeObjectURL(url);
  }
}
