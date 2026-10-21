// src/config/database.ts
import "reflect-metadata";
import dotenv from "dotenv";
import { DataSource } from "typeorm";
import { User } from "../entities/User";
import { Category } from "../entities/Category";
import { Brand } from "../entities/Brand";
import { Product } from "../entities/Product";
import { ProductImage } from "../entities/ProductImage";
import { Cart } from "../entities/Cart";
import { CartItem } from "../entities/CartItem";
import { Order } from "../entities/Order";
import { OrderItem } from "../entities/OrderItem";
import { Review } from "../entities/Review";
import { Address } from "../entities/Address";
import { Wishlist } from "../entities/Wishlist";
import { Coupon } from "../entities/Coupon";
import { Banner } from "../entities/Banner";
import { Payment } from "../entities/Payment";
import { CouponUsage } from "../entities/CouponUsage";
import { StoreLocation } from "../entities/StoreLocation";
import { Notification } from "../entities/Notification";

// Load environment variables
dotenv.config();

export const AppDataSource = new DataSource({
	type: "mysql",
	host: process.env.DB_HOST,
	port: parseInt(process.env.DB_PORT),
	username: process.env.DB_USERNAME,
	password: process.env.DB_PASSWORD,
	database: process.env.DB_NAME,
	entities: [
		User,
		Category,
		Brand,
		Product,
		ProductImage,
		Cart,
		CartItem,
		Order,
		OrderItem,
		Review,
		Address,
		Wishlist,
		Coupon,
		CouponUsage,
		Banner,
		Payment,
		StoreLocation,
		Notification,
	],
	synchronize: true, // Bắt buộc tạo bảng
	logging: false, // Xem SQL queries
	dropSchema: false, // Không xóa schema cũ
});

export default AppDataSource;
