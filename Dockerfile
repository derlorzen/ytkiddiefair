# Kinderkino: PocketBase (Elternkonten + Sync) liefert gleichzeitig die Web-App aus.
FROM alpine:3.20

ARG PB_VERSION=0.40.6
ARG TARGETARCH=amd64

RUN apk add --no-cache ca-certificates unzip wget \
 && wget -q "https://github.com/pocketbase/pocketbase/releases/download/v${PB_VERSION}/pocketbase_${PB_VERSION}_linux_${TARGETARCH}.zip" -O /tmp/pb.zip \
 && unzip /tmp/pb.zip pocketbase -d /pb \
 && rm /tmp/pb.zip

COPY server/pb_migrations /pb/pb_migrations
COPY index.html styles.css config.js manifest.webmanifest sw.js /pb/pb_public/
COPY js /pb/pb_public/js
COPY vendor /pb/pb_public/vendor
COPY icons /pb/pb_public/icons

EXPOSE 8090
VOLUME /pb/pb_data

CMD ["/pb/pocketbase", "serve", "--http=0.0.0.0:8090", "--dir=/pb/pb_data", "--publicDir=/pb/pb_public", "--migrationsDir=/pb/pb_migrations"]
