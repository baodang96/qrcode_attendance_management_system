FROM maven:3.9-eclipse-temurin-17 AS build
WORKDIR /workspace

COPY pom.xml ./pom.xml
COPY common-lib/pom.xml ./common-lib/pom.xml
COPY api-gateway/pom.xml ./api-gateway/pom.xml
COPY ai-assistant-service/pom.xml ./ai-assistant-service/pom.xml
COPY notification-service/pom.xml ./notification-service/pom.xml
COPY messaging-service/pom.xml ./messaging-service/pom.xml

COPY common-lib/src ./common-lib/src
COPY notification-service/src ./notification-service/src

RUN mvn -B -q -pl notification-service -am -DskipTests package

FROM eclipse-temurin:17-jre
WORKDIR /app
COPY --from=build /workspace/notification-service/target/notification-service-0.0.1-SNAPSHOT.jar app.jar
EXPOSE 8082
ENTRYPOINT ["sh", "-c", "java ${JAVA_OPTS:--Xmx256m} -jar /app/app.jar"]
