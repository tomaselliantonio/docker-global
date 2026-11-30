FROM node:22-alpine@sha256:1314fb30ec37592d5845e5a160d522c0e680972aa534549940b8d73bde88481a AS build
ENV CI=true NPM_CONFIG_LOGLEVEL=warn
ARG IT_TOOLS_COMMIT=d505845f918e946ec300af7b36efc107e2f66e9e
RUN apk add --no-cache git && npm install -g pnpm@9.11.0
WORKDIR /app
RUN git init -q . \
 && git fetch -q --depth 1 https://github.com/CorentinTh/it-tools.git "$IT_TOOLS_COMMIT" \
 && git checkout -q FETCH_HEAD
COPY italiano.patch it.yml /tmp/
RUN git apply /tmp/italiano.patch && cp /tmp/it.yml locales/it.yml
RUN pnpm install --frozen-lockfile && pnpm build

FROM nginx:stable-alpine@sha256:8eb04fe3b385090e9aa02961f77398ad09b6bf33ab07f6669a5bb7acce22c0d3
COPY --from=build /app/dist /usr/share/nginx/html
COPY --from=build /app/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/LICENSE /usr/share/nginx/html/LICENSE.txt
EXPOSE 80
