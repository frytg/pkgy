FROM ghcr.io/nubjs/nub:alpine

USER root
RUN apk add just curl

WORKDIR /app
RUN chown node:node /app
USER node

# Copy app source
COPY --chown=node:node . .
RUN nub install
RUN just image-build
RUN rm -rf node_modules
RUN just install-prod

EXPOSE 8080
CMD ["nub", "run", "start"]
