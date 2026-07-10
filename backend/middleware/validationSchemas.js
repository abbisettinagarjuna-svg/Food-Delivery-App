const { z } = require('zod');

// --- Helper Schemas ---
const addressSchema = z.object({
  street: z.string({ required_error: 'Street is required' }).min(1, 'Street cannot be empty'),
  city: z.string({ required_error: 'City is required' }).min(1, 'City cannot be empty'),
  state: z.string({ required_error: 'State is required' }).min(1, 'State cannot be empty'),
  zip: z.string({ required_error: 'ZIP code is required' }).min(1, 'ZIP code cannot be empty'),
});

const profileAddressSchema = z.object({
  _id: z.string().optional(),
  street: z.string().min(1, 'Street cannot be empty'),
  city: z.string().min(1, 'City cannot be empty'),
  state: z.string().min(1, 'State cannot be empty'),
  zip: z.string().min(1, 'ZIP code cannot be empty'),
  isDefault: z.coerce.boolean().optional().default(false),
});

const orderItemSchema = z.object({
  menuItemId: z.string({ required_error: 'MenuItem ID is required' }).min(1, 'MenuItem ID cannot be empty'),
  name: z.string({ required_error: 'Item name is required' }).min(1, 'Item name cannot be empty'),
  quantity: z.number({ required_error: 'Quantity is required' }).int().min(1, 'Quantity must be at least 1'),
  price: z.number({ required_error: 'Price is required' }).min(0, 'Price cannot be negative'),
  image: z.string().optional().nullable(),
  isVeg: z.coerce.boolean().optional().default(false),
  restaurantId: z.string().optional().nullable(),
});

const offerSchema = z.object({
  code: z.string().optional(),
  discount: z.coerce.number().optional(),
  minAmount: z.coerce.number().optional(),
  applicableItemId: z.string().optional().nullable(),
  applicableItemName: z.string().optional().nullable(),
  active: z.coerce.boolean().optional().default(true),
});

// --- Main Validation Schemas ---

// 1. Registration Schema
const registerSchema = z.object({
  name: z.string({ required_error: 'Name is required' }).min(2, 'Name must be at least 2 characters'),
  email: z.string({ required_error: 'Email is required' }).email('Please enter a valid email address'),
  password: z.string({ required_error: 'Password is required' }).min(8, 'Password must be at least 8 characters long'),
  phone: z.string({ required_error: 'Phone number is required' }).min(10, 'Phone number must be at least 10 characters'),
  role: z.enum(['customer', 'restaurant', 'delivery']).optional().default('customer'),
  
  // Restaurant-specific fields
  restaurantName: z.string().optional(),
  restaurantAddress: z.string().optional(),
  restaurantImage: z.string().optional(),
  
  // Delivery-specific fields
  vehicleType: z.string().optional(),
  vehicleNumber: z.string().optional(),
  profileImage: z.string().optional(),
  
  // KYC details (for partners)
  documentType: z.string().optional(),
  documentNumber: z.string().optional(),
});

// 2. Login Schema
const loginSchema = z.object({
  email: z.string({ required_error: 'Email is required' }).email('Please enter a valid email address'),
  password: z.string({ required_error: 'Password is required' }).min(1, 'Password is required'),
});

// 3. Update Profile Schema
const updateProfileSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters').optional(),
  phone: z.string().min(10, 'Phone number must be at least 10 characters').optional(),
  addresses: z.array(profileAddressSchema).optional(),
});

// 4. Update KYC Schema
const updateKycSchema = z.object({
  documentType: z.string({ required_error: 'Document type is required' }).min(1, 'Document type is required'),
  documentNumber: z.string({ required_error: 'Document number is required' }).min(1, 'Document number is required'),
});

// 5. Order Schema (Handles Food and Ride orders conditionally)
const orderSchema = z.object({
  orderType: z.enum(['food', 'ride']).optional().default('food'),
  paymentMethod: z.enum(['UPI', 'Card', 'COD'], { required_error: 'Payment method is required' }),
  address: addressSchema,
  pickupAddress: addressSchema.optional().nullable(),
  items: z.array(orderItemSchema).optional().nullable(),
  subtotal: z.number().min(0).optional().nullable(),
  deliveryFee: z.number({ required_error: 'Delivery fee is required' }).min(0, 'Delivery fee cannot be negative'),
  taxes: z.number().min(0).optional().nullable(),
  promoDiscount: z.number().min(0).optional().nullable(),
  promoCode: z.string().optional().nullable(),
  total: z.number({ required_error: 'Total is required' }).min(0, 'Total cannot be negative'),
  distance: z.number().min(0).optional().nullable(),
  instruction: z.string().optional().nullable(),
  walletAmountUsed: z.number().min(0).optional().nullable(),
  restaurantId: z.string().optional().nullable(),
}).superRefine((data, ctx) => {
  if (data.orderType === 'ride') {
    if (!data.pickupAddress) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['pickupAddress'],
        message: 'Pickup address is required for ride orders',
      });
    }
  } else {
    // food order
    if (!data.items || data.items.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['items'],
        message: 'At least one item is required for food orders',
      });
    }
    if (data.subtotal === undefined || data.subtotal === null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['subtotal'],
        message: 'Subtotal is required for food orders',
      });
    }
    if (data.taxes === undefined || data.taxes === null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['taxes'],
        message: 'Taxes are required for food orders',
      });
    }
  }
});

// 6. Order Status Update Schema (General status update)
const orderStatusUpdateSchema = z.object({
  status: z.enum(['Placed', 'Confirmed', 'Preparing', 'Out for Delivery', 'Delivered', 'Completed', 'Cancelled'], {
    required_error: 'Status is required'
  }),
});

// 7. Order Review Schema (Customer reviews restaurant)
const orderReviewSchema = z.object({
  rating: z.coerce.number({ required_error: 'Rating is required' }).int().min(1, 'Rating must be between 1 and 5').max(5, 'Rating must be between 1 and 5'),
  comment: z.string().optional().default(''),
});

// 8. Rider Review Schema (Customer reviews rider)
const riderReviewSchema = z.object({
  rating: z.coerce.number({ required_error: 'Rating is required' }).int().min(1, 'Rating must be between 1 and 5').max(5, 'Rating must be between 1 and 5'),
  comment: z.string().optional().default(''),
  tipAmount: z.coerce.number().min(0, 'Tip amount cannot be negative').optional().default(0),
});

// 9. Create Menu Item Schema
const createMenuItemSchema = z.object({
  name: z.string({ required_error: 'Menu item name is required' }).min(1, 'Name cannot be empty'),
  description: z.string().optional().default(''),
  price: z.coerce.number({ required_error: 'Price is required' }).positive('Price must be a positive number'),
  image: z.string({ required_error: 'Image is required' }).min(1, 'Image URL cannot be empty'),
  isVeg: z.coerce.boolean().optional().default(false),
  category: z.string({ required_error: 'Category is required' }).min(1, 'Category cannot be empty'),
  isAvailable: z.coerce.boolean().optional().default(true),
});

// 10. Update Menu Item Schema
const updateMenuItemSchema = z.object({
  name: z.string().min(1, 'Name cannot be empty').optional(),
  description: z.string().optional(),
  price: z.coerce.number().positive('Price must be a positive number').optional(),
  image: z.string().min(1, 'Image URL cannot be empty').optional(),
  isVeg: z.coerce.boolean().optional(),
  category: z.string().min(1, 'Category cannot be empty').optional(),
  isAvailable: z.coerce.boolean().optional(),
});

// 11. Restaurant Profile Schema
const restaurantProfileSchema = z.object({
  name: z.string().min(1, 'Restaurant name cannot be empty').optional(),
  image: z.string().min(1, 'Image URL cannot be empty').optional(),
  address: z.string().min(1, 'Address cannot be empty').optional(),
  cuisineTags: z.array(z.string()).optional(),
  isPureVeg: z.coerce.boolean().optional(),
  deliveryTime: z.coerce.number().int().min(5, 'Delivery time must be at least 5 minutes').max(180, 'Delivery time cannot exceed 180 minutes').optional(),
  isClosed: z.coerce.boolean().optional(),
  offers: z.array(offerSchema).optional(),
});

// 12. Verify Payment Schema
const verifyPaymentSchema = z.object({
  paymentId: z.string().optional().nullable(),
  orderId: z.string().optional().nullable(),
  method: z.string({ required_error: 'Payment method is required' }).min(1, 'Payment method is required'),
});

// 13. Delivery Status Update Schema (Rider mode)
const deliveryStatusUpdateSchema = z.object({
  status: z.enum(['Confirmed', 'Preparing', 'Out for Delivery', 'Delivered'], {
    required_error: 'Status is required'
  }),
});

// 14. Withdrawal Request Schema
const withdrawSchema = z.object({
  amount: z.coerce.number({ required_error: 'Withdrawal amount is required' }).positive('Withdrawal amount must be greater than zero'),
});

// 15. Availability Schema
const availabilitySchema = z.object({
  isAvailable: z.coerce.boolean({ required_error: 'isAvailable is required' }),
});

// 16. Services Schema
const servicesSchema = z.object({
  activeFoodDelivery: z.coerce.boolean().optional(),
  activeRide: z.coerce.boolean().optional(),
});

// 17. Search Query Schema
const searchQuerySchema = z.object({
  q: z.string().optional().default(''),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
  sortBy: z.string().optional().default('relevance'),
  lat: z.coerce.number().optional().nullable(),
  lng: z.coerce.number().optional().nullable(),
  isPureVeg: z.coerce.boolean().optional(),
  isOpen: z.coerce.boolean().optional(),
  minRating: z.coerce.number().optional(),
  maxDeliveryTime: z.coerce.number().optional(),
  priceRange: z.string().optional(),
  cuisine: z.string().optional(),
  city: z.string().optional(),
  area: z.string().optional()
});

module.exports = {
  registerSchema,
  loginSchema,
  updateProfileSchema,
  updateKycSchema,
  orderSchema,
  orderStatusUpdateSchema,
  orderReviewSchema,
  riderReviewSchema,
  createMenuItemSchema,
  updateMenuItemSchema,
  restaurantProfileSchema,
  verifyPaymentSchema,
  deliveryStatusUpdateSchema,
  withdrawSchema,
  availabilitySchema,
  servicesSchema,
  searchQuerySchema,
};
