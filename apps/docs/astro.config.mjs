// The documentation of fdw-tgk: Starlight, in English (default) and French.
import starlight from '@astrojs/starlight';
import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://benjamin-fukdawurld.github.io',
  base: '/fdw-tgk',
  integrations: [
    starlight({
      title: 'fdw-tgk',
      description: 'The turn-based game layer, on top of fdw-kit.',
      defaultLocale: 'root',
      locales: {
        root: { label: 'English', lang: 'en' },
        fr: { label: 'Français', lang: 'fr' },
      },
      social: [
        {
          icon: 'github',
          label: 'GitHub',
          href: 'https://github.com/benjamin-fukdawurld/fdw-tgk',
        },
      ],
      sidebar: [
        {
          label: 'Guides',
          translations: { fr: 'Guides' },
          items: [{ autogenerate: { directory: 'guides' } }],
        },
      ],
    }),
  ],
});
