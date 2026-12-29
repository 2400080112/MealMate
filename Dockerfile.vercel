# ---------- MealMate - production image (Spring Boot API + built React app) ----------

# 1. build the React frontend
FROM node:20-alpine AS frontend
WORKDIR /web
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# 2. build the Spring Boot jar (with the React build inside frontend/dist)
FROM maven:3.9-eclipse-temurin-17 AS backend
WORKDIR /app
COPY pom.xml ./
COPY src ./src
COPY --from=frontend /web/dist ./frontend/dist
RUN mvn -B -q -DskipTests package

# 3. run
FROM eclipse-temurin:17-jre
WORKDIR /app
COPY --from=backend /app/target/mealmate-1.0.0.jar ./app.jar
COPY --from=frontend /web/dist ./frontend/dist
ENV PORT=8080
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "app.jar"]
