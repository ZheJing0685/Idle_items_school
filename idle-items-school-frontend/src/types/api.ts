// ============================================
// API Response Types
// ============================================
export interface ApiResponse<T = unknown> {
  code: number
  message: string
  data: T
  timestamp: number
}

export interface PageResponse<T> {
  content: T[]
  totalElements: number
  totalPages: number
  size: number
  number: number
}

// ============================================
// Auth Types
// ============================================
export interface LoginRequest {
  username: string
  password: string
  rememberMe?: boolean
}

export interface RegisterRequest {
  username: string
  password: string
  email: string
  phone: string
}

export interface LoginResponse {
  token: string
  refreshToken: string
  user: UserInfo
}

export interface UserInfo {
  id: number
  username: string
  email: string
  phone: string
  role: 'STUDENT' | 'ADMIN'
  status: string
  verified: boolean
  avatar?: string
  nickname?: string
  school?: string
  schoolName?: string
  department?: string
  major?: string
  grade?: string
  studentId?: string
  bio?: string
  gender?: number
  birthday?: string
  creditScore?: number
  totalTransactions?: number
  totalSales?: number
  totalPurchases?: number
  lastLoginTime?: string
  lastLoginIp?: string
  createdAt?: string
  updatedAt?: string
}

export interface RefreshTokenRequest {
  refreshToken: string
}

// ============================================
// Item Types
// ============================================
export interface CreateItemRequest {
  title: string
  description: string
  price: number
  categoryId: number
  condition: string
  deliveryMethod: number | string
  contactPhone?: string
  contactType?: string
  contactInfo?: string
  images?: string[]
  tags?: string[]
}

export interface UpdateItemRequest {
  title?: string
  description?: string
  price?: number
  categoryId?: number
  condition?: string
  deliveryMethod?: number | string
  contactPhone?: string
  contactType?: string
  contactInfo?: string
  images?: string[]
  tags?: string[]
}

export interface ItemInfo {
  id: number
  title: string
  description: string
  price: number
  originalPrice?: number
  minPrice?: number
  categoryId: number
  categoryName: string
  condition: string
  deliveryMethod: string | number
  images: string[]
  coverImage?: string
  tags?: string[]
  status: string
  createdAt: string
  updatedAt: string
  userId: number
  username: string
  sellerItemCount: number
  sellerNickname?: string
  sellerAvatar?: string
  sellerVerified?: boolean
  sellerSchool?: string
  sellerRating?: number
  sellerItemsCount?: number
  favoriteCount?: number
  viewCount?: number
  isFavorited?: boolean
  seller?: { id: number; username: string; avatar?: string; joinDate?: string; itemCount?: number }
  isNew?: boolean
  contactType?: string
  contactName?: string
  contactPhone?: string
  contactInfo?: string
  isBargainAllowed?: boolean
  location?: string
  brand?: string
  purchaseDate?: string
  warrantyInfo?: string
  phone?: string
  wechat?: string
  qq?: string
}

export interface ItemSummary {
  id: number
  title: string
  price: number
  originalPrice?: number
  viewCount?: number
  coverImage: string
  condition: string
  status: string
  createdAt: string
  username?: string
  sellerNickname?: string
  location?: string
  city?: string
  categoryName?: string
  categoryId?: number
}

// ============================================
// Category Types
// ============================================
export type FeedbackType = 'BUG' | 'SUGGESTION' | 'TRADE' | 'ACCOUNT' | 'CATEGORY' | 'INVALID' | 'MISSING' | 'OTHER'

export interface SubmitFeedbackRequest {
  feedbackType: FeedbackType
  categoryId: number | null
  description: string
}

export interface CategoryFeedback {
  id: number
  userId: number
  username?: string
  categoryId?: number | null
  categoryName?: string
  feedbackType: string
  description: string
  imageCount?: number
  status: string
  adminReply?: string
  createdAt: string
}

export interface CategoryInfo {
  id: number
  name: string
  itemCount?: number
  parentId: number | null
  level: number
  icon?: string
  sortOrder?: number
  children?: CategoryInfo[]
}

// ============================================
// Order Types
// ============================================
export interface CreateOrderRequest {
  itemId: number
  buyerAddress: string
  buyerPhone: string
  buyerName: string
}

export interface OrderInfo {
  id: number
  orderNo: string
  itemId: number
  itemTitle: string
  itemImage: string
  price: number
  buyerId: number
  buyerName: string
  buyerPhone: string
  buyerAddress: string
  sellerId: number
  sellerName?: string
  orderStatus: string
  paymentMethod?: string
  paymentTime?: string
  shipTime?: string
  completeTime?: string
  createdAt: string
  updatedAt: string
}

// ============================================
// Review Types
// ============================================
export interface CreateReviewRequest {
  itemId: number
  rating: number
  content: string
  images?: string[]
  isAnonymous?: boolean
}

export interface ReviewInfo {
  id: number
  itemId: number
  userId: number
  username: string
  rating: number
  content: string
  images?: string[]
  createdAt: string
  isAnonymous?: boolean
}

// ============================================
// Favorite Types
// ============================================
export interface FavoriteInfo extends Pick<ItemSummary, 'title' | 'price' | 'coverImage' | 'status'> {
  id: number
  itemId: number | string
  userId: number
  item?: ItemSummary
  sellerId?: number
  sellerName?: string
  createdAt: string
}

// ============================================
// Seller / Store Types
// ============================================
export interface SellerProfile {
  id: number
  nickname: string
  avatar: string
  schoolName: string
  bio: string
  verified: boolean
  creditScore: number
  memberSince: string
  totalItems: number
  soldItems: number
  completedDeals: number
  favorites: number
  rating: number
  reviewCount: number
}

export interface ReviewItem {
  id: number
  reviewerId: number
  reviewedUserId: number
  reviewerNickname: string
  reviewerAvatar: string
  itemId: number
  rating: number
  content: string
  createdAt: string
  isAnonymous: boolean
}

// ============================================
// Chat Types
// ============================================
export interface ChatMessage {
  id: number
  chatId: number
  senderId: number
  receiverId: number
  content: string
  messageType: 'TEXT' | 'IMAGE' | 'VIDEO' | 'SYSTEM'
  isRead: boolean
  createdAt: string
}

export interface ChatInfo {
  id: number
  buyerId: number
  sellerId: number
  buyerNickname?: string
  buyerUsername?: string
  buyerAvatar?: string
  sellerNickname?: string
  sellerUsername?: string
  sellerAvatar?: string
  updatedAt?: string
  orderId?: number
  itemId: number | null
  itemTitle?: string
  itemImage?: string
  itemPrice?: number
  itemStatus?: string
  lastMessage?: string
  lastMessageSenderId?: number
  lastMessageTime?: string | number
  unreadCount?: number
  otherUserName?: string
  otherUserAvatar?: string
}

// ============================================
// Verification Types
// ============================================
export interface VerificationRequest {
  realName: string
  verificationType?: string
  idCard?: string
  idCardFront?: string
  idCardBack?: string
  studentId?: string
  studentCard?: string
  teacherId?: string
  teacherCard?: string
  school?: string
  images?: string[]
}

export interface VerificationStatusInfo {
  status: 'unverified' | 'pending' | 'approved' | 'rejected'
  message?: string
  rejectReason?: string
}

export interface VerificationRecord extends Omit<VerificationRequest, 'verificationType'> {
  id: number
  userId: number
  username?: string
  verificationType: number | string
  status: 'PENDING' | 'APPROVED' | 'REJECTED'
  rejectReason?: string
  createdAt: string
  updatedAt?: string
}

// ============================================
// Notification Types
// ============================================
export interface NotificationInfo {
  id: number | string
  notificationType: number
  title: string
  content: string
  isRead: boolean
  relatedId?: number
  relatedType?: string
  createdAt: string
}

// ============================================
// Dispute Types
// ============================================
export interface DisputeInfo {
  id: number
  orderId: number
  reason: string
  description?: string
  evidenceImages?: string[]
  disputeStatus: 'PENDING' | 'ASSIGNED' | 'PROCESSING' | 'ESCALATED' | 'RESOLVED' | 'CLOSED' | 'CANCELLED'
  resolution?: string
  createdAt: string
  updatedAt?: string
}

// ============================================
// Admin Log Types
// ============================================
export interface AdminLogInfo {
  id: number
  adminId: number
  adminName?: string
  userName?: string
  userAgent?: string
  action?: string
  operationType?: string
  operation: string
  targetType: string
  targetId?: number
  details: string
  ipAddress: string
  createdAt: string
}

// ============================================
// Config & Dict Types
// ============================================
export interface SystemConfig {
  id: number
  configKey: string
  configValue: string
  configType: string
  description?: string
}

export interface DictType {
  id: number
  typeCode: string
  typeName: string
  description?: string
}

export interface DictItem {
  id?: number
  typeCode?: string
  value: string
  label: string
  labelEn?: string
  sortOrder?: number
  cssClass?: string
  status?: string
}

// ============================================
// Cart Types
// ============================================
export interface CartItem {
  id: number
  title: string
  price: number
  image: string
  quantity: number
  maxQuantity?: number
}

// ============================================
// Order Flow Types
// ============================================
export interface OrderAction {
  key: string
  label: string
  type: 'primary' | 'warning' | 'danger' | 'info'
}

export interface OrderStep {
  key: string
  title: string
}

export interface OrderStatusInfo {
  steps: OrderStep[]
  current: number
}
