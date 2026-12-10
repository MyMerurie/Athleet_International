# syntax=docker/dockerfile:1
# Athleet backend: builds the Spring Boot jar, then runs it on a slim JRE 17 as a non-root user.
# Build from the backend folder:  docker build -t athleet-backend backend

# ---- Build ----
FROM maven:3.9-eclipse-temurin-17 AS build
WORKDIR /src
COPY maven-settings.xml pom.xml ./
COPY athleet-core/pom.xml athleet-core/
COPY athleet-academy/pom.xml athleet-academy/
COPY athleet-fees/pom.xml athleet-fees/
COPY athleet-app/pom.xml athleet-app/
COPY athleet-core/src athleet-core/src
COPY athleet-academy/src athleet-academy/src
COPY athleet-fees/src athleet-fees/src
COPY athleet-app/src athleet-app/src
# The cache keeps downloaded dependencies between builds on one machine. A CI runner starts empty every time.
RUN --mount=type=cache,target=/root/.m2 \
    mvn -B -q -s maven-settings.xml -DskipTests package \
 && cp athleet-app/target/athleet-app-*.jar /app.jar

# ---- Run ----
FROM eclipse-temurin:17-jre
RUN groupadd --system athleet && useradd --system --gid athleet --home-dir /app athleet \
 && mkdir -p /app /data/files && chown -R athleet:athleet /app /data
WORKDIR /app
COPY --from=build --chown=athleet:athleet /app.jar app.jar

# Uploaded files (STORAGE_PROVIDER=local) go here; mount a volume on /data to keep them.
ENV STORAGE_LOCAL_ROOT=/data/files \
    PORT=8080 \
    JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=75 -XX:+ExitOnOutOfMemoryError"
VOLUME /data
USER athleet
EXPOSE 8080

# Secrets and settings come from environment variables at run time (see backend/.env.example), never from the image.
# Exec form, so SIGTERM reaches Java and the graceful shutdown runs. Probe /actuator/health/liveness and /readiness.
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
