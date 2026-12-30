# Kinderkino: PocketBase (Elternkonten + Sync) liefert gleichzeitig die Web-App aus.
# Debian statt Alpine: die Vorlesestimme (Piper) braucht glibc.
FROM debian:bookworm-slim

ARG PB_VERSION=0.40.6
ARG PIPER_VERSION=2023.11.14-2
ARG VOICE=de_DE-ramona-low
ARG VOICE_PATH=de/de_DE/ramona/low

RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates unzip wget \
 && rm -rf /var/lib/apt/lists/* \
 && case "$(uname -m)" in x86_64) ARCH=amd64; PARCH=x86_64 ;; aarch64) ARCH=arm64; PARCH=aarch64 ;; *) ARCH="$(uname -m)"; PARCH="$(uname -m)" ;; esac \
 && wget -q "https://github.com/pocketbase/pocketbase/releases/download/v${PB_VERSION}/pocketbase_${PB_VERSION}_linux_${ARCH}.zip" -O /tmp/pb.zip \
 && unzip /tmp/pb.zip pocketbase -d /pb \
 && rm /tmp/pb.zip \
 && wget -q "https://github.com/rhasspy/piper/releases/download/${PIPER_VERSION}/piper_linux_${PARCH}.tar.gz" -O /tmp/piper.tgz \
 && tar xzf /tmp/piper.tgz -C /pb && rm /tmp/piper.tgz \
 && mkdir -p /pb/voices \
 && wget -q "https://huggingface.co/rhasspy/piper-voices/resolve/main/${VOICE_PATH}/${VOICE}.onnx" -O /pb/voices/${VOICE}.onnx \
 && wget -q "https://huggingface.co/rhasspy/piper-voices/resolve/main/${VOICE_PATH}/${VOICE}.onnx.json" -O /pb/voices/${VOICE}.onnx.json \
 && echo "Hallo" | /pb/piper/piper -q --model /pb/voices/${VOICE}.onnx --output_file /tmp/test.wav && rm /tmp/test.wav

ENV KK_PIPER=/pb/piper/piper KK_PIPER_MODEL=/pb/voices/de_DE-ramona-low.onnx

COPY server/pb_migrations /pb/pb_migrations
COPY server/pb_hooks /pb/pb_hooks
COPY server/entrypoint.sh /pb/entrypoint.sh
COPY index.html recht.html styles.css games.css config.js manifest.webmanifest sw.js /pb/pb_public/
COPY js /pb/pb_public/js
COPY vendor /pb/pb_public/vendor
COPY icons /pb/pb_public/icons
COPY assets /pb/pb_public/assets
COPY downloads/ /pb/pb_public/

EXPOSE 8090
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s CMD wget -qO- http://127.0.0.1:8090/api/health || exit 1

CMD ["/bin/sh", "/pb/entrypoint.sh"]
