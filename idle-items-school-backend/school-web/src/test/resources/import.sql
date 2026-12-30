-- Hibernate creates the H2 test schema before loading this leaf category for item integration tests.
INSERT INTO categories (id, name, sort, status, level, carbon_saving_kg, created_at, updated_at) VALUES (1, 'Test category', 0, TRUE, 1, 0.00, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);
