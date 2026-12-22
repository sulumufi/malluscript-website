# MalluScript Playground

The website for [MalluScript](https://www.npmjs.com/package/malluscript): an editor where you write and run MalluScript in the browser, see the JavaScript it becomes, and read the docs (`docs.html`).

The language itself lives in its own repository, `malluscript`, and this site uses it as a library.

## Develop

```sh
npm install
npm run dev     # http://localhost:5173
npm test        # checks every example in docs.html
npm run build   # static site into dist/
```

`package.json` points at the language in the folder next to this one (`"malluscript": "file:../malluscript"`), so changes there show up here after `npm run build` in that folder. Once the package is on npm, change it to a version (`"malluscript": "^0.1.0"`) so the site can be built anywhere, for example on a hosting service.

## Deploy

`npm run build` makes a static site in `dist/`. Upload its contents to any static host (Hostinger's `public_html`, Cloudflare Pages, Vercel, Netlify). There is no server.
