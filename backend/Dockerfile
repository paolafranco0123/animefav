FROM node:20-alpine

WORKDIR /app
RUN chown node:node /app

# Sin permisos de administrador dentro del contenedor
USER node

COPY --chown=node:node package*.json ./
# npm ci instala exactamente las versiones de package-lock.json
RUN npm ci --no-audit --no-fund

COPY --chown=node:node . .

EXPOSE 3000
CMD ["node", "server.js"]
