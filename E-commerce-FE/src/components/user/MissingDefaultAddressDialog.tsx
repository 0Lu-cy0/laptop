import React from "react";
import {
	Dialog,
	DialogTitle,
	DialogContent,
	DialogActions,
	Button,
	Typography,
} from "@mui/material";
import { AddLocationAlt } from "@mui/icons-material";
import { useNavigate } from "react-router-dom";

interface MissingDefaultAddressDialogProps {
	open: boolean;
	onClose: () => void;
}

const MissingDefaultAddressDialog: React.FC<MissingDefaultAddressDialogProps> = ({
	open,
	onClose,
}) => {
	const navigate = useNavigate();

	const handleAddAddress = () => {
		onClose();
		navigate("/addresses");
	};

	return (
		<Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
			<DialogTitle>Chưa có địa chỉ giao hàng mặc định</DialogTitle>
			<DialogContent>
				<Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
					Bạn chưa có địa chỉ giao hàng mặc định trong sổ địa chỉ của mình. Tính năng Mua
					ngay sử dụng địa chỉ mặc định để giao hàng, nên bạn cần thêm một địa chỉ trước
					khi đặt hàng.
				</Typography>
				<Typography variant="body2" color="text.secondary">
					Bấm "Thêm địa chỉ" để đến trang quản lý địa chỉ và thêm địa chỉ mới — địa chỉ đầu
					tiên bạn thêm sẽ được đặt làm mặc định. Sau khi thêm xong, quay lại đây để hoàn
					tất đơn hàng.
				</Typography>
			</DialogContent>
			<DialogActions sx={{ px: 3, pb: 2 }}>
				<Button onClick={onClose}>Để sau</Button>
				<Button variant="contained" onClick={handleAddAddress} startIcon={<AddLocationAlt />}>
					Thêm địa chỉ
				</Button>
			</DialogActions>
		</Dialog>
	);
};

export default MissingDefaultAddressDialog;
