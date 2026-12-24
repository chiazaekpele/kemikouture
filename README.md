# Kemikouture

E-commerce website for Kemikouture clothing brand: affordable thrift and new women's clothing (dresses, tops, skirts and more), sold in drops.

The brief is Kemikouture's answers on the "E-Commerce Website Discovery Form" (Google Drive, submitted 23 Dec 2026), kept outside git in `private/` on the developer's machine (her form answers are private). Her logo and product photo are in `docs/client-assets/`. Product facts are in `PRODUCT.md`. Look: a glossy fashion magazine in her pink, white and black. Every drop is a new issue.

## Stack

Next.js 16 · TypeScript · Tailwind CSS v4 · Prisma · Neon Postgres + Neon Auth · Cloudinary (photos) · bank transfer + WhatsApp (payments) · Vercel

## Database

Neon project `kemikouture` (`orange-resonance-88539750`, aws-eu-west-2). To connect locally:

```bash
neon link --project-id orange-resonance-88539750 -y   # writes .neon and pulls env into .env.local
```

## Development

```bash
npm install
npm run dev              # http://localhost:3000
npm run lint             # route types + eslint + tsc
npm test                 # unit tests
npm run db:migrate       # create/apply Prisma migrations
npm run db:seed          # sample products (labelled "Sample"), removed by npm run db:unseed
```

`.env.local` (git-ignored) points at the Neon **dev** branch (`br-nameless-term-bo0vp63b`, its own Neon Auth), so local work and browser tests never touch the live shop. `.env.live` (git-ignored) holds the live (`main` branch) values for maintenance scripts, e.g. `set -a; . ./.env.live; set +a; npm run db:unseed`. Payments are bank transfers (`PAYMENT_PROVIDER=transfer`); `PAYMENT_PROVIDER=test` gives a simulated payment page in local development only. Photo and receipt uploads use Cloudinary cloud `derhxxq6s` (an account shared with another shop, by the owner's choice), always under `kemikouture/` folders, via `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` and `CLOUDINARY_API_SECRET`. Tests delete what they upload. See `.env.example`.

## Hosting

Vercel project `kemikouture` (team anokwu-chiaza-s-projects, region iad1, next to the Neon database in us-east-2), connected to GitHub: every push to `main` deploys. Production uses the Neon `main` branch; previews use the `dev` branch. The free plan runs `vercel.json` crons once a day, so expired stock holds are also released whenever someone views a product, adds to bag or checks out (`releaseExpiredHolds`). Commit as the chiazaekpele GitHub noreply email, or Vercel won't build.

## Shop

- `/` is the current drop set as a magazine cover: masthead, issue strip, the star piece with its price sticker, a contents list (desktop), the next drop, then the rest of the drop.
- `/drop` always redirects to the latest released drop (for social links); `/drops` lists every drop; `/drops/[number]` shows one.

## Customers

Customers must create an account before checkout: full name, email, phone, state, local government area (all 774, `src/lib/nigeria.ts`), delivery address and password. A bag started while signed out is kept through sign-up. Their account shows their profile, saved addresses, wishlist and order history.

## Admin

`/admin`, with its own sign-in at `/admin/sign-in` (not linked from the shop). While no admin exists, that page offers **Create admin account**; once the owner has made hers, it only signs in.

- **Orders**: order ID, customer, location (LGA, state), items, total, status; filter and search; **Download these orders as CSV**.
- **Customers**: contact details, location, orders and lifetime spend (paid, not cancelled orders), with each customer's order history.
- **Drops**: add a drop (number, optional name, the Lagos time it goes live), add pieces to it from the product page (each gets a code like 04-12), then **Release drop now** to put every ready piece on sale at once. Unreleased drops with a time show on the home page as the next drop.
- **Products / Categories / Stock**: add products with photos, sizes, colours and prices; group them into categories. Tick **Star piece** to make a piece the cover of its drop.
- **Delivery fees**: price per state (and per Lagos LGA).
- **Site content**: the pink cover line, the cover photo used before the first drop, the account box, Our story photo and text, top banner, footer tagline.
- **Settings**: contact details, social links, owner alert email, admin password.
