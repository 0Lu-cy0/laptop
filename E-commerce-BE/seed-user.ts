import "reflect-metadata";
import { DataSource } from "typeorm";
import * as bcrypt from "bcryptjs";
import AppDataSource from "./src/config/database";
import { User } from "./src/entities/User";
import { UserRole } from "./src/common/UserRole";
import { UserStatus } from "./src/common/UserStatus";

async function createTestUser() {
	try {
		await AppDataSource.initialize();
		console.log("✅ Database connected for seeding");

		const userRepository = AppDataSource.getRepository(User);

		// Check if user already exists
		const existingUser = await userRepository.findOne({
			where: { email: "son@example.com" },
		});

		if (existingUser) {
			console.log("❌ User already exists");
			return;
		}

		// Create test user
		const hashedPassword = await bcrypt.hash("Aa@12345", 10);

		const testUser = new User();
		testUser.userName = "testuser";
		testUser.email = "son@example.com";
		testUser.password = hashedPassword;
		testUser.fullName = "Test User";
		testUser.role = UserRole.USER;
		testUser.accountStatus = UserStatus.ACTIVE;

		await userRepository.save(testUser);
		console.log("✅ Test user created successfully:");
		console.log("Email: son@example.com");
		console.log("Password: Aa@12345");
	} catch (error) {
		console.error("❌ Error creating test user:", error);
	} finally {
		await AppDataSource.destroy();
	}
}

createTestUser();
