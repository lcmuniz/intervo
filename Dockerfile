FROM node:22-alpine AS base
WORKDIR /app
RUN npm install -g pnpm@11.22.0

FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

FROM deps AS build
COPY . .
# o projeto não tem arquivos estáticos em public/, mas o estágio final copia a pasta
RUN mkdir -p public
ENV NEXT_TELEMETRY_DISABLED=1
RUN pnpm build

FROM base AS runner
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV HOSTNAME=0.0.0.0
ENV PORT=3000
WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY --from=build /app/.next ./.next
COPY --from=build /app/public ./public
COPY --from=build /app/drizzle ./drizzle
COPY --from=build /app/scripts ./scripts
COPY --from=build /app/src ./src
COPY --from=build /app/package.json ./package.json
COPY --from=build /app/next.config.ts ./next.config.ts
COPY --from=build /app/tsconfig.json ./tsconfig.json

RUN mkdir -p /app/dados/anexos

EXPOSE 3000

CMD ["sh", "-c", "./node_modules/.bin/tsx scripts/preparar-banco.mts && ./node_modules/.bin/next start -H 0.0.0.0 -p 3000"]
