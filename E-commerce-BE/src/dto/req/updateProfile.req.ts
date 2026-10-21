export class UpdateProfileReq {
	fullName?: string;
	phoneNumber?: string;
	address?: string;
	avatarFile?: Express.Multer.File;
	gender?: string;
}
