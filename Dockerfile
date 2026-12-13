# Spring Boot API image. Two stages:
#   1. build:   a full JDK + Maven compile the code into one runnable jar
#   2. runtime: only a JRE and that jar, so the final image is smaller and has no build tools

# ---------- Stage 1: build ----------
FROM eclipse-temurin:21-jdk AS build
WORKDIR /build

# Copy only the build files first. Docker caches each step, and this step only reruns when
# pom.xml or the wrapper changes, so a code change doesn't download every dependency again.
COPY mvnw pom.xml ./
COPY .mvn/ .mvn/
RUN chmod +x mvnw && ./mvnw -B -q dependency:go-offline

# Now the source code. Tests are skipped here because they need Docker (Testcontainers);
# CI runs the full test suite in its own job before anything is built.
COPY src/ src/
RUN ./mvnw -B -q -DskipTests package \
    && cp target/support-portal-*.jar /build/app.jar

# ---------- Stage 2: runtime ----------
FROM eclipse-temurin:21-jre
WORKDIR /app

# Never run as root: if the app were ever compromised, the attacker would not own the container
RUN groupadd --system app \
    && useradd --system --gid app --no-create-home --shell /usr/sbin/nologin app \
    && mkdir -p /app/uploads \
    && chown app:app /app/uploads

COPY --from=build --chown=app:app /build/app.jar /app/app.jar

USER app

# Attachments are written here; docker-compose mounts a volume so they survive a restart
ENV ATTACHMENTS_DIR=/app/uploads
EXPOSE 8080

# Docker marks the container unhealthy if the API stops answering or loses its database.
# start-period covers Flyway migrations on first start.
HEALTHCHECK --interval=15s --timeout=3s --start-period=60s --retries=3 \
    CMD curl -fsS http://localhost:8080/actuator/health/readiness > /dev/null || exit 1

# MaxRAMPercentage: let the JVM use up to 75% of the container's memory limit instead of
# guessing from the host machine's memory
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75", "-jar", "/app/app.jar"]
