# Kinderkino: PocketBase (Elternkonten + Sync) liefert gleichzeitig die Web-App aus.
FROM alpine:3.20

ARG PB_VERSION=0.40.6

RUN apk add --no-cache ca-certificates unzip wget \
 && case "$(uname -m)" in x86_64) ARCH=amd64 ;; aarch64) ARCH=arm64 ;; *) ARCH="$(uname -m)" ;; esac \
 && wget -q "https://github.com/pocketbase/pocketbase/releases/download/v${PB_VERSION}/pocketbase_${PB_VERSION}_linux_${ARCH}.zip" -O /tmp/pb.zip \
 && unzip /tmp/pb.zip pocketbase -d /pb \
 && rm /tmp/pb.zip

COPY server/pb_migrations /pb/pb_migrations
COPY server/pb_hooks /pb/pb_hooks
COPY server/entrypoint.sh /pb/entrypoint.sh
COPY index.html styles.css games.css config.js manifest.webmanifest sw.js /pb/pb_public/
COPY js /pb/pb_public/js
COPY vendor /pb/pb_public/vendor
COPY icons /pb/pb_public/icons
COPY assets /pb/pb_public/assets
COPY downloads/ /pb/pb_public/

EXPOSE 8090
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s CMD wget -qO- http://127.0.0.1:8090/api/health || exit 1

CMD ["/bin/sh", "/pb/entrypoint.sh"]
