# Gemeinsames Dockerfile für alle Services. Welcher Service gebaut wird, bestimmt
# das Build-Argument SERVICE (siehe docker-compose.yml).
FROM node:22-alpine

ARG SERVICE
ARG PORT
ENV NODE_ENV=production \
    PORT=${PORT}

WORKDIR /app
COPY services/${SERVICE}/ ./

USER node
EXPOSE ${PORT}

HEALTHCHECK --interval=10s --timeout=3s --start-period=3s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "src/server.js"]
