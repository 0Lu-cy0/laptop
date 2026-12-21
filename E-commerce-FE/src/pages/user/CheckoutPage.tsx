import React, { useState, useEffect, useMemo, useRef } from "react";
import {
	Container,
	Typography,
	Paper,
	Grid,
	TextField,
	Button,
	Box,
	FormControl,
	FormLabel,
	RadioGroup,
	FormControlLabel,
	Radio,
	Divider,
	Card,
	CardContent,
	CircularProgress,
	Chip,
	Alert,
	Autocomplete,
} from "@mui/material";
import { LocalShipping, Discount, EditLocationAlt } from "@mui/icons-material";
import { useForm } from "react-hook-form";
import { useNavigate } from "react-router-dom";
import { debounce } from "lodash";
import Layout from "../../components/layout/Layout";
import { useCart } from "../../contexts/CartContext";
import { useAuth } from "../../contexts/AuthContext";
import {
	provinces as adminProvinces,
	findProvince,
	findWard,
	AdminProvince,
	AdminWard,
} from "../../data/vietnamAdministrative";
import { orderService } from "../../services/orderService";
import { shippingService, ShippingCalculation } from "../../services/shippingService";
import { couponService, CouponSuggestion, getCouponReasonText } from "../../services/couponService";
import { userService } from "../../services/userService";
import toast from "react-hot-toast";
import { getApiErrorMessage, logApiError } from "../../utils/apiError";

interface CheckoutFormData {
	name: string;
	phone: string;
	street: string;
	city: string;
	ward: string;
	provinceCode: number | null;
	wardCode: number | null;
	paymentMethod: string;
}

interface CheckoutDraft {
	version: 1;
	savedAt: number;
	returnTo: string;
	form: CheckoutFormData;
	selectedItemIds: string[];
	selectedCoupon: string | null;
	couponDiscount: number;
}

// H1/B18: nháp checkout lưu theo từng tài khoản để sống sót qua lần tải
// cứng sang /stepup (và cả khi hết phiên phải đăng nhập lại). TTL khớp
// TTL cờ step-up phía BE (24 giờ); quá hạn thì bỏ, không khôi phục.
const CHECKOUT_DRAFT_STORAGE_PREFIX = "nckh_checkout_draft:v1:";
const CHECKOUT_DRAFT_TTL_MS = 24 * 60 * 60 * 1000;
// Form không còn thu thập Quận/Huyện (cơ cấu hành chính 2 cấp), nhưng
// hợp đồng tạo đơn hiện tại vẫn bắt buộc trường legacy shippingDistrict.
// Giá trị khai rõ "Không áp dụng" giữ hợp đồng mà không bịa ra một quận
// không có thật; khi BE bỏ trường này thì xoá hằng số cùng lúc.
const LEGACY_DISTRICT_NOT_APPLICABLE = "Không áp dụng";

const readCheckoutDraft = (storageKey: string): CheckoutDraft | null => {
	try {
		const raw = window.localStorage.getItem(storageKey);
		if (!raw) return null;
		const parsed = JSON.parse(raw) as CheckoutDraft;
		if (
			parsed.version !== 1 ||
			!parsed.form ||
			!Array.isArray(parsed.selectedItemIds) ||
			!parsed.returnTo?.startsWith("/checkout") ||
			Date.now() - parsed.savedAt > CHECKOUT_DRAFT_TTL_MS
		) {
			return null;
		}
		return parsed;
	} catch {
		return null;
	}
};

const snapshotOfDraft = (draft: CheckoutDraft): string =>
	JSON.stringify({
		form: draft.form,
		selectedItemIds: [...draft.selectedItemIds].sort(),
		selectedCoupon: draft.selectedCoupon,
		couponDiscount: draft.couponDiscount,
	});

const normalizeLocationName = (value: string): string =>
	value
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "")
		.toLowerCase()
		.replace(/^(thanh pho|tinh)\s+/, "")
		.trim();

const findProvinceByName = (name: string): AdminProvince | null => {
	const target = normalizeLocationName(name || "");
	if (!target) return null;
	return (
		adminProvinces.find((province) => normalizeLocationName(province.name) === target) ||
		adminProvinces.find((province) => normalizeLocationName(province.name).includes(target)) ||
		null
	);
};

const findWardByName = (province: AdminProvince, name: string): AdminWard | null => {
	const target = normalizeLocationName(name || "");
	if (!target) return null;
	return province.wards.find((ward) => normalizeLocationName(ward.name) === target) || null;
};

const CheckoutPage: React.FC = () => {
	const [loading, setLoading] = useState(false);
	const [shippingInfo, setShippingInfo] = useState<ShippingCalculation | null>(null);
	const [shippingLoading, setShippingLoading] = useState(false);
	const [couponSuggestions, setCouponSuggestions] = useState<CouponSuggestion[]>([]);
	const [selectedCoupon, setSelectedCoupon] = useState<string | null>(null);
	const [couponDiscount, setCouponDiscount] = useState(0);
	const [orderPlaced, setOrderPlaced] = useState(false);
	const [cartSeen, setCartSeen] = useState(false);
	const [cartLoadTimedOut, setCartLoadTimedOut] = useState(false);
	const [selectedProvince, setSelectedProvince] = useState<AdminProvince | null>(null);
	const [selectedWard, setSelectedWard] = useState<AdminWard | null>(null);
	const [locationError, setLocationError] = useState("");
	// Nguồn của số điện thoại đang điền sẵn để hiển thị rõ cho người dùng:
	// hồ sơ đăng ký, địa chỉ mặc định, hoặc null khi tự nhập/sửa tay.
	const [phoneSource, setPhoneSource] = useState<"profile" | "address" | null>(null);
	const submittingRef = useRef(false);

	const { cart, selectedItems, getSelectedTotalPrice, refreshCart, restoreSelectedItems } =
		useCart();
	const { user } = useAuth();
	const userIdentity = String(
		(user as any)?.id || user?.email || user?.userName || "",
	)
		.trim()
		.toLowerCase();
	const draftStorageKey = userIdentity
		? CHECKOUT_DRAFT_STORAGE_PREFIX + userIdentity
		: null;
	const initialDraftRef = useRef<CheckoutDraft | null | undefined>(undefined);
	if (initialDraftRef.current === undefined) {
		initialDraftRef.current = draftStorageKey ? readCheckoutDraft(draftStorageKey) : null;
	}
	const draftRestoreAppliedRef = useRef(false);
	const draftRestoredRef = useRef(false);
	const skipNextAutosaveRef = useRef(false);
	const baselineSnapshotRef = useRef<string | null>(null);
	const userEditedRef = useRef(false);

	const navigate = useNavigate();
	const {
		register,
		handleSubmit,
		watch,
		setValue,
		getValues,
		reset,
		formState: { errors, isDirty },
	} = useForm<CheckoutFormData>({
		defaultValues: {
			name: "",
			phone: "",
			street: "",
			city: "",
			ward: "",
			provinceCode: null,
			wardCode: null,
			paymentMethod: "cod",
		},
	});

	const resolveLocation = (
		provinceCode: number | null | undefined,
		wardCode: number | null | undefined,
		cityName: string,
		wardName: string,
	): { province: AdminProvince | null; ward: AdminWard | null } => {
		const province =
			(provinceCode ? findProvince(provinceCode) : undefined) ||
			findProvinceByName(cityName);
		const ward = province
			? (wardCode ? findWard(province.code, wardCode) : undefined) ||
				findWardByName(province, wardName)
			: null;
		return { province: province || null, ward: ward || null };
	};

	const applyLocation = (
		province: AdminProvince | null,
		ward: AdminWard | null,
		markDirty = false,
	) => {
		setSelectedProvince(province);
		setSelectedWard(ward);
		setValue("city", province?.name || "", { shouldDirty: markDirty });
		setValue("ward", ward?.name || "", { shouldDirty: markDirty });
		setValue("provinceCode", province?.code ?? null, { shouldDirty: markDirty });
		setValue("wardCode", ward?.code ?? null, { shouldDirty: markDirty });
		if (province && ward) {
			setLocationError("");
		}
	};

	
	// Tự điền họ tên + số điện thoại từ hồ sơ đăng ký để người dùng không
	// phải nhập lại. Địa chỉ mặc định (nếu có) nạp sau sẽ ghi đè và đổi
	// nguồn hiển thị. Không ghi đè nội dung người dùng đã sửa tay và không
	// đụng vào nháp checkout đang chờ khôi phục.
	useEffect(() => {
		if (initialDraftRef.current || userEditedRef.current || !user) {
			return;
		}
		if (!getValues("name") && user.fullName) {
			setValue("name", user.fullName);
		}
		if (!getValues("phone") && user.phoneNumber) {
			setValue("phone", user.phoneNumber);
			setPhoneSource("profile");
		}
	}, [user, getValues, setValue]);

	useEffect(() => {
		// Có nháp chờ khôi phục thì địa chỉ mặc định không được ghi đè lên nháp.
		if (initialDraftRef.current) {
			return;
		}
		const loadDefaultAddress = async () => {
			try {
				const defaultAddress = await userService.getDefaultAddress();
				if (defaultAddress && !userEditedRef.current) {
					setValue("name", defaultAddress.recipientName);
					setValue("phone", defaultAddress.recipientPhone);
					setPhoneSource("address");
					setValue("street", defaultAddress.streetAddress);
					const location = resolveLocation(
						(defaultAddress as any).provinceCode ?? null,
						(defaultAddress as any).wardCode ?? null,
						defaultAddress.city,
						defaultAddress.ward,
					);
					applyLocation(location.province, location.ward);
				}
			} catch (error) {
				console.error("Failed to load default address:", error);
			}
		};

		loadDefaultAddress();
		// resolveLocation/applyLocation là helper nội bộ ổn định theo dữ liệu tĩnh.
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [setValue]);

	const formValues = watch();
	const street = formValues.street;
	const ward = formValues.ward;
	const city = formValues.city;
	
	const items = useMemo(
		() => cart?.items.filter((item) => selectedItems.has(item.id)) || [],
		[cart?.items, selectedItems],
	);

	// Đánh dấu khi người dùng thật sự gõ/sửa form để địa chỉ mặc định nạp
	// chậm không ghi đè lên nội dung đang nhập (guard mất dữ liệu form).
	useEffect(() => {
		const subscription = watch((_value, { type }) => {
			if (type === "change") {
				userEditedRef.current = true;
			}
		});
		return () => subscription.unsubscribe();
	}, [watch]);

	const buildDraft = (form: CheckoutFormData): CheckoutDraft => ({
		version: 1,
		savedAt: Date.now(),
		returnTo: "/checkout",
		form: {
			name: form.name || "",
			phone: form.phone || "",
			street: form.street || "",
			city: selectedProvince?.name || form.city || "",
			ward: selectedWard?.name || form.ward || "",
			provinceCode: selectedProvince?.code ?? form.provinceCode ?? null,
			wardCode: selectedWard?.code ?? form.wardCode ?? null,
			paymentMethod: form.paymentMethod || "cod",
		},
		selectedItemIds: Array.from(selectedItems),
		selectedCoupon,
		couponDiscount,
	});

	const saveDraft = (draft: CheckoutDraft) => {
		if (!draftStorageKey) return;
		try {
			window.localStorage.setItem(draftStorageKey, JSON.stringify(draft));
		} catch {
			// localStorage không khả dụng — bỏ qua, luồng chính không được gãy.
		}
	};

	const clearDraft = () => {
		if (!draftStorageKey) return;
		try {
			window.localStorage.removeItem(draftStorageKey);
		} catch {
			// Bỏ qua khi localStorage không khả dụng.
		}
	};

	// H1: khôi phục nháp sau khi quay lại từ /stepup. Nháp được TIÊU THỤ
	// (xoá khoá) ngay khi khôi phục xong; lựa chọn món áp qua CartContext
	// nên đồng thời được lưu bền theo cơ chế E11.
	useEffect(() => {
		const draft = initialDraftRef.current;
		if (!draft || draftRestoreAppliedRef.current || !cart) {
			return;
		}
		draftRestoreAppliedRef.current = true;
		reset(draft.form);
		const location = resolveLocation(
			draft.form.provinceCode,
			draft.form.wardCode,
			draft.form.city,
			draft.form.ward,
		);
		setSelectedProvince(location.province);
		setSelectedWard(location.ward);
		setSelectedCoupon(draft.selectedCoupon);
		setCouponDiscount(draft.couponDiscount);
		restoreSelectedItems(draft.selectedItemIds);
		baselineSnapshotRef.current = snapshotOfDraft(draft);
		skipNextAutosaveRef.current = true;
		draftRestoredRef.current = true;
		clearDraft();
		toast.success("Đã khôi phục thông tin thanh toán bạn đang nhập trước khi xác thực lại.");
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [cart, reset, restoreSelectedItems, draftStorageKey]);

	// Tự lưu nháp khi nội dung đã lệch khỏi mốc ban đầu (địa chỉ mặc định /
	// nháp vừa khôi phục). Chỉ xem là "đã sửa" khi form bẩn (react-hook-form)
	// hoặc lựa chọn món/coupon khác mốc — tránh biến chính địa chỉ mặc
	// định thành một bản nháp cũ ghi đè lần sau.
	useEffect(() => {
		if (!draftStorageKey || !cart) {
			return;
		}
		if (skipNextAutosaveRef.current) {
			skipNextAutosaveRef.current = false;
			return;
		}
		const draft = buildDraft(formValues);
		const snapshot = snapshotOfDraft(draft);
		const baseline = baselineSnapshotRef.current;
		if (!baseline) {
			if (!isDirty) {
				baselineSnapshotRef.current = snapshot;
			}
			return;
		}
		if (snapshot === baseline) {
			clearDraft();
			return;
		}
		let baselineDraft: CheckoutDraft | null = null;
		try {
			baselineDraft = JSON.parse(baseline) as CheckoutDraft;
		} catch {
			baselineDraft = null;
		}
		const selectionOrCouponChanged =
			!baselineDraft ||
			JSON.stringify([...draft.selectedItemIds].sort()) !==
				JSON.stringify([...(baselineDraft.selectedItemIds || [])].sort()) ||
			draft.selectedCoupon !== baselineDraft.selectedCoupon ||
			draft.couponDiscount !== baselineDraft.couponDiscount;
		if (!isDirty && !selectionOrCouponChanged) {
			// Thay đổi lập trình (vd địa chỉ mặc định nạp xong): dời mốc
			// theo, không tạo nháp.
			baselineSnapshotRef.current = snapshot;
			clearDraft();
			return;
		}
		saveDraft(draft);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [
		formValues,
		selectedItems,
		selectedCoupon,
		couponDiscount,
		selectedProvince,
		selectedWard,
		cart,
		draftStorageKey,
		isDirty,
	]);

	const formatPrice = (price: number) => {
		return new Intl.NumberFormat("vi-VN", {
			style: "currency",
			currency: "VND",
		}).format(price);
	};

	
	const calculateShipping = useMemo(
		() =>
			debounce(async (street: string, ward: string, city: string) => {
				if (!street || !ward || !city) {
					return;
				}

				try {
					setShippingLoading(true);
					// API tính ship còn nhận tham số legacy "district": truyền
					// xã/phường làm địa danh cấp dưới tỉnh để geocode đúng
					// theo cơ cấu 2 cấp (không còn quận/huyện).
					const result = await shippingService.calculateShipping({
						address: street,
						district: ward,
						city,
						orderTotal: getSelectedTotalPrice(),
					});
					setShippingInfo(result);
				} catch (error) {
					logApiError("Shipping calculation error:", error);
					toast.error(
						getApiErrorMessage(
							error,
							error instanceof Error && error.message
								? error.message
								: "Không thể tính phí vận chuyển",
						),
					);
				} finally {
					setShippingLoading(false);
				}
			}, 1500),
		[getSelectedTotalPrice],
	);

	
	useEffect(() => {
		const loadCouponSuggestions = async () => {
			try {
				const selectedCartItems = items; 
				if (selectedCartItems.length === 0) {
					return;
				}

				const orderData = {
					orderTotal: getSelectedTotalPrice(),
					items: selectedCartItems.map((item) => ({
						productId: item.product.id,
						categoryId: item.product.category.id,
						brandId: item.product.brand.id,
						quantity: item.quantity,
						price: parseFloat(item.price),
					})),
				};

				const suggestions = await couponService.getSuggestedCoupons(orderData);
				setCouponSuggestions(suggestions);
			} catch (error) {
				console.error("❌ Failed to load coupon suggestions:", error);
			}
		};

		loadCouponSuggestions();
	}, [cart, selectedItems, getSelectedTotalPrice, items]);
	useEffect(() => {
		if (street && ward && city) {
			calculateShipping(street, ward, city);
		}
	}, [street, ward, city, calculateShipping]);

	
	const applyCoupon = (suggestion: CouponSuggestion) => {
		if (!suggestion.canApply) {
			toast.error(getCouponReasonText(suggestion.reason, suggestion.coupon));
			return;
		}
		setSelectedCoupon(suggestion.coupon.code);
		setCouponDiscount(suggestion.discount);
		toast.success(`Đã áp dụng mã ${suggestion.coupon.code}`);
	};

	
	const removeCoupon = () => {
		setSelectedCoupon(null);
		setCouponDiscount(0);
		toast.success("Đã xóa mã giảm giá");
	};

	
	const getFinalTotal = () => {
		const subtotal = getSelectedTotalPrice();
		const shipping = shippingInfo?.shippingFee || 0;
		return subtotal + shipping - couponDiscount;
	};

	const onSubmit = async (data: CheckoutFormData) => {
		// Chống gửi trùng (B2): khoá đồng bộ ngay khi vào hàm, trước mọi await,
		// nên cú click thứ hai / phím Enter lặp lại bị bỏ qua dù React chưa render
		// lại trạng thái disabled của nút.
		if (submittingRef.current) {
			return;
		}
		submittingRef.current = true;
		try {
			setLoading(true);

			// H1: chụp nháp NGAY TRƯỚC lời gọi tạo đơn — đây là điểm có thể
			// bị cổng step-up đẩy sang /stepup bằng tải cứng toàn trang.
			// Nháp cũng đã được tự lưu khi người dùng sửa form, lần chụp này
			// bảo đảm cả lựa chọn món/coupon mới nhất.
			saveDraft(buildDraft(data));

			if (!selectedProvince || !selectedWard) {
				setLocationError("Vui lòng chọn tỉnh/thành phố và xã/phường");
				return;
			}

			const orderData: any = {
				cartItemIds: items.map((item) => item.id),
				shippingAddress: data.street,
				shippingWard: selectedWard.name,
				shippingDistrict: LEGACY_DISTRICT_NOT_APPLICABLE,
				shippingCity: selectedProvince.name,
				shippingPhone: data.phone,
				customerName: data.name,
				paymentMethod: (data.paymentMethod || "cod").toUpperCase() as "COD" | "MOMO",
			};

			
			if (selectedCoupon) {
				orderData.couponCode = selectedCoupon;
			}

			const result = await orderService.createOrderFromSelectedItems(orderData);

			// Đặt đơn đã xong: nháp hết vai trò, xoá để lần checkout sau
			// không khôi phục lại thông tin của đơn này.
			clearDraft();

			// G-F4/B7: KHÔNG clearCart() ở đây — lệnh đó gọi DELETE /cart/clear,
			// xoá TOÀN BỘ giỏ server kể cả món user không mua. BE đã tự gỡ đúng
			// các món đã đặt khi tạo đơn, nên chỉ cần nạp lại giỏ để đồng bộ.
			// setOrderPlaced(true) chặn guard "chưa chọn món" đá ngược về /cart
			// trong lúc trạng thái giỏ đang được làm mới.
			setOrderPlaced(true);
			await refreshCart();

			if (result.paymentUrl) {
				
				window.location.href = result.paymentUrl;
			} else {
				toast.success("Đặt hàng thành công!");
				navigate("/orders");
			}
		} catch (error: any) {
			logApiError("Checkout error:", error);
			toast.error(getApiErrorMessage(error, "Có lỗi xảy ra khi đặt hàng"));
		} finally {
			submittingRef.current = false;
			setLoading(false);
		}
	};

	
	useEffect(() => {
		if (cart !== null) {
			setCartSeen(true);
			setCartLoadTimedOut(false);
			return;
		}
		// H4/C10: giỏ không nạp được (mất phiên/lỗi mạng) không được kẹt ở
		// spinner vô hạn — sau 6 giây hiện lời giải thích + nút thử lại.
		const timer = setTimeout(() => setCartLoadTimedOut(true), 6000);
		return () => clearTimeout(timer);
	}, [cart]);
	return (
		<Layout>
			<Container maxWidth="lg" sx={{ py: 4 }}>
				<Typography variant="h4" component="h1" gutterBottom>
					Thanh toán
				</Typography>

				{!cartSeen && cartLoadTimedOut ? (
					<Alert severity="warning" sx={{ mt: 2 }}>
						<Typography variant="subtitle1" gutterBottom>
							Chưa tải được giỏ hàng
						</Typography>
						<Typography variant="body2" sx={{ mb: 2 }}>
							Phiên đăng nhập có thể đã hết hạn hoặc kết nối bị gián đoạn.
							Thông tin bạn đã nhập ở trang này được giữ trong bản nháp của
							tài khoản — hãy thử tải lại; nếu vẫn không được, quay về giỏ
							hàng rồi vào lại thanh toán.
						</Typography>
						<Box sx={{ display: "flex", gap: 1 }}>
							<Button
								variant="contained"
								onClick={() => {
									setCartLoadTimedOut(false);
									refreshCart();
								}}
							>
								Thử tải lại
							</Button>
							<Button variant="outlined" onClick={() => navigate("/cart")}>
								Về giỏ hàng
							</Button>
						</Box>
					</Alert>
				) : !cartSeen ? (
					<Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
						<CircularProgress />
					</Box>
				) : items.length === 0 && !orderPlaced ? (
					<Alert severity="info" sx={{ mt: 2 }}>
						<Typography variant="subtitle1" gutterBottom>
							Bạn chưa chọn sản phẩm nào để thanh toán
						</Typography>
						<Typography variant="body2" sx={{ mb: 2 }}>
							Trang thanh toán chỉ gồm các sản phẩm bạn đã tích chọn trong giỏ
							hàng. Hãy quay lại giỏ hàng, chọn ít nhất một sản phẩm rồi bấm
							&quot;Mua hàng&quot; để tiếp tục.
						</Typography>
						<Button variant="contained" onClick={() => navigate("/cart")}>
							Về giỏ hàng
						</Button>
					</Alert>
				) : (
				<Grid container spacing={3}>
					<Grid item xs={12} md={8}>
						<Paper sx={{ p: 3 }}>
							<Box
								sx={{
									display: "flex",
									justifyContent: "space-between",
									alignItems: "center",
									mb: 2,
								}}
							>
								<Typography variant="h6">Thông tin giao hàng</Typography>
								<Button
									variant="outlined"
									size="small"
									startIcon={<EditLocationAlt />}
									onClick={() => navigate("/addresses")}
								>
									Đổi địa chỉ
								</Button>
							</Box>{" "}
							<Box component="form" onSubmit={handleSubmit(onSubmit)}>
								<Grid container spacing={2}>
									<Grid item xs={12} sm={6}>
										<TextField
											{...register("name", { required: "Họ tên là bắt buộc" })}
											fullWidth
											label="Họ và tên"
											error={!!errors.name}
											helperText={errors.name?.message}
										/>
									</Grid>
									<Grid item xs={12} sm={6}>
										<TextField
											{...register("phone", {
												required: "Số điện thoại là bắt buộc",
												onChange: () => setPhoneSource(null),
											})}
											fullWidth
											label="Số điện thoại"
											error={!!errors.phone}
											helperText={
											errors.phone?.message ||
											(phoneSource === "profile"
												? "Số điện thoại từ hồ sơ của bạn. Sửa trực tiếp nếu muốn dùng số khác."
												: phoneSource === "address"
													? "Số điện thoại từ địa chỉ mặc định. Sửa trực tiếp nếu muốn dùng số khác."
													: undefined)
											}
										/>
									</Grid>
									<Grid item xs={12}>
										<TextField
											{...register("street", { required: "Địa chỉ là bắt buộc" })}
											fullWidth
											label="Địa chỉ cụ thể"
											error={!!errors.street}
											helperText={errors.street?.message}
										/>
									</Grid>
									<Grid item xs={12} sm={6}>
										<Autocomplete
											options={adminProvinces}
											getOptionLabel={(option) => option.name}
											isOptionEqualToValue={(option, value) => option.code === value.code}
											value={selectedProvince}
											onChange={(_, newValue) => {
												userEditedRef.current = true;
												setSelectedProvince(newValue);
												setSelectedWard(null);
												setValue("city", newValue?.name || "", { shouldDirty: true });
												setValue("provinceCode", newValue?.code ?? null, {
													shouldDirty: true,
												});
												setValue("ward", "", { shouldDirty: true });
												setValue("wardCode", null, { shouldDirty: true });
												setLocationError("");
											}}
											renderInput={(params) => (
												<TextField
													{...params}
													label="Tỉnh/Thành phố"
													placeholder="Chọn tỉnh/thành phố"
													error={!!locationError && !selectedProvince}
												/>
											)}
										/>
									</Grid>
									<Grid item xs={12} sm={6}>
										<Autocomplete
											options={selectedProvince ? selectedProvince.wards : []}
											getOptionLabel={(option) => option.name}
											isOptionEqualToValue={(option, value) => option.code === value.code}
											value={selectedWard}
											onChange={(_, newValue) => {
												userEditedRef.current = true;
												setSelectedWard(newValue);
												setValue("ward", newValue?.name || "", { shouldDirty: true });
												setValue("wardCode", newValue?.code ?? null, {
													shouldDirty: true,
												});
												if (newValue) setLocationError("");
											}}
											disabled={!selectedProvince}
											renderInput={(params) => (
												<TextField
													{...params}
													label="Xã/Phường/Đặc khu"
													placeholder={
														selectedProvince ? "Chọn xã/phường" : "Chọn tỉnh/thành phố trước"
													}
													error={!!locationError && !!selectedProvince && !selectedWard}
													helperText={
														!selectedProvince ? "Chọn tỉnh/thành phố trước" : undefined
													}
												/>
											)}
										/>
									</Grid>
									{locationError && (
										<Grid item xs={12}>
											<Typography variant="body2" color="error">
												{locationError}
											</Typography>
										</Grid>
									)}
								</Grid>
								<Divider sx={{ my: 3 }} />
								<FormControl component="fieldset">
									<FormLabel component="legend">Phương thức thanh toán</FormLabel>
									<RadioGroup defaultValue="cod">
										<FormControlLabel
											{...register("paymentMethod")}
											value="cod"
											control={<Radio />}
											label="Thanh toán khi nhận hàng (COD)"
										/>
										<FormControlLabel
											{...register("paymentMethod")}
											value="momo"
											control={<Radio />}
											label="Ví điện tử MoMo"
										/>
										<FormControlLabel
											{...register("paymentMethod")}
											value="bank"
											control={<Radio />}
											label="Chuyển khoản ngân hàng"
											disabled
										/>
									</RadioGroup>
								</FormControl>{" "}
								<Box sx={{ mt: 3 }}>
									<Button type="submit" variant="contained" size="large" disabled={loading}>
										{loading ? "Đang xử lý..." : "Đặt hàng"}
									</Button>
								</Box>
							</Box>
						</Paper>
					</Grid>

					<Grid item xs={12} md={4}>
						<Paper sx={{ p: 3 }}>
							<Typography variant="h6" gutterBottom>
								Đơn hàng của bạn
							</Typography>
							{items.map((item) => (
								<Card key={item.id} sx={{ mb: 2 }}>
									<CardContent sx={{ p: 2, "&:last-child": { pb: 2 } }}>
										<Typography variant="body2" gutterBottom>
											{item.product.name}
										</Typography>
										<Box sx={{ display: "flex", justifyContent: "space-between" }}>
											<Typography variant="body2" color="text.secondary">
												{item.quantity} x {formatPrice(parseFloat(item.price))}
											</Typography>
											<Typography variant="body2" fontWeight={500}>
												{formatPrice(parseFloat(item.totalPrice))}
											</Typography>
										</Box>
									</CardContent>
								</Card>
							))}{" "}
							<Divider sx={{ my: 2 }} />
							<Box sx={{ display: "flex", justifyContent: "space-between", mb: 1 }}>
								<Typography>Tạm tính:</Typography>
								<Typography>{formatPrice(getSelectedTotalPrice())}</Typography>
							</Box>
							<Box
								sx={{
									display: "flex",
									justifyContent: "space-between",
									mb: 1,
									alignItems: "center",
								}}
							>
								<Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
									<LocalShipping fontSize="small" />
									<Typography>Phí vận chuyển:</Typography>
								</Box>
								{shippingLoading ? (
									<CircularProgress size={20} />
								) : shippingInfo ? (
									<Box sx={{ textAlign: "right" }}>
										<Box sx={{ display: "flex", justifyContent: "flex-end", alignItems: "center" }}>
											{shippingInfo.freeShipping ? (
												<Chip label="Miễn phí" color="success" size="small" />
											) : (
												<Typography>{formatPrice(shippingInfo.shippingFee)}</Typography>
											)}
										</Box>
										<Typography variant="caption" color="text.secondary">
											~{shippingInfo.distance.toFixed(1)}km,{" "}
											{shippingInfo.estimatedTime} phút
										</Typography>
									</Box>
								) : (
									<Typography color="text.secondary">
										{street && ward && city
											? "Sẽ được tính khi đặt đơn"
											: "Nhập địa chỉ để tính"}
									</Typography>
								)}
							</Box>
							{selectedCoupon && (
								<Box sx={{ display: "flex", justifyContent: "space-between", mb: 1 }}>
									<Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
										<Discount fontSize="small" color="error" />
										<Typography>Giảm giá:</Typography>
									</Box>
									<Typography color="error">-{formatPrice(couponDiscount)}</Typography>
								</Box>
							)}
							<Divider sx={{ my: 2 }} />
							<Box sx={{ display: "flex", justifyContent: "space-between" }}>
								<Typography variant="h6">{shippingInfo ? "Tổng cộng:" : "Tổng tạm tính:"}</Typography>
								<Typography variant="h6" color="primary">
									{formatPrice(getFinalTotal())}
								</Typography>
							</Box>
							{!shippingInfo && (
								<Typography
									variant="caption"
									color="text.secondary"
									sx={{ display: "block", mt: 0.5 }}
								>
									Chưa gồm phí vận chuyển — phí ship sẽ được tính khi đặt đơn.
								</Typography>
							)}
							{couponSuggestions.length > 0 && (
								<>
									<Divider sx={{ my: 2 }} />
									<Box>
										<Typography
											variant="subtitle2"
											gutterBottom
											sx={{ display: "flex", alignItems: "center", gap: 1 }}
										>
											<Discount fontSize="small" />
											Mã giảm giá khả dụng
										</Typography>
										{couponSuggestions.slice(0, 3).map((suggestion) => (
											<Card
												key={suggestion.coupon.code}
												sx={{
													mb: 1,
													border:
														selectedCoupon === suggestion.coupon.code ? 2 : 1,
													borderColor:
														selectedCoupon === suggestion.coupon.code
															? "primary.main"
															: "divider",
													opacity: suggestion.canApply ? 1 : 0.6,
												}}
											>
												<CardContent sx={{ p: 1.5, "&:last-child": { pb: 1.5 } }}>
													<Box
														sx={{
															display: "flex",
															justifyContent: "space-between",
															alignItems: "center",
														}}
													>
														<Box sx={{ flex: 1 }}>
															<Typography
																variant="body2"
																fontWeight="bold"
															>
																{suggestion.coupon.code}
															</Typography>
															<Typography
																variant="caption"
																color="text.secondary"
															>
																{suggestion.canApply
																	? `Giảm ${formatPrice(suggestion.discount)}`
																	: "Chưa đủ điều kiện áp dụng"}
															</Typography>
														</Box>
														{selectedCoupon === suggestion.coupon.code ? (
															<Button
																size="small"
																onClick={removeCoupon}
																variant="outlined"
															>
																Xóa
															</Button>
														) : (
															<Button
																size="small"
																onClick={() => applyCoupon(suggestion)}
																disabled={!suggestion.canApply}
																variant="contained"
															>
																Áp dụng
															</Button>
														)}
													</Box>
													{!suggestion.canApply && (
														<Alert severity="warning" sx={{ mt: 1, py: 0 }}>
															<Typography variant="caption">
																{getCouponReasonText(suggestion.reason, suggestion.coupon)}
															</Typography>
														</Alert>
													)}
												</CardContent>
											</Card>
										))}
									</Box>
								</>
							)}
						</Paper>
					</Grid>
				</Grid>
				)}
			</Container>
		</Layout>
	);
};

export default CheckoutPage;
