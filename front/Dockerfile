FROM --platform=$BUILDPLATFORM oven/bun AS builder
WORKDIR /app

# https://github.com/oven-sh/bun/issues/24538
# Remember to also remove `tsx` after this bug is fixed
RUN apt update && apt install -y nodejs && rm /usr/local/bun-node-fallback-bin/node

ENV NODE_ENV=production
COPY package.json bun.lock .
COPY patches patches
COPY scripts scripts
COPY public public
RUN bun install --production

COPY . .
RUN bun web
RUN find dist -type f -regex '.*\.\(js\|css\|html\|json\|svg\|ttf\|wasm\|webmanifest\)' -exec gzip -9 -k {} +

# TODO: replace this nginx with a SSR enabled server.
FROM nginx
EXPOSE 8901
COPY <<EOF /etc/nginx/conf.d/default.conf
server {
  listen 8901;
  charset utf-8;

  root /usr/share/nginx/html;
  index index.html;

  # files are precompressed at build time
  gzip_static on;
  gzip_vary on;

  # jassub's wasm is multithreaded (SharedArrayBuffer) and needs the page to be
  # cross-origin isolated. `credentialless` keeps cross-origin video/subtitle
  # requests working without CORP headers on every remote asset.
  # (add_header isn't inherited by locations that set their own, keep them in sync)
  add_header Cross-Origin-Opener-Policy same-origin;
  add_header Cross-Origin-Embedder-Policy credentialless;

  location / {
    try_files \$uri \$uri/ /index.html;
  }

  # revalidate it to always get the latest bundle's hashes
  location = /index.html {
    add_header Cross-Origin-Opener-Policy same-origin;
    add_header Cross-Origin-Embedder-Policy credentialless;
    add_header Cache-Control "no-cache";
  }

  # hashed file names, they never change
  location /_expo/static/ {
    add_header Cross-Origin-Opener-Policy same-origin;
    add_header Cross-Origin-Embedder-Policy credentialless;
    add_header Cache-Control "public, max-age=31536000, immutable";
  }
}
EOF

COPY --from=builder /app/dist /usr/share/nginx/html
