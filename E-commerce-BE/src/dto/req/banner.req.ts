export class CreateBannerReq {
	title!: string;
	sortOrder?: number;
	isActive?: boolean;

	constructor(data?: { title?: string; sortOrder?: number; isActive?: boolean }) {
		if (data) {
			this.title = data.title!;
			this.sortOrder = data.sortOrder;
			this.isActive = data.isActive ?? true; // Mặc định true
		}
	}
}

export class UpdateBannerReq {
	title?: string;
	sortOrder?: number;
	isActive?: boolean;

	constructor(data?: { title?: string; sortOrder?: number; isActive?: boolean }) {
		if (data) {
			this.title = data.title;
			this.sortOrder = data.sortOrder;
			this.isActive = data.isActive;
		}
	}
}
