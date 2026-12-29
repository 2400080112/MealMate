-- MealMate - create the MySQL database (run once)
-- In MySQL Workbench / phpMyAdmin / the mysql client:
--     mysql -u root -p < scripts/setup_mysql.sql
-- or simply run the two CREATE lines below.

CREATE DATABASE IF NOT EXISTS mealmate
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

-- Optional: a dedicated user instead of root
-- CREATE USER 'mealmate'@'localhost' IDENTIFIED BY 'mealmate123';
-- GRANT ALL PRIVILEGES ON mealmate.* TO 'mealmate'@'localhost';
-- FLUSH PRIVILEGES;

USE mealmate;

-- The five tables (users, recipes, favorites, meal_plans, shopping_list) are
-- created automatically by SQLAlchemy (db.create_all()) the first time you run
-- `python app.py`. The 28 sample recipes are inserted at the same time.
-- You do NOT need to create them by hand.
