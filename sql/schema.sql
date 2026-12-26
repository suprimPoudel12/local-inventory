CREATE DATABASE inventory_db;
CREATE TABLE suppliers(supplier_id int PRIMARY KEY AUTO_INCREMENT,name varchar(100) not null,phone varchar(20) not null,address varchar(255));
CREATE TABLE products ( product_id INT PRIMARY KEY AUTO_INCREMENT, name VARCHAR(100) NOT NULL, price DECIMAL(10, 2) NOT NULL, stock_qty INT DEFAULT 0, supplier_id INT, FOREIGN KEY (supplier_id) REFERENCES suppliers(supplier_id) ON DELETE SET NULL );
CREATE TABLE sales (
    sale_id INT PRIMARY KEY AUTO_INCREMENT,
    product_id INT NOT NULL,
    quantity INT NOT NULL,
    total_price DECIMAL(10, 2) NOT NULL,
    sale_date DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (product_id) REFERENCES products(product_id) ON DELETE RESTRICT
);
