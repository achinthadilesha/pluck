// All the words on the page. Privacy wording is in src/legal/.
const store = 'https://chromewebstore.google.com/detail/ccggjigcinjfckjddoaepcpbilfkjknj';

export const site = {
  name: 'Pluck',
  title: 'Pluck — Hi-Res Image Downloader for Chrome',
  description:
    'Pluck finds every image on a page at the highest resolution that exists, not the thumbnail, and saves it as PNG, JPEG or PDF. Everything runs on your computer.',
  storeUrl: store,
  themeColor: '#fb923c',
  icon: 'icon-48.png',
  logo: 'icon-48.png',
  ogImage: 'og-image.jpg',
  email: 'apps@dilesha.com',
  copyright: '© 2026 Achintha Dilesha',
  nav: [
    { label: 'Features', href: '#features' },
    { label: 'How it works', href: '#how' },
    { label: 'FAQ', href: '#faq' },
  ],
  legal: [{ label: 'Privacy policy', href: 'privacy.html' }],
  hero: {
    badge: 'Free Chrome extension',
    lines: [
      { text: 'Pages show thumbnails.', accent: false },
      { text: 'Pluck finds the originals.', accent: true },
    ],
    lead: 'Pluck lists every image on a page, looks for the largest version that exists, and saves what you pick as PNG, JPEG or PDF, one by one or all at once.',
    note: 'Runs entirely on your computer. No account, no tracking.',
    shot: 'gallery',
    alt: 'The Pluck side panel next to a travel blog. Six photos are selected, each marked HD with its original size of 1800 by 1200 pixels, and a button reads Download 6 as JPEG.',
    chips: ['HD ↑ 1800 × 1200', 'PNG · JPEG · PDF', 'Alt + Shift + P'],
  },
  stats: [
    ['$0', 'to use'],
    ['0', 'accounts to create'],
    ['0', 'images uploaded'],
    ['3', 'formats: PNG, JPEG, PDF'],
  ],
  story: {
    title: 'Three steps to the originals',
    steps: [
      {
        title: 'Open the panel',
        text: 'Click the Pluck icon or press Alt + Shift + P on any page. Images appear as they are found, including lazy-loaded ones.',
        shot: 'gallery',
        alt: 'The Pluck side panel listing the images on a page',
      },
      {
        title: 'Pick your images',
        text: 'Filter by type or size, sort, and select. Expand a card to compare the size on the page with the size you’ll download.',
        shot: 'detail',
        alt: 'Image detail comparing the size on the page with the size you download',
      },
      {
        title: 'Save',
        text: 'Choose PNG, JPEG or PDF and press download. Files land in Downloads / Pluck / site.',
        shot: 'done',
        alt: '12 images saved as a PDF, with a Show in folder button',
      },
    ],
  },
  features: {
    title: 'Everything the page hides, in one panel',
    items: [
      {
        title: 'Original resolution first',
        text: 'Checks the biggest srcset size, the full-size file behind a link, lazy-load attributes and the size rules of image CDNs such as WordPress, Shopify, Cloudinary, Unsplash and Wikimedia.',
        icon: 'M4 14v6h6M20 10V4h-6M4 20l6-6M20 4l-6 6',
      },
      {
        title: 'PNG, JPEG or PDF',
        text: 'Choose a format per download. Combine many images into one PDF at full resolution, save separate files, or bundle a large selection into a ZIP.',
        icon: 'M7 3h7l5 5v13H7zM14 3v5h5M10 14h6M10 17h6',
      },
      {
        title: 'No silent quality loss',
        text: 'When a file already is the format you chose, Pluck saves the original bytes. JPEGs go into PDFs without being re-encoded.',
        icon: 'M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6zM9 12l2 2 4-4',
      },
      {
        title: 'Hover or right-click',
        text: 'Hover any large image for a quick download button, or right-click and pick “Pluck original as”. Both work with the panel closed.',
        icon: 'M5 3l6 16 2.5-6.5L20 10z',
      },
      {
        title: 'Your file names',
        text: 'Name files with the site, number, size, original name, alt text or date, with a live preview. Optionally remove location and camera data from JPEG photos.',
        icon: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4',
      },
      {
        title: 'Private by design',
        text: 'Detection, conversion and saving all happen in your browser. Pluck never uploads your images and has no analytics.',
        icon: 'M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3',
      },
    ],
  },
  gallery: {
    title: 'Made for getting it done',
    items: [
      {
        shot: 'export-pdf',
        alt: 'Export options with PDF chosen: combine all images in one PDF, fit-to-image page size, and a file name pattern with a live preview.',
        caption: 'Export options: one PDF at full resolution',
      },
      {
        shot: 'detail',
        alt: 'Image detail: shown on the page at 256 by 171 pixels, you will download 1800 by 1200 pixels, 49 times more pixels.',
        caption: 'What the page shows versus what you get',
      },
      {
        shot: 'hover',
        alt: 'A web page with a small Pluck toolbar over one photo showing its original size and PNG, JPEG and PDF buttons.',
        caption: 'The hover button on the page',
      },
      {
        shot: 'done',
        alt: '12 images saved as a PDF in Downloads, Pluck, with a Show in folder button.',
        caption: 'Done: straight to your folder',
      },
    ],
  },
  faq: [
    [
      'Why does Pluck ask for access to all websites?',
      'It shows the hover download button on images on any site, and it fetches the full-size image files you choose to download, which are usually hosted on other domains. No page content is collected or sent anywhere.',
    ],
    [
      'Does it always find a bigger image?',
      'Only when one exists. If a page only has one version, Pluck saves that one and tells you which images had no larger version.',
    ],
    [
      'Does Pluck upload or keep my images?',
      'No. Images go from the website that hosts them straight to your Downloads folder. Pluck keeps no history and makes no requests to servers run by its developer.',
    ],
    [
      'Which formats can it read?',
      'JPEG, PNG, WebP, AVIF, GIF and SVG, plus CSS background images, inline SVG, canvas and video posters. Animated images keep their first frame when converted.',
    ],
    [
      'What are the keyboard shortcuts?',
      'Alt + Shift + P opens the panel. Alt + Shift + D downloads every visible image in your default format. You can change both in Chrome’s shortcut settings.',
    ],
  ],
  finale: {
    title: 'Get the originals, not the thumbnails',
    text: 'Add Pluck to Chrome and open it on your next page.',
  },
};

/** An address inside this site, including the /pluck base path. */
export function url(path = ''): string {
  return `${import.meta.env.BASE_URL.replace(/\/$/, '')}/${path}`;
}
