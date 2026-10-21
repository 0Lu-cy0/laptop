export class StoreLocationRes {
	id: string;
	name: string;
	address: string;
	ward: string;
	district: string;
	city: string;
	latitude: number;
	longitude: number;
	phone: string;
	email?: string;
	description?: string;
	openingHours?: string;
	isActive: boolean;
	isMain: boolean;
	createdAt: Date;
	updatedAt: Date;

	constructor(partial: Partial<StoreLocationRes>) {
		Object.assign(this, partial);
	}

	static fromEntity(location: any): StoreLocationRes {
		return new StoreLocationRes({
			id: location.id,
			name: location.name,
			address: location.address,
			ward: location.ward,
			district: location.district,
			city: location.city,
			latitude: parseFloat(location.latitude),
			longitude: parseFloat(location.longitude),
			phone: location.phone,
			email: location.email,
			description: location.description,
			openingHours: location.openingHours,
			isActive: location.isActive,
			isMain: location.isMain,
			createdAt: location.createdAt,
			updatedAt: location.updatedAt,
		});
	}
}
