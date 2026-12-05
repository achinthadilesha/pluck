import { describe, expect, it } from 'vitest';
import { REWRITERS, cdnCandidates, isCdnUrl } from '../../src/content/resolvers/cdn/index.ts';

/** [rewriter, URL as a page shows it, guesses for the original, best first] */
type Fixture = [string, string, string[]];

const FIXTURES: Fixture[] = [
  [
    'wordpress',
    'https://blog.example.com/wp-content/uploads/2024/05/harbour-1024x683.jpg',
    ['https://blog.example.com/wp-content/uploads/2024/05/harbour.jpg'],
  ],
  [
    'wordpress',
    'https://i0.wp.com/blog.example.com/wp-content/uploads/2023/11/cat-300x200.png?resize=300%2C200&ssl=1',
    [
      'https://i0.wp.com/blog.example.com/wp-content/uploads/2023/11/cat.png?ssl=1',
      'https://i0.wp.com/blog.example.com/wp-content/uploads/2023/11/cat-300x200.png?ssl=1',
    ],
  ],
  [
    'wordpress',
    'https://studio.files.wordpress.com/2022/03/poster.jpg?w=600&fit=600%2C900',
    ['https://studio.files.wordpress.com/2022/03/poster.jpg'],
  ],
  [
    'shopify',
    'https://cdn.shopify.com/s/files/1/0262/4071/2726/products/mug_800x.jpg?v=1633024800',
    ['https://cdn.shopify.com/s/files/1/0262/4071/2726/products/mug.jpg?v=1633024800'],
  ],
  [
    'shopify',
    'https://cdn.shopify.com/s/files/1/0070/7032/files/chair_600x600_crop_center@2x.png',
    ['https://cdn.shopify.com/s/files/1/0070/7032/files/chair.png'],
  ],
  [
    'shopify',
    'https://shop.example.com/cdn/shop/files/lamp.webp?v=171&width=533',
    ['https://shop.example.com/cdn/shop/files/lamp.webp?v=171'],
  ],
  [
    'cloudinary',
    'https://res.cloudinary.com/demo/image/upload/w_300,h_200,c_fill,q_auto/sample.jpg',
    ['https://res.cloudinary.com/demo/image/upload/sample.jpg'],
  ],
  [
    'cloudinary',
    'https://res.cloudinary.com/demo/image/upload/c_scale,w_500/f_auto,q_auto/v1690000000/travel/lake.jpg',
    ['https://res.cloudinary.com/demo/image/upload/v1690000000/travel/lake.jpg'],
  ],
  [
    'cloudinary',
    'https://res.cloudinary.com/acme/image/upload/dpr_2.0,w_640/my_folder/t_shirts/red.png',
    ['https://res.cloudinary.com/acme/image/upload/my_folder/t_shirts/red.png'],
  ],
  [
    'imgix',
    'https://images.unsplash.com/photo-1501785888041-af3ef285b470?ixlib=rb-4.0.3&w=640&q=80&fit=crop&crop=entropy',
    ['https://images.unsplash.com/photo-1501785888041-af3ef285b470?ixlib=rb-4.0.3&q=100'],
  ],
  [
    'imgix',
    'https://acme.imgix.net/products/desk.jpg?w=400&h=300&dpr=2&auto=format',
    ['https://acme.imgix.net/products/desk.jpg?auto=format&q=100'],
  ],
  [
    'imgix',
    'https://plus.unsplash.com/premium_photo-166?q=60&w=1000',
    ['https://plus.unsplash.com/premium_photo-166?q=100'],
  ],
  [
    'twitter',
    'https://pbs.twimg.com/media/GAbc123XYZ?format=jpg&name=small',
    ['https://pbs.twimg.com/media/GAbc123XYZ?format=jpg&name=orig'],
  ],
  [
    'twitter',
    'https://pbs.twimg.com/media/FxYz9.png?name=360x360',
    ['https://pbs.twimg.com/media/FxYz9.png?name=orig'],
  ],
  [
    'twitter',
    'https://pbs.twimg.com/media/DqRs77.jpg:large',
    ['https://pbs.twimg.com/media/DqRs77.jpg:orig'],
  ],
  [
    'pinterest',
    'https://i.pinimg.com/236x/ab/cd/ef/abcdef0123456789.jpg',
    [
      'https://i.pinimg.com/originals/ab/cd/ef/abcdef0123456789.jpg',
      'https://i.pinimg.com/originals/ab/cd/ef/abcdef0123456789.png',
    ],
  ],
  [
    'pinterest',
    'https://i.pinimg.com/736x/12/34/56/123456.jpg',
    [
      'https://i.pinimg.com/originals/12/34/56/123456.jpg',
      'https://i.pinimg.com/originals/12/34/56/123456.png',
    ],
  ],
  [
    'pinterest',
    'https://i.pinimg.com/75x75_RS/9a/8b/7c/9a8b7c.png',
    ['https://i.pinimg.com/originals/9a/8b/7c/9a8b7c.png'],
  ],
  [
    'wikimedia',
    'https://upload.wikimedia.org/wikipedia/commons/thumb/a/a8/Tour_Eiffel.jpg/320px-Tour_Eiffel.jpg',
    ['https://upload.wikimedia.org/wikipedia/commons/a/a8/Tour_Eiffel.jpg'],
  ],
  [
    'wikimedia',
    'https://upload.wikimedia.org/wikipedia/commons/thumb/4/4f/Globe.svg/640px-Globe.svg.png',
    ['https://upload.wikimedia.org/wikipedia/commons/4/4f/Globe.svg'],
  ],
  [
    'wikimedia',
    'https://upload.wikimedia.org/wikipedia/en/thumb/9/9f/Map_%28old%29.png/220px-Map_%28old%29.png',
    ['https://upload.wikimedia.org/wikipedia/en/9/9f/Map_%28old%29.png'],
  ],
  [
    'wikimedia',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/9/98/Quokka_Selfie.jpg/500px-Quokka_Selfie.jpg?utm_source=en.wikipedia.org&utm_medium=image',
    ['https://upload.wikimedia.org/wikipedia/commons/9/98/Quokka_Selfie.jpg'],
  ],
  [
    'google',
    'https://lh3.googleusercontent.com/a-/AOh14GhT4x=s96-c',
    ['https://lh3.googleusercontent.com/a-/AOh14GhT4x=s0'],
  ],
  [
    'google',
    'https://lh5.googleusercontent.com/p/AF1QipNabc=w408-h306-k-no',
    ['https://lh5.googleusercontent.com/p/AF1QipNabc=s0'],
  ],
  ['google', 'https://yt3.ggpht.com/ytc/AIdro_kX=s176', ['https://yt3.ggpht.com/ytc/AIdro_kX=s0']],
  [
    'amazon',
    'https://m.media-amazon.com/images/I/71o8Q5XJS5L._AC_SX425_.jpg',
    ['https://m.media-amazon.com/images/I/71o8Q5XJS5L.jpg'],
  ],
  [
    'amazon',
    'https://images-na.ssl-images-amazon.com/images/I/81abcDEF._SY300_QL70_.png',
    ['https://images-na.ssl-images-amazon.com/images/I/81abcDEF.png'],
  ],
  [
    'amazon',
    'https://m.media-amazon.com/images/S/aplus-media/sota/4c1._CR0,0,970,600_PT0_SX970_V1___.jpg',
    ['https://m.media-amazon.com/images/S/aplus-media/sota/4c1.jpg'],
  ],
  [
    'reddit',
    'https://preview.redd.it/k3j4h5g6f7d81.jpg?width=640&crop=smart&auto=webp&s=0a1b2c',
    ['https://i.redd.it/k3j4h5g6f7d81.jpg'],
  ],
  [
    'reddit',
    'https://preview.redd.it/a-red-fox-in-the-snow-v0-9xk2mfp1abcd1.jpeg?width=1080&format=pjpg',
    ['https://i.redd.it/9xk2mfp1abcd1.jpeg'],
  ],
  [
    'reddit',
    'https://preview.redd.it/qwerty123.png?auto=webp&s=ff',
    ['https://i.redd.it/qwerty123.png'],
  ],
  [
    'medium',
    'https://miro.medium.com/max/700/1*AbCdEfGh.jpeg',
    ['https://miro.medium.com/max/4096/1*AbCdEfGh.jpeg'],
  ],
  [
    'medium',
    'https://miro.medium.com/v2/resize:fit:720/format:webp/1*ZyXw.png',
    ['https://miro.medium.com/v2/resize:fit:4096/format:webp/1*ZyXw.png'],
  ],
  [
    'medium',
    'https://cdn-images-1.medium.com/max/1600/0*qrs.jpg',
    ['https://cdn-images-1.medium.com/max/4096/0*qrs.jpg'],
  ],
];

describe.each(REWRITERS.map((rewriter) => [rewriter.name, rewriter] as const))(
  '%s rewriter',
  (name, rewriter) => {
    const own = FIXTURES.filter(([owner]) => owner === name);

    it('has at least three real-looking fixtures', () => {
      expect(own.length).toBeGreaterThanOrEqual(3);
    });

    it.each(own)('%s: %s', (_, url, expected) => {
      expect(rewriter.test(url)).toBe(true);
      expect(rewriter.upgrade(url)).toEqual(expected);
    });

    it('has nothing more to do once the original is reached', () => {
      for (const [, , expected] of own) {
        const original = expected[0] ?? '';
        const again = rewriter.test(original) ? rewriter.upgrade(original) : [];
        expect(again).not.toContain(original);
      }
    });

    it('leaves unrelated and non-web URLs alone', () => {
      for (const url of [
        'https://example.com/photos/a-300x200.jpg?w=300&name=small',
        'data:image/png;base64,AAAA',
        'not a url',
      ]) {
        expect(rewriter.test(url)).toBe(false);
      }
    });
  },
);

describe('cdnCandidates', () => {
  it('labels each guess with the rewriter that made it', () => {
    expect(cdnCandidates('https://miro.medium.com/max/700/1*a.jpeg')).toEqual([
      { url: 'https://miro.medium.com/max/4096/1*a.jpeg', via: 'cdn:medium' },
    ]);
  });

  it('does not touch an Imgix original, which would only be re-encoded', () => {
    expect(cdnCandidates('https://images.unsplash.com/photo-1?ixid=abc')).toEqual([]);
  });

  it('is not fooled by look-alike hosts', () => {
    for (const url of [
      'https://evil-imgix.net.example.com/a.jpg?w=1',
      'https://notpbs.twimg.com.example.org/media/a?name=small',
      'https://fakewp.com/a-10x10.jpg',
    ]) {
      expect(isCdnUrl(url)).toBe(false);
    }
  });
});
