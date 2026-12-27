INSERT INTO products (name,price,stock_qty,supplier_id) VALUES( 'suprim poudel',2000.00,5,1), ('jonathan poter',1500.00,10,2);
INSERT INTO sales (product_id,quantity,total_price) VALUES(1,2,4000),(2,5,7500);
SELECT sales.sale_id , products.name,sales.quantity,sales.total_price 
FROM sales 
INNER JOIN products ON sales.product_id = products.product_id;
SELECT sales.sale_id , 
products.name AS product_name,
sales.quantity,
sales.total_price,
suppliers.name AS supplier_name 
FROM sales 
INNER JOIN products ON sales.product_id = products.product_id
INNER JOIN suppliers ON products.supplier_id = suppliers.supplier_id;