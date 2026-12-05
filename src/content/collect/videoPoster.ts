import { renderedSize } from './dom.ts';
import { noLinks } from './links.ts';
import type { CandidateData } from './types.ts';

export function collectVideoPoster(video: HTMLVideoElement): CandidateData | null {
  if (!video.getAttribute('poster')) return null;
  return {
    url: video.poster,
    source: 'video-poster',
    displayed: renderedSize(video),
    links: noLinks(),
  };
}
