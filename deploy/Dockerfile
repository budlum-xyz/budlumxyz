# docker build -f deploy/Dockerfile -t budlumxyz . && docker run -e BUDLUM_RPC=http://node:8545 -v land:/data -p 8790:8790 budlumxyz
FROM node:22-slim
WORKDIR /app
COPY package.json ./
COPY shared ./shared
COPY server/src ./server/src
COPY site/src/wallet/pkg ./site/src/wallet/pkg
RUN mkdir /data && chown node /data
USER node
ENV HOST=0.0.0.0 PORT=8790 DATA=/data/land.sqlite
VOLUME /data
EXPOSE 8790
HEALTHCHECK --interval=30s --timeout=4s CMD ["node", "-e", "fetch('http://127.0.0.1:8790/health').then((one) => process.exit(one.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "server/src/main.ts"]
