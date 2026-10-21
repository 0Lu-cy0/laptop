export class UserUtils {
	public static removeVietnameseTones(str: string): string {
		str = str.replace(/[àáạảãâầấậẩẫăằắặẳẵ]/g, "a");
		str = str.replace(/[èéẹẻẽêềếệểễ]/g, "e");
		str = str.replace(/[ìíịỉĩ]/g, "i");
		str = str.replace(/[òóọỏõôồốộổỗơờớợởỡ]/g, "o");
		str = str.replace(/[ùúụủũưừứựửữ]/g, "u");
		str = str.replace(/[ỳýỵỷỹ]/g, "y");
		str = str.replace(/đ/g, "d");
		str = str.replace(/[ÀÁẠẢÃÂẦẤẬẨẪĂẰẮẶẲẴ]/g, "A");
		str = str.replace(/[ÈÉẸẺẼÊỀẾỆỂỄ]/g, "E");
		str = str.replace(/[ÌÍỊỈĨ]/g, "I");
		str = str.replace(/[ÒÓỌỎÕÔỒỐỘỔỖƠỜỚỢỞỠ]/g, "O");
		str = str.replace(/[ÙÚỤỦŨƯỪỨỰỬỮ]/g, "U");
		str = str.replace(/[ỲÝỴỶỸ]/g, "Y");
		str = str.replace(/Đ/g, "D");
		str = str.replace(/[^a-zA-Z0-9]/g, "");
		return str;
	}
	public static generateBaseUsername(firstName: string): string {
		const randomNumber = Math.random(); // Generate random number for uniqueness
		const baseUsername = this.removeVietnameseTones(firstName).toLowerCase();
		const sanitizedBase = baseUsername.replace(/\s+/g, "_"); // Replace spaces with underscores
		const numericSuffix = randomNumber.toString().slice(2, 9); // Extract digits from randomNumber
		return `${sanitizedBase}${numericSuffix}`; // Append suffix to base username
	}
}
