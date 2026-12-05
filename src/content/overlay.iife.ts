// Declared in the manifest: the hover button and right-click support on every page.
import { installContextMenu } from './overlay/context.ts';
import { installHover } from './overlay/hover.ts';
import { installPageFetch } from './pageFetch.ts';
import { replaceListener } from './replaceListener.ts';
import { pageVerifier } from './verifier.ts';

const verify = pageVerifier();

installPageFetch();
replaceListener('context', () => installContextMenu(verify));
replaceListener('hover', () => installHover(verify));
