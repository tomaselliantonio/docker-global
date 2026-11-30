FROM node:26-alpine@sha256:6bd9ab43c0ec0190ca7b2d193906cb8b7edf6e7f4afa43ddeccd6452710bffb5 AS build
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
