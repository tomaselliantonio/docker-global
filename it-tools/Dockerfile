FROM node:25-alpine@sha256:bdf2cca6fe3dabd014ea60163eca3f0f7015fbd5c7ee1b0e9ccb4ced6eb02ef4 AS build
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
