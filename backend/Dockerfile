# syntax=docker/dockerfile:1@sha256:572cebbc2b15e6f84c077742952674889cb63cd5e9b80abdffcbe587b6f19183

FROM rust:1.100-bookworm@sha256:ee8a3230f0354f37138a93947f3e75893448215e160623e125340aa2da114b1d AS builder
WORKDIR /build

COPY Cargo.toml Cargo.lock ./
COPY openapi_generated ./openapi_generated
COPY src ./src

RUN --mount=type=cache,target=/usr/local/cargo/registry \
    --mount=type=cache,target=/build/target \
    cargo build --locked --release \
    && cp target/release/tonhalle-backend /tonhalle-backend

FROM gcr.io/distroless/cc-debian12:nonroot@sha256:9dac0a79194e45a7da0158a9c6da57b217585af0786db3845d1f0ec1a0dd182f
COPY --from=builder --chown=nonroot:nonroot /tonhalle-backend /tonhalle-backend

ENV TONHALLE_LISTEN_ADDRESS=0.0.0.0 \
    TONHALLE_LISTEN_PORT=3000
EXPOSE 3000
ENTRYPOINT ["/tonhalle-backend"]

CMD ["server"]
