import "reflect-metadata";
import AppDataSource from "./src/config/database";
import { User } from "./src/entities/User";
import { Category } from "./src/entities/Category";
import { Brand } from "./src/entities/Brand";
import { Product } from "./src/entities/Product";
import { UserRole, UserStatus } from "./src/entities";
import bcryptjs from "bcryptjs";

async function seed() {
	try {
		await AppDataSource.initialize();

		const userRepository = AppDataSource.getRepository(User);
		const categoryRepository = AppDataSource.getRepository(Category);
		const brandRepository = AppDataSource.getRepository(Brand);
		const productRepository = AppDataSource.getRepository(Product);

		// 1. Create Admin User
		const existingAdmin = await userRepository.findOne({ where: { email: "admin@laptopstore.com" } });
		if (!existingAdmin) {
			const hashedPassword = await bcryptjs.hash("Admin123@", 10);
			const admin = userRepository.create({
				userName: "admin",
				email: "admin@laptopstore.com",
				password: hashedPassword,
				fullName: "Store Administrator",
				role: UserRole.ADMIN,
				accountStatus: UserStatus.ACTIVE,
			});
			await userRepository.save(admin);
			console.log("✅ Admin user created");
		}

		// 2. Create Test User
		const existingUser = await userRepository.findOne({ where: { email: "user@example.com" } });
		if (!existingUser) {
			const hashedPassword = await bcryptjs.hash("user123", 10);
			const user = userRepository.create({
				userName: "testuser",
				email: "user@example.com",
				password: hashedPassword,
				fullName: "Test User",
				role: UserRole.USER,
				accountStatus: UserStatus.ACTIVE,
			});
			await userRepository.save(user);
			console.log("✅ Test user created");
		}

		// 3. Create Categories
		const categories = [
			{
				name: "Gaming Laptop",
				slug: "gaming-laptop",
				description: "High-performance laptops for gaming",
				sortOrder: 1,
			},
			{
				name: "Business Laptop",
				slug: "business-laptop",
				description: "Professional laptops for work",
				sortOrder: 2,
			},
			{ name: "Ultrabook", slug: "ultrabook", description: "Thin and light laptops", sortOrder: 3 },
			{
				name: "Workstation",
				slug: "workstation",
				description: "High-end laptops for professionals",
				sortOrder: 4,
			},
			{
				name: "Budget Laptop",
				slug: "budget-laptop",
				description: "Affordable laptops for basic needs",
				sortOrder: 5,
			},
		];

		for (const categoryData of categories) {
			const existing = await categoryRepository.findOne({ where: { slug: categoryData.slug } });
			if (!existing) {
				const category = categoryRepository.create(categoryData);
				await categoryRepository.save(category);
			}
		}
		console.log("✅ Categories created");

		// 4. Create Brands
		const brands = [
			{
				name: "ASUS",
				slug: "asus",
				description: "Taiwan-based technology company",
				country: "Taiwan",
				sortOrder: 1,
			},
			{
				name: "Dell",
				slug: "dell",
				description: "American multinational computer technology company",
				country: "USA",
				sortOrder: 2,
			},
			{
				name: "HP",
				slug: "hp",
				description: "American multinational information technology company",
				country: "USA",
				sortOrder: 3,
			},
			{
				name: "Lenovo",
				slug: "lenovo",
				description: "Chinese multinational technology company",
				country: "China",
				sortOrder: 4,
			},
			{
				name: "Acer",
				slug: "acer",
				description: "Taiwanese multinational hardware and electronics corporation",
				country: "Taiwan",
				sortOrder: 5,
			},
			{
				name: "MSI",
				slug: "msi",
				description: "Taiwanese multinational information technology corporation",
				country: "Taiwan",
				sortOrder: 6,
			},
		];

		for (const brandData of brands) {
			const existing = await brandRepository.findOne({ where: { slug: brandData.slug } });
			if (!existing) {
				const brand = brandRepository.create(brandData);
				await brandRepository.save(brand);
			}
		}
		console.log("✅ Brands created");

		// 5. Create Sample Products
		const gamingCategory = await categoryRepository.findOne({ where: { slug: "gaming-laptop" } });
		const businessCategory = await categoryRepository.findOne({ where: { slug: "business-laptop" } });
		const asusBrand = await brandRepository.findOne({ where: { slug: "asus" } });
		const dellBrand = await brandRepository.findOne({ where: { slug: "dell" } });

		if (gamingCategory && businessCategory && asusBrand && dellBrand) {
			const products = [
				{
					name: "ASUS ROG Strix G15",
					sku: "ASUS-ROG-G15-001",
					slug: "asus-rog-strix-g15",
					description: "Powerful gaming laptop with RGB lighting and high refresh rate display",
					price: 35990000,
					discountPrice: 31990000,
					stock: 25,
					categoryId: gamingCategory.id,
					brandId: asusBrand.id,
					processor: "AMD Ryzen 7 5800H",
					ram: "16GB DDR4",
					storage: "512GB PCIe SSD",
					graphics: "NVIDIA RTX 3060 6GB",
					screenSize: "15.6 inch",
					resolution: "1920x1080",
					refreshRate: "144Hz",
					operatingSystem: "Windows 11",
					weight: 2.3,
					color: "Eclipse Gray",
					isFeatured: true,
					isNewArrival: true,
				},
				{
					name: "Dell XPS 13",
					sku: "DELL-XPS13-001",
					slug: "dell-xps-13",
					description: "Premium ultrabook with stunning display and compact design",
					price: 28990000,
					stock: 15,
					categoryId: businessCategory.id,
					brandId: dellBrand.id,
					processor: "Intel Core i7-1185G7",
					ram: "16GB LPDDR4x",
					storage: "512GB PCIe SSD",
					graphics: "Intel Iris Xe",
					screenSize: "13.4 inch",
					resolution: "1920x1200",
					operatingSystem: "Windows 11",
					weight: 1.2,
					color: "Platinum Silver",
					isFeatured: true,
					isBestSeller: true,
				},
			];

			for (const productData of products) {
				const existing = await productRepository.findOne({ where: { sku: productData.sku } });
				if (!existing) {
					const product = productRepository.create(productData);
					await productRepository.save(product);
				}
			}
			console.log("✅ Sample products created");
		}

		console.log("🎉 Seeding completed successfully!");

		console.log("📝 Login credentials:");
		console.log("Admin: admin@laptopstore.com / admin123");
		console.log("User: user@example.com / user123");
	} catch (error) {
		console.error("❌ Seeding failed:", error);
	} finally {
		await AppDataSource.destroy();
	}
}

seed();
