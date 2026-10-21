import "reflect-metadata";
import { AppDataSource } from "./src/config/database";
import { User } from "./src/entities/User";
import { Product } from "./src/entities/Product";

async function checkDatabase() {
    try {
        console.log("Connecting to database...");
        await AppDataSource.initialize();
        console.log("✅ Database connected successfully");

        // Kiểm tra entities
        const userRepo = AppDataSource.getRepository(User);
        const productRepo = AppDataSource.getRepository(Product);

        console.log("📋 Available entities:");
        console.log("- User entity:", !!userRepo);
        console.log("- Product entity:", !!productRepo);

        // Thử query để kiểm tra bảng có tồn tại không
        try {
            const userCount = await userRepo.count();
            console.log(`👥 Users table: ${userCount} records`);
        } catch (error) {
            console.log("❌ Users table not found or error:", error.message);
        }

        try {
            const productCount = await productRepo.count();
            console.log(`🛍️ Products table: ${productCount} records`);
        } catch (error) {
            console.log("❌ Products table not found or error:", error.message);
        }

        await AppDataSource.destroy();
        console.log("Database connection closed");
    } catch (error) {
        console.error("❌ Database connection failed:", error.message);
    }
}

checkDatabase();
